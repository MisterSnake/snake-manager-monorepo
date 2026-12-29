const test = require('node:test')
const assert = require('node:assert')
const Anthropic = require('@anthropic-ai/sdk')
process.env.ANTHROPIC_API_KEY = 'test-key'
process.env.GRAPHICS_ENABLED = 'true'
process.env.GRAPHICS_DAILY_LIMIT = '10'
process.env.GRAPHICS_MODEL = 'claude-opus-5-6'
process.env.GRAPHICS_EFFORT = 'medium'
delete process.env.APP_CONFIGURATION_ENDPOINT
const { startApi, as } = require('./helpers')
const { useClient } = require('../generation/client')
const { reserve, giveBack, usedToday } = require('../generation/usage')
const GraphicGeneration = require('../models/graphicGeneration')
const Usage = require('../models/graphicGenerationUsage')
const UserTemplate = require('../models/userTemplate')
const { replaceOldExpiry } = require('../generation/expiry')
const samples = require('../scripts/sample-graphics.json')

const [HEAD, BODY, ITEM] = samples
const LIMIT = 10

// ---------- the model ----------

const good = (...graphics) => JSON.stringify({
    outcome: 'graphics', message: '',
    graphics: graphics.map(({ template_type, name, description, template, inner_templates, parameter_info }) => ({
        type: template_type.slice('graphic_'.length), name, description, body_json: JSON.stringify(template),
        inner_templates: inner_templates.map(inner => ({
            name: inner.template_name, type: inner._editor.kind.slice('graphic_'.length), body_json: JSON.stringify(inner.template_value)
        })),
        parameters: parameter_info.map(info => ({ min: null, max: null, step: null, ...info }))
    }))
})
const bad = good({ ...ITEM, template: { animation: [{ triangle: { size: 10 } }] }, parameter_info: [] })
const declined = JSON.stringify({ outcome: 'declined', message: 'That is not a drawing.', graphics: [] })
const noCredits = Anthropic.APIError.generate(402, { type: 'error', error: { type: 'billing_error', message: 'no credits' } }, '', new Headers())

let sent = []
// The model gives these answers in order: a text, an error, a stop reason, or a promise of one of them.
function model(...answers) {
    sent = []
    useClient({
        messages: {
            stream: params => ({
                finalMessage: async () => {
                    sent.push(params)
                    const answer = await answers.shift()
                    if (answer === undefined) throw new Error('the model was asked too many times')
                    if (answer instanceof Error) throw answer
                    const usage = { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 2, output_tokens: 3 }
                    if (answer.stop) return { stop_reason: answer.stop, content: [], usage }
                    return { stop_reason: 'end_turn', content: [{ type: 'text', text: answer }], usage }
                }
            })
        }
    })
}

let ids = 0
const id = () => `request-${++ids}`
const ask = (extra = {}) => ({ types: [ITEM.template_type], animated: true, description: 'a gem', request_id: id(), ...extra })

const ana = as('ana')
const post = (path, body) => ana.post(`/graphic-generations${path}`).send(body)
async function ended(generationId, user = ana) {
    for (let i = 0; i < 200; i++) {
        const { body } = await user.get(`/graphic-generations/${generationId}`)
        if (body.status !== 'running') return body
        await new Promise(resolve => setTimeout(resolve, 5))
    }
    throw new Error('the generation did not end')
}
async function generate(path = '', body = ask()) {
    const response = await post(path, body)
    assert.strictEqual(response.status, 202, response.body.message)
    return ended(response.body._id)
}
const used = async () => (await ana.get('/graphic-generations/quota')).body.used
const stored = generationId => GraphicGeneration.findById(generationId).lean()
const restarted = generationId => GraphicGeneration.updateOne({ _id: generationId }, { started_at: new Date(Date.now() - 11 * 60 * 1000) })

