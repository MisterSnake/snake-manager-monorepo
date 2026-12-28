// The work of a generation, done after answering the request that started it.
const GraphicGeneration = require('../models/graphicGeneration')
const { ModelUnavailable, askModel } = require('./client')
const { readOutput } = require('./output')
const { giveBack } = require('./usage')

const TIME_LIMIT_MS = 8 * 60 * 1000
// a generation still in progress after this belongs to a process that is gone
const LOST_AFTER_MS = 10 * 60 * 1000

const INCOMPLETE = {
    max_tokens: 'The answer was too long and was cut: make a simpler graphic',
    schema_enforcement_failed: 'The answer did not have the required format'
}

// Ends a run, unless it has already been ended.
const finish = ({ _id, run }, set, attempts, more = {}) =>
    GraphicGeneration.findOneAndUpdate({ _id, run, status: 'running' }, { $set: set, $push: { attempts: { $each: attempts } }, ...more })

// Ends a run that was not served, as if it had not been asked for: what it used of the daily limit is given back, and
// a retry is still free if it was.
async function endUnserved(generation, attempts = []) {
    const { userId, run_day, paid, retries } = generation
    const undone = retries > 0 ? { paid, retries: retries - 1 } : { paid: false }
    const ended = await finish(generation, { status: 'unavailable', run_day: null, ...undone }, attempts)
    if (ended !== null && run_day !== null) await giveBack(userId, run_day)
}

// Ends the generations of the filter whose process stopped, as when the API restarts.
async function endLost(filter) {
    const lost = await GraphicGeneration.find({ ...filter, status: 'running', started_at: { $lt: new Date(Date.now() - LOST_AFTER_MS) } }).lean()
    for (const generation of lost) await endUnserved(generation)
}

// Asks the model, and once more with the problems when the graphics are wrong.
async function runGeneration(generation, { model, effort }) {
    const attempts = []
    try {
        const signal = AbortSignal.timeout(TIME_LIMIT_MS)
        const { types, animated, description, base, change } = generation
        let failed = { answer: generation.answer, problems: generation.problems }
        for (let i = 0; i < 2; i++) {
            const request = { types, animated, description, previous: base, change, ...(failed.problems.length > 0 && failed) }
            const { outcome, text, ...measured } = await askModel(request, { model, effort, signal })
            const attempt = { model, effort, ...measured, outcome }
            attempts.push(attempt)
            if (outcome === 'refused') return await finish(generation, { status: 'declined', message: '' }, attempts)
            if (outcome !== 'complete') {
                const problems = [{ graphic: null, code: 'incomplete', path: '', detail: INCOMPLETE[outcome] ?? 'The answer was not complete' }]
                return await finish(generation, { status: 'failed', answer: null, problems }, attempts)
            }
            const result = readOutput(text, types)
            attempt.outcome = result.outcome
            if (result.outcome === 'declined') return await finish(generation, { status: 'declined', message: result.message }, attempts)
            if (result.outcome === 'graphics') {
                // it is kept until the user does something with it
                return await finish(generation, { status: 'ready', graphics: result.graphics, ready_at: new Date() }, attempts, { $unset: { expires_at: 1 } })
            }
            attempt.problems = result.problems
            failed = { answer: text, problems: result.problems }
        }
        await finish(generation, { status: 'failed', ...failed }, attempts)
    } catch (err) {
        console.error(`The generation ${generation._id} was not served:`, err instanceof ModelUnavailable ? err.message : err)
        await endUnserved(generation, attempts)
    }
}

module.exports = { runGeneration, endLost }
