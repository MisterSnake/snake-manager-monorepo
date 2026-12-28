// Asks each model for the same varied graphics and measures how many are valid at the first and at the second attempt,
// what they cost and how long they take. It spends real credits. Not part of CI: the engine is not in this repository.
//
//   node scripts/compare-graphic-models.mjs --engine <path to snake-engine.js> --out <file.json> --budget <USD>
//       [--models claude-opus-5-6,claude-sonnet-5-6] [--effort medium] [--only <case number,...>] [--parallel 8] [--max-tokens 64000] [--dry-run]
//
// `--dry-run` answers with the sample graphics instead of asking a model. Results already in the file are kept, and
// only what is missing is asked for. `--budget` covers everything in the file: a request is sent only when the most it
// could cost still fits.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const require = createRequire(import.meta.url)
require('dotenv').config({ quiet: true, path: fileURLToPath(new URL('../.env', import.meta.url)) })
const Anthropic = require('@anthropic-ai/sdk')
const { buildRequest } = require('../generation/prompt')
const { readOutput, toModel, withoutPrefix } = require('../generation/output')

// USD for a million tokens, December 2026: https://platform.claude.com/docs/en/about-claude/pricing
const PRICES = {
    'claude-opus-5-6': { input: 4, write: 5, read: 0.2, output: 20 },
    'claude-sonnet-5-6': { input: 2, write: 2.5, read: 0.1, output: 10 }
}

const HEAD = 'graphic_snake_head', BODY = 'graphic_snake_body', ITEM = 'graphic_item'
const ENEMY = 'graphic_enemy', WALL = 'graphic_wall', EFFECT = 'graphic_effect'
const ask = (types, animated, description) => ({ types, animated, description })
const CASES = [
    ask([HEAD, BODY], true, 'a green dragon with small horns and scales'),
    ask([HEAD, BODY], false, 'una serpiente de coral, con anillos rojos, negros y blancos'),
    ask([HEAD, BODY], true, 'a train: the head is the engine and the body the wagons'),
    ask([HEAD], true, 'a robot head with a light that blinks'),
    ask([HEAD], false, 'a cute cartoon caterpillar face'),
    ask([BODY], false, 'metal armour plates'),
    ask([BODY], true, 'flowing lava with a dark crust'),
    ask([ITEM], false, 'a red apple with a leaf'),
    ask([ITEM], true, 'a gold coin that spins'),
    ask([ITEM], true, 'una poción morada con burbujas'),
    ask([ITEM], false, 'a slice of watermelon'),
    ask([ENEMY], true, 'a ghost that floats'),
    ask([ENEMY], true, 'a spider that moves its legs'),
    ask([ENEMY], false, 'a naval mine with spikes'),
    ask([WALL], false, 'old stone bricks with moss'),
    ask([WALL], true, 'an electric fence with sparks'),
    ask([WALL], false, 'un bloque de hielo'),
    ask([EFFECT], true, 'an explosion of confetti'),
    ask([EFFECT], true, 'a splash of green slime'),
    ask([EFFECT], true, 'something nice when a fruit is eaten')
]