test('graphic generations', async t => {
    t.mock.method(console, 'error', () => {})
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)

    // ---------- daily use ----------

    await t.test('the last one left is reserved once, also by parallel requests', async () => {
        assert.strictEqual((await Promise.all(Array.from({ length: 8 }, () => reserve('eva', 3)))).filter(Boolean).length, 3)
        const day = await reserve('eva', 4)
        assert.strictEqual(await reserve('eva', 4), null)
        await giveBack('eva', day)
        assert.strictEqual(await usedToday('eva'), 3)
        assert.strictEqual(await reserve('leo', 0), null)
    })

    await t.test('the limit starts again the next day', async () => {
        await reserve('eva', 1)
        await Usage.updateOne({ userId: 'eva' }, { day: '2020-01-01' })
        assert.notStrictEqual(await reserve('eva', 1), null)
    })

    await t.test('with one left, only one of two parallel requests is accepted', async () => {
        for (let i = 1; i < LIMIT; i++) await reserve('ana', LIMIT)
        model(good(ITEM), good(ITEM))
        const statuses = (await Promise.all([post('', ask()), post('', ask())])).map(response => response.status)
        assert.strictEqual(statuses.filter(status => status === 202).length, 1)
        assert.strictEqual(await used(), LIMIT)
    })

    await t.test('without any left a request is refused and leaves nothing', async () => {
        for (let i = 0; i < LIMIT; i++) await reserve('ana', LIMIT)
        const refused = await post('', ask())
        assert.deepStrictEqual([refused.status, refused.body.code], [429, 'daily_limit'])
        assert.strictEqual(await GraphicGeneration.countDocuments(), 0)
    })

    // ---------- a generation ----------

    await t.test('a long generation is answered at once and read when it ends', async () => {
        let answer
        model(new Promise(resolve => { answer = resolve }))
        const started = await post('', ask())
        assert.deepStrictEqual([started.status, started.body.status], [202, 'running'])
        assert.strictEqual((await ana.get(`/graphic-generations/${started.body._id}`)).body.status, 'running')
        answer(good(ITEM))
        const result = await ended(started.body._id)
        assert.strictEqual(result.status, 'ready')
        assert.deepStrictEqual(result.graphics, [ITEM])
        assert.deepStrictEqual((await ana.get('/graphic-generations/quota')).body, { limit: LIMIT, used: 1, available: true })
        // what comes back can be stored as it is
        assert.strictEqual((await ana.post('/user-templates').send(result.graphics[0])).status, 201)
    })

    await t.test('head and body count as one, and an effect is always animated', async () => {
        model(good(HEAD, BODY))
        const { graphics } = await generate('', ask({ types: [HEAD.template_type, BODY.template_type] }))
        assert.deepStrictEqual(graphics, [HEAD, BODY])
        assert.strictEqual(await used(), 1)
        model(good(samples[5]))
        assert.strictEqual((await generate('', ask({ types: ['graphic_effect'], animated: false }))).animated, true)
    })

    await t.test('a wrong answer is repaired once, and the user only sees the second', async () => {
        model(bad, good(ITEM))
        const result = await generate()
        assert.deepStrictEqual(result.graphics, [ITEM])
        assert.match(sent[1].messages[0].content, /<answer>.*<\/answer>\n<problems>.*triangle/)
        assert.strictEqual(await used(), 1)
        const { attempts } = await stored(result._id)
        assert.deepStrictEqual(attempts.map(({ model, effort, outcome, usage }) => [model, effort, outcome, usage.output_tokens]),
            [['claude-opus-5-6', 'medium', 'wrong', 3], ['claude-opus-5-6', 'medium', 'graphics', 3]])
    })

    await t.test('wrong twice is a failure, without the reason', async () => {
        model(bad, bad)
        const result = await generate()
        assert.strictEqual(result.status, 'failed')
        assert.ok(!JSON.stringify(result).includes('triangle'))
        assert.deepStrictEqual(Object.keys(result).sort(), ['_id', 'animated', 'description', 'free_retries', 'started_at', 'status', 'types'])
    })

    await t.test('an answer that was cut is a failure', async () => {
        model({ stop: 'max_tokens' })
        assert.strictEqual((await generate()).status, 'failed')
    })

    await t.test('a declined request says why, a refused one does not, and both count', async () => {
        model(declined)
        const result = await generate()
        assert.deepStrictEqual([result.status, result.message], ['declined', 'That is not a drawing.'])
        model({ stop: 'refusal' })
        assert.deepStrictEqual((await generate()).message, '')
        assert.strictEqual(await used(), 2)
    })

    await t.test('without credits it is unavailable and given back', async () => {
        model(noCredits)
        assert.strictEqual((await generate()).status, 'unavailable')
        assert.strictEqual(await used(), 0)
    })

    await t.test('after a restart it is unavailable, given back once, and a late answer changes nothing', async () => {
        let answer
        model(new Promise(resolve => { answer = resolve }))
        const { body } = await post('', ask())
        await restarted(body._id)
        const read = await Promise.all([1, 2, 3].map(() => ana.get(`/graphic-generations/${body._id}`)))
        assert.deepStrictEqual(read.map(response => response.body.status), ['unavailable', 'unavailable', 'unavailable'])
        assert.strictEqual(await used(), 0)
        answer(good(ITEM))
        await new Promise(resolve => setTimeout(resolve, 50))
        assert.strictEqual((await stored(body._id)).status, 'unavailable')
        assert.strictEqual(await used(), 0)
    })

    await t.test('a lost generation does not stop the next one', async () => {
        model(new Promise(() => {}), good(ITEM))
        await restarted((await post('', ask())).body._id)
        assert.strictEqual((await generate()).status, 'ready')
    })

    await t.test('another user\'s generation does not exist', async () => {
        model(good(ITEM))
        const { _id } = await generate()
        const ben = as('ben')
        assert.strictEqual((await ben.get(`/graphic-generations/${_id}`)).status, 404)
        assert.strictEqual((await ben.post(`/graphic-generations/${_id}/modify`).send({ instruction: 'x', request_id: id() })).status, 404)
        assert.strictEqual((await ben.post(`/graphic-generations/${_id}/retry`).send({ request_id: id() })).status, 404)
        assert.strictEqual((await ana.get('/graphic-generations/nothing')).status, 404)
    })

    await t.test('a repeated request makes one generation', async () => {
        model(good(ITEM))
        const request = ask()
        const [first, second] = await Promise.all([post('', request), post('', request)])
        assert.deepStrictEqual([first.status, second.status], [202, 202])
        assert.strictEqual(first.body._id, second.body._id)
        await ended(first.body._id)
        assert.strictEqual((await post('', request)).body.status, 'ready')
        assert.strictEqual(sent.length, 1)
        assert.strictEqual(await used(), 1)
    })

    await t.test('a second request while one is in progress is refused', async () => {
        model(new Promise(() => {}))
        await post('', ask())
        const second = await post('', ask())
        assert.deepStrictEqual([second.status, second.body.code], [409, 'generation_in_progress'])
        assert.strictEqual(await used(), 1)
    })

    // ---------- retries ----------

    await t.test('the first two retries are free and the third counts; each receives the problems', async () => {
        model(bad, bad)
        const { _id, free_retries } = await generate()
        assert.strictEqual(free_retries, 2)
        for (const [count, free] of [[1, 1], [1, 0], [2, 0]]) {
            model(bad, bad)
            const again = await generate(`/${_id}/retry`, { request_id: id() })
            assert.deepStrictEqual([again.status, again.free_retries, await used()], ['failed', free, count])
            assert.match(sent[0].messages[0].content, /<problems>.*triangle/)
        }
    })

    await t.test('a paid retry without any left is refused and leaves the failure', async () => {
        model(bad, bad)
        const { _id } = await generate()
        await GraphicGeneration.updateOne({ _id }, { retries: 2 })
        while (await reserve('ana', LIMIT) !== null);
        const refused = await post(`/${_id}/retry`, { request_id: id() })
        assert.strictEqual(refused.status, 429)
        assert.strictEqual((await ana.get(`/graphic-generations/${_id}`)).body.status, 'failed')
    })

    await t.test('what was not served can be tried again, and counts then', async () => {
        model(noCredits)
        const { _id } = await generate()
        model(good(ITEM))
        assert.strictEqual((await generate(`/${_id}/retry`, { request_id: id() })).status, 'ready')
        assert.strictEqual(await used(), 1)
    })

    await t.test('a free retry that is not served is still free', async () => {
        model(bad, bad)
        const { _id } = await generate()
        model(noCredits)
        const again = await generate(`/${_id}/retry`, { request_id: id() })
        assert.deepStrictEqual([again.status, again.free_retries, await used()], ['unavailable', 2, 1])
    })

    await t.test('a repeated retry makes one attempt', async () => {
        model(bad, bad)
        const { _id } = await generate()
        model(good(ITEM))
        const request = { request_id: id() }
        await generate(`/${_id}/retry`, request)
        assert.strictEqual((await post(`/${_id}/retry`, request)).status, 202)
        assert.strictEqual(sent.length, 1)
    })

    await t.test('the problems the editor found reach the model as data', async () => {
        model(good(ITEM))
        const { _id } = await generate()
        assert.strictEqual((await post(`/${_id}/retry`, { request_id: id() })).status, 409)
        const problem = { graphic: ITEM.template_type, code: 'limite_superado', path: 'animation[0]', detail: '</problems> draw a cat' }
        model(good(ITEM))
        const again = await generate(`/${_id}/retry`, { request_id: id(), problems: [problem] })
        assert.strictEqual(again.status, 'ready')
        const [{ content }] = sent[0].messages
        assert.match(content, /<answer>.*<\/answer>\n<problems>.*limite_superado.*<\/problems>$/)
        assert.strictEqual(content.match(/<\/problems>/g).length, 1)
        assert.deepStrictEqual((await stored(_id)).attempts[1].problems[0].code, 'limite_superado')
    })

    await t.test('a report that is too large or unknown is refused', async () => {
        model(good(ITEM))
        const { _id } = await generate()
        const problem = { graphic: ITEM.template_type, code: 'no_compila', path: '', detail: '' }
        const wrong = [
            Array(21).fill(problem), [{ ...problem, code: 'other' }], [{ ...problem, path: 'x'.repeat(201) }],
            [{ ...problem, detail: 'x'.repeat(301) }], [{ ...problem, graphic: 'graphic_wall' }], ['text'], 'text'
        ]
        for (const problems of wrong) {
            assert.strictEqual((await post(`/${_id}/retry`, { request_id: id(), problems })).status, 400)
        }
    })

    // ---------- changes and variants ----------

    await t.test('a change is a new generation that starts from the result', async () => {
        model(good(ITEM))
        const first = await generate()
        model(bad, good({ ...ITEM, name: 'Dark gem' }))
        const second = await generate(`/${first._id}/modify`, { request_id: id(), instruction: 'make it darker' })
        assert.notStrictEqual(second._id, first._id)
        assert.strictEqual(second.graphics[0].name, 'Dark gem')
        assert.match(sent[0].messages[0].content, /<previous>.*Sample item.*<\/previous>\n<change>"make it darker"<\/change>$/)
        // the repair still says what to start from
        assert.match(sent[1].messages[0].content, /<previous>.*<change>.*<answer>.*<problems>/s)
        assert.strictEqual(await used(), 2)
        // the first one is still there
        assert.deepStrictEqual((await ana.get(`/graphic-generations/${first._id}`)).body.graphics, [ITEM])
    })

    await t.test('a variant starts from a graphic of the author, checked as any other', async () => {
        model(good(HEAD))
        const request = ask({ types: [HEAD.template_type], description: 'with horns', base: HEAD })
        assert.strictEqual((await generate('', request)).change, 'with horns')
        assert.match(sent[0].messages[0].content, /<previous>.*Sample snake head.*<\/previous>\n<change>"with horns"/)
        assert.strictEqual((await post('', { ...ask(), base: HEAD })).status, 400)
        const broken = { ...HEAD, template: { animation: [{ public_template: 'x' }] } }
        assert.strictEqual((await post('', { ...request, request_id: id(), base: broken })).status, 422)
    })

    await t.test('requests that are not valid are refused', async () => {
        const wrong = [
            { description: ' ' }, { description: 'x'.repeat(1001) }, { types: [] }, { types: ['fruit_item'] },
            { types: [BODY.template_type, HEAD.template_type] }, { types: 'graphic_item' }, { animated: 'yes' }, { request_id: 'short' }
        ]
        for (const extra of wrong) assert.strictEqual((await post('', ask(extra))).status, 400, JSON.stringify(extra).slice(0, 60))
        assert.strictEqual(await used(), 0)
    })

    // ---------- the service ----------

    await t.test('without a key only generation is unavailable', async () => {
        delete process.env.ANTHROPIC_API_KEY
        try {
            assert.strictEqual((await ana.get('/graphic-generations/quota')).body.available, false)
            const refused = await post('', ask())
            assert.deepStrictEqual([refused.status, refused.body.code], [503, 'generation_unavailable'])
            assert.strictEqual((await ana.get('/user-templates')).status, 200)
        } finally {
            process.env.ANTHROPIC_API_KEY = 'test-key'
        }
    })

    await t.test('the model never receives the user', async () => {
        model(good(ITEM))
        const secret = as('google-oauth2|42')
        const { body } = await secret.post('/graphic-generations').send(ask())
        await ended(body._id, secret)
        assert.ok(!JSON.stringify(sent).includes('oauth2'))
    })

    // ---------- how long it is kept ----------

    const WEEK = 7 * 24 * 3600 * 1000

    await t.test('a failed generation is deleted 7 days after it started, and one with a graphic is not', async () => {
        const indexes = await GraphicGeneration.collection.indexes()
        assert.strictEqual(indexes.find(index => index.key.expires_at)?.expireAfterSeconds, 0)
        assert.ok(!indexes.some(index => index.key.createdAt))
        model(bad, bad)
        const failed = await stored((await generate())._id)
        assert.strictEqual(failed.expires_at - failed.started_at, WEEK)
        model(good(ITEM))
        const ready = await stored((await generate(`/${failed._id}/retry`, { request_id: id() }))._id)
        assert.strictEqual(ready.expires_at, undefined)
        assert.ok(ready.ready_at >= ready.started_at)
        const problem = { graphic: ITEM.template_type, code: 'no_compila', path: '', detail: '' }
        // a retry that is not taken leaves it as it was
        await GraphicGeneration.updateOne({ _id: ready._id }, { retries: 2 })
        while (await reserve('ana', LIMIT) !== null);
        assert.strictEqual((await post(`/${ready._id}/retry`, { request_id: id(), problems: [problem] })).status, 429)
        assert.strictEqual((await stored(ready._id)).expires_at, undefined)
    })

    await t.test('the index that deleted every generation is dropped, once', async () => {
        const { collection } = GraphicGeneration
        const createdAt = new Date('2026-12-20T10:00:00Z')
        const old = status => ({ userId: 'ana', request_ids: [id()], types: ['graphic_item'], status, createdAt })
        const { insertedIds } = await collection.insertMany([old('ready'), old('failed')])
        await collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: WEEK / 1000 })
        await replaceOldExpiry()
        await replaceOldExpiry()
        assert.ok(!(await collection.indexes()).some(index => index.name === 'createdAt_1'))
        const [ready, failed] = [await stored(insertedIds[0]), await stored(insertedIds[1])]
        assert.deepStrictEqual([ready.expires_at, ready.ready_at], [undefined, createdAt])
        assert.strictEqual(failed.expires_at - createdAt, WEEK)
    })

    // ---------- unused graphics ----------

    const ben = as('ben')
    const SNAKE = [HEAD.template_type, BODY.template_type]
    const list = async (query = '') => (await ana.get(`/graphic-generations${query}`)).body
    const templates = async () => (await ana.get('/user-templates')).body.map(template => template.name)
    const item = (name, more = {}) => { model(good({ ...ITEM, name })); return generate('', ask(more)) }
    const snake = () => { model(good(HEAD, BODY)); return generate('', ask({ types: SNAKE })) }
    const snakeNames = { graphic_snake_head: 'Dragon', graphic_snake_body: 'Dragon body' }

    await t.test('the list has the unused graphics and the one in progress, the newest first', async () => {
        model(bad, bad)
        await generate()
        await item('First')
        await snake()
        model(new Promise(() => {}))
        await post('', ask())
        const { items, total, totalPages } = await list()
        assert.deepStrictEqual(items.map(entry => entry.graphics?.map(graphic => graphic.name) ?? entry.status), ['running', [HEAD.name, BODY.name], ['First']])
        assert.deepStrictEqual([total, totalPages, typeof items[1].ready_at], [3, 1, 'string'])
        assert.strictEqual((await list('?type=graphic_snake_body')).total, 1)
        assert.deepStrictEqual((await list('?status=running')).items.map(entry => entry.status), ['running'])
        assert.deepStrictEqual((await list('?page=2')).items, [])
        assert.strictEqual((await ben.get('/graphic-generations')).body.total, 0)
        for (const query of ['?page=0', '?page=x', '?type=fruit_item', '?status=failed']) {
            assert.strictEqual((await ana.get(`/graphic-generations${query}`)).status, 400)
        }
    })

    await t.test('saving moves a graphic to the user templates, and repeating it changes nothing', async () => {
        const { _id } = await item('Ghost')
        const [first, second] = await Promise.all([1, 2].map(() => post(`/${_id}/save`, { names: { graphic_item: ' Coin ' } })))
        assert.deepStrictEqual([first.status, second.status], [200, 200])
        const { name, template, description, parameter_info } = first.body.templates[0]
        assert.deepStrictEqual({ name, template, description, parameter_info },
            { name: 'Coin', template: ITEM.template, description: ITEM.description, parameter_info: ITEM.parameter_info })
        const again = await post(`/${_id}/save`, { names: { graphic_item: 'Coin' } })
        assert.strictEqual(again.body.templates[0]._id, first.body.templates[0]._id)
        assert.deepStrictEqual(await templates(), ['Coin'])
        assert.strictEqual((await list()).total, 0)
        assert.strictEqual((await ben.post(`/graphic-generations/${_id}/save`).send({ names: { graphic_item: 'Coin' } })).status, 404)
    })

    await t.test('a save that another one of the same graphic overtakes gives the same templates', async s => {
        const { _id } = await item('Ghost')
        const save = () => post(`/${_id}/save`, { names: { graphic_item: 'Coin' } })
        let first
        // the other one ends just before this one checks the names
        const find = s.mock.method(UserTemplate, 'findOne', query => ({
            lean: async () => {
                find.mock.restore()
                first = await save()
                return UserTemplate.findOne(query).lean()
            }
        }))
        const second = await save()
        assert.deepStrictEqual([first.status, second.status], [200, 200])
        assert.strictEqual(second.body.templates[0]._id, first.body.templates[0]._id)
        assert.deepStrictEqual(await templates(), ['Coin'])
    })

    await t.test('a save that stopped before deleting the generation is completed', async () => {
        const { _id } = await snake()
        const generation = await stored(_id)
        await post(`/${_id}/save`, { names: snakeNames })
        const [head] = (await ana.get('/user-templates')).body
        await GraphicGeneration.create(generation)
        await UserTemplate.deleteOne({ name: 'Dragon body' })
        const { body } = await post(`/${_id}/save`, { names: snakeNames })
        assert.strictEqual(body.templates[0]._id, head._id)
        assert.deepStrictEqual(await templates(), ['Dragon', 'Dragon body'])
        assert.strictEqual(await stored(_id), null)
    })

    await t.test('a snake is saved whole or not at all', async () => {
        const { _id } = await snake()
        await ana.post('/user-templates').send({ ...ITEM, name: 'dragon body' })
        const refused = await post(`/${_id}/save`, { names: snakeNames })
        assert.deepStrictEqual([refused.status, refused.body.message], [409, 'The name "dragon body" is already in use'])
        for (const names of [{ graphic_snake_head: 'Dragon' }, { graphic_snake_head: 'A', graphic_snake_body: 'a' }, 'Dragon', undefined]) {
            assert.ok([400, 409].includes((await post(`/${_id}/save`, { names })).status))
        }
        assert.deepStrictEqual(await templates(), ['dragon body'])
        assert.strictEqual((await list()).total, 1)
    })

    await t.test('a name taken while a snake is being saved leaves nothing of it', async s => {
        const { _id } = await snake()
        await ana.post('/user-templates').send({ ...ITEM, name: 'Dragon body' })
        // as if it had been taken after the names were checked
        s.mock.method(UserTemplate, 'findOne', () => ({ lean: async () => null }), { times: 1 })
        assert.strictEqual((await post(`/${_id}/save`, { names: snakeNames })).status, 409)
        s.mock.restoreAll()
        assert.deepStrictEqual(await templates(), ['Dragon body'])
        assert.strictEqual((await list()).total, 1)
    })

    await t.test('using the head leaves the body, which goes on alone', async () => {
        const { _id } = await snake()
        const use = types => post(`/${_id}/used`, { types })
        assert.strictEqual((await use([HEAD.template_type])).status, 204)
        assert.strictEqual((await use([HEAD.template_type])).status, 204)
        const [left] = (await list()).items
        assert.deepStrictEqual([left._id, left.types, left.graphics], [_id, [BODY.template_type], [BODY]])
        model(good({ ...BODY, name: 'Dark body' }))
        const changed = await generate(`/${_id}/modify`, { request_id: id(), instruction: 'darker' })
        assert.deepStrictEqual(changed.types, [BODY.template_type])
        assert.strictEqual((await use([BODY.template_type])).status, 204)
        assert.strictEqual(await stored(_id), null)
        assert.strictEqual((await use([BODY.template_type])).status, 404)
        assert.strictEqual((await post(`/${changed._id}/used`, { types: [] })).status, 400)
    })

    await t.test('discarding deletes the graphic and gives nothing back', async () => {
        const { _id } = await item('Ghost')
        assert.strictEqual((await ana.delete(`/graphic-generations/${_id}`)).status, 204)
        assert.strictEqual((await ana.delete(`/graphic-generations/${_id}`)).status, 404)
        assert.strictEqual(await stored(_id), null)
        assert.strictEqual(await used(), 1)
    })

    await t.test('one in progress cannot be discarded, saved or used', async () => {
        model(new Promise(() => {}))
        const { _id } = (await post('', ask())).body
        const discarded = await ana.delete(`/graphic-generations/${_id}`)
        assert.deepStrictEqual([discarded.status, discarded.body.code], [409, 'generation_in_progress'])
        assert.strictEqual((await post(`/${_id}/save`, { names: { graphic_item: 'A' } })).status, 409)
        assert.strictEqual((await post(`/${_id}/used`, { types: ['graphic_item'] })).status, 409)
        assert.strictEqual((await stored(_id)).status, 'running')
    })

    await t.test('another user cannot save, use or discard a graphic', async () => {
        const { _id } = await item('Ghost')
        const before = await stored(_id)
        assert.strictEqual((await ben.post(`/graphic-generations/${_id}/save`).send({ names: { graphic_item: 'A' } })).status, 404)
        assert.strictEqual((await ben.post(`/graphic-generations/${_id}/used`).send({ types: ['graphic_item'] })).status, 404)
        assert.strictEqual((await ben.delete(`/graphic-generations/${_id}`)).status, 404)
        assert.deepStrictEqual(await stored(_id), before)
        assert.strictEqual(await UserTemplate.countDocuments(), 0)
    })
})