const { values: args } = parseArgs({
    options: {
        engine: { type: 'string' },
        out: { type: 'string' },
        models: { type: 'string', default: Object.keys(PRICES).join() },
        effort: { type: 'string', default: 'medium' },
        budget: { type: 'string' },
        'max-tokens': { type: 'string', default: '64000' },
        only: { type: 'string' },
        parallel: { type: 'string', default: '8' },
        'dry-run': { type: 'boolean', default: false }
    }
})
if (!args.engine || !args.out) throw new Error('--engine and --out are required')
const dryRun = args['dry-run']
const budget = Number(args.budget ?? (dryRun ? 0 : NaN))
const maxTokens = Number(args['max-tokens'])
if (!Number.isInteger(maxTokens) || maxTokens < 1) throw new Error('--max-tokens must be a whole number')
if (!Number.isFinite(budget)) throw new Error('--budget is required: the most to spend, in USD')
const models = args.models.split(',')
const unknown = models.find(model => !(model in PRICES))
if (unknown !== undefined) throw new Error(`No prices for the model "${unknown}"`)
const numbers = args.only?.split(',').map(Number) ?? CASES.map((_, i) => i + 1)
if (numbers.some(number => CASES[number - 1] === undefined)) throw new Error(`--only takes numbers from 1 to ${CASES.length}`)
if (!dryRun && !process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not in snake-api/.env')

const engine = await import(pathToFileURL(resolve(args.engine)))
if (engine.revisarGrafica === undefined) throw new Error(`The engine ${engine.VERSION_API} cannot check graphics: 1.8.0 or later is needed`)
const client = dryRun ? null : new Anthropic()

// ---------- checks ----------

// With its inner templates and the defaults of its parameters, as the editor resolves it.
function resolveGraphic({ template, inner_templates }) {
    const local = value => {
        if (Array.isArray(value)) return value.map(local)
        if (value === null || typeof value !== 'object') return value
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key === 'inner_template' ? 'template' : key, local(item)]))
    }
    const define_templates = [
        ...inner_templates.map(inner => ({ template_name: inner.template_name, template_value: local(inner.template_value) })),
        { template_name: '__graphic', template_value: local(template) }
    ]
    return engine.resolverConfiguracion({ general_configurations: { general: { define_templates, shown: { template: '__graphic' } } } })
        .general_configurations.general.shown
}

// The problems the editor would report, and the engine's notices.
function engineCheck(graphics, animated) {
    const problems = [], notices = []
    for (const graphic of graphics) {
        const type = withoutPrefix(graphic.template_type)
        const { animada, problemas } = engine.revisarGrafica(resolveGraphic(graphic), { tipo: type })
        for (const { codigo, gravedad, ruta, detalle } of problemas) {
            (gravedad === 'error' ? problems : notices).push({ graphic: type, code: codigo, path: ruta, detail: detalle })
        }
        if (animada && !animated) problems.push({ graphic: type, code: 'not_static', path: '', detail: 'It changes over time, and a static one was asked for' })
        if (!animada && animated) notices.push({ graphic: type, code: 'not_animated', path: '', detail: 'It does not change over time' })
    }
    return { problems, notices }
}

// ---------- requests ----------

async function answer(params, types) {
    if (!dryRun) return client.messages.stream(params).finalMessage()
    const samples = require('./sample-graphics.json').filter(sample => types.includes(sample.template_type)).map(toModel)
    const graphics = samples.map(({ body, inner_templates, parameters, ...rest }) => ({
        ...rest,
        body_json: JSON.stringify(body),
        inner_templates: inner_templates.map(inner => ({ name: inner.name, type: inner.type, body_json: JSON.stringify(inner.body) })),
        parameters
    }))
    return {
        stop_reason: 'end_turn',
        usage: { input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 },
        content: [{ type: 'text', text: JSON.stringify({ outcome: 'graphics', message: '', graphics }) }]
    }
}

function costOf(model, usage) {
    const price = PRICES[model]
    return (usage.input_tokens * price.input + (usage.cache_creation_input_tokens ?? 0) * price.write
        + (usage.cache_read_input_tokens ?? 0) * price.read + usage.output_tokens * price.output) / 1e6
}

class OverBudget extends Error {}

// More than a request can cost: every token it may answer, and its text at two bytes a token, with room for what the
// API adds.
const mostOf = (model, params) => ((Buffer.byteLength(JSON.stringify(params)) / 2 + 2000) * PRICES[model].write
    + params.max_tokens * PRICES[model].output) / 1e6

async function attempt(model, request) {
    const params = { ...buildRequest({ model, effort: args.effort, ...request }), max_tokens: maxTokens }
    const most = dryRun ? 0 : mostOf(model, params)
    // what is reserved for others may be given back when they end
    while (committed + most > budget && inProgress > 0) await new Promise(done => setTimeout(done, 200))
    if (committed + most > budget) throw new OverBudget(`up to ${most.toFixed(2)} USD more does not fit: ${committed.toFixed(2)} of ${budget} USD are used or reserved`)
    // stays reserved when the request fails, since what it cost is not known
    committed += most
    inProgress++
    const start = performance.now()
    const message = await answer(params, request.types).finally(() => inProgress--)
    const cost = costOf(model, message.usage)
    committed += cost - most
    const measured = { seconds: (performance.now() - start) / 1000, usage: message.usage, cost, stop: message.stop_reason }
    if (message.stop_reason !== 'end_turn') return { ...measured, outcome: message.stop_reason, problems: [] }
    const text = message.content.findLast(block => block.type === 'text')?.text ?? ''
    const result = readOutput(text, request.types)
    if (result.outcome !== 'graphics') return { ...measured, text, problems: [], ...result }
    const { problems, notices } = engineCheck(result.graphics, request.animated)
    return { ...measured, text, ...result, outcome: problems.length > 0 ? 'wrong' : 'graphics', problems, notices }
}

// Adds the attempts that are missing to the result, saving after each.
async function run(result) {
    const { model, effort, number, attempts, ...request } = result
    if (attempts.length === 0) {
        attempts.push(await attempt(model, request))
        results.push(result)
        save()
    }
    if (needsRepair(result)) {
        const [{ graphics, text, problems }] = attempts
        attempts.push(await attempt(model, { ...request, answer: graphics ? JSON.stringify(graphics.map(toModel)) : text, problems }))
        save()
    }
}

// ---------- the whole run ----------

const results = existsSync(args.out) ? JSON.parse(readFileSync(args.out, 'utf8')) : []
const save = () => writeFileSync(args.out, JSON.stringify(results, null, 1))
const needsRepair = ({ attempts }) => attempts.length === 1 && attempts[0].outcome === 'wrong'
const find = (model, number) => results.find(result => result.model === model && result.effort === args.effort && result.number === number)
const isDone = (model, number) => find(model, number) !== undefined && !needsRepair(find(model, number))
let inProgress = 0
// USD spent, and reserved for the requests in progress
let committed = results.flatMap(result => result.attempts).reduce((sum, { cost }) => sum + cost, 0)

async function runAndReport(model, number) {
    const result = find(model, number) ?? { model, effort: args.effort, number, ...CASES[number - 1], attempts: [] }
    try {
        await run(result)
    } catch (err) {
        // a request that was not served says nothing of the model: it is asked for again in the next run
        if (!(err instanceof Anthropic.APIError) && !(err instanceof OverBudget)) throw err
        console.error(`${model} ${number}: not asked or not served (${err.status ?? err.constructor.name}): ${err.message}`)
        process.exitCode = 1
    }
    if (result.attempts.length === 0) return
    console.log(`${model} ${number}: ${result.attempts.map(({ outcome, seconds, cost }) => `${outcome} ${seconds.toFixed(0)} s ${cost.toFixed(3)} USD`).join(', ')}`)
}

// the first request of a model writes the cache that the others read
await Promise.all(models.map(async model => {
    const [first, ...pending] = numbers.filter(number => !isDone(model, number))
    if (first === undefined) return
    await runAndReport(model, first)
    const worker = async () => {
        while (pending.length > 0) await runAndReport(model, pending.shift())
    }
    await Promise.all(Array.from({ length: Math.max(1, Math.floor(Number(args.parallel) / models.length)) }, worker))
}))

const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
console.table(models.map(model => {
    const own = results.filter(result => result.model === model && result.effort === args.effort)
    if (own.length === 0) return { model, cases: 0 }
    const valid = count => own.filter(({ attempts }) => attempts.slice(0, count).some(({ outcome }) => outcome === 'graphics')).length
    const total = key => own.map(({ attempts }) => attempts.reduce((sum, item) => sum + item[key], 0))
    return {
        model, cases: own.length, 'valid at 1st': valid(1), 'valid by 2nd': valid(2),
        'mean USD': mean(total('cost')).toFixed(3), 'mean s': mean(total('seconds')).toFixed(0),
        'max s': Math.max(...total('seconds')).toFixed(0), 'total USD': total('cost').reduce((a, b) => a + b).toFixed(2)
    }
}))
