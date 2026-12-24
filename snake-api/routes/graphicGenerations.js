// Generation of graphics with a language model. A request starts one and is answered at once; the editor asks for its
// state until it ends. No response says why a graphic was wrong. One that is ready is an unused graphic, listed until the
// user saves, uses or discards it.
const express = require('express')
const mongoose = require('mongoose')
const GraphicGeneration = require('../models/graphicGeneration')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')
const { getSettings } = require('../generation/settings')
const { reserve, usedToday } = require('../generation/usage')
const { runGeneration, endLost } = require('../generation/job')
const { withoutPrefix, toModel } = require('../generation/output')
const { expiryFrom } = require('../generation/expiry')
const { saveGraphics, findSaved, takeOut } = require('../generation/unused')
const { toResponse: templateResponse } = require('../templates/user-template')
const { GRAPHIC_TYPES, isGraphicType, checkGraphic } = require('../templates/graphics')
const { checkUserTemplateInnerTemplates } = require('../templates/inner')
const { refuseInnerCycles } = require('../templates/graph')
const { isRecord } = require('../templates/references')

const router = express.Router()
router.use(requireUser)

const MAX_TEXT = 1000
const FREE_RETRIES = 2
const PAGE_SIZE = 20
const SNAKE = ['graphic_snake_head', 'graphic_snake_body']

// What the engine and the editor can find in a graphic.
const PROBLEM_CODES = ['estructura', 'valor_no_valido', 'clave_desconocida', 'variable_no_disponible', 'celda_no_disponible',
    'limite_superado', 'no_compila', 'sobresale', 'not_static']
const MAX_PROBLEMS = 20
const MAX_PATH = 200
const MAX_DETAIL = 300

const inProgress = () => httpError(409, 'You already have a graphic in progress', { code: 'generation_in_progress' })

// ---------- what the client sends ----------

function readText(value, name) {
    if (typeof value !== 'string' || value.trim() === '') throw httpError(400, `${name} is required`)
    if (value.trim().length > MAX_TEXT) throw httpError(400, `${name} can have at most ${MAX_TEXT} characters`)
    return value.trim()
}

function readRequestId(value) {
    if (typeof value !== 'string' || !/^[\w-]{8,100}$/.test(value)) throw httpError(400, 'request_id must have 8 to 100 letters, digits or hyphens')
    return value
}

function readTypes(value) {
    const known = Array.isArray(value) && (value.length === 1 ? isGraphicType(value[0]) : value.join() === SNAKE.join())
    if (!known) throw httpError(400, `types must be one of ${GRAPHIC_TYPES.join(', ')}, or ${SNAKE.join(' and ')}`)
    return value
}

// The graphic a variant starts from, checked as a new user template is.
function readBase(value, types) {
    if (!isRecord(value) || types.length !== 1 || value.template_type !== types[0]) throw httpError(400, 'base must be a graphic of the requested type')
    const { template_type, name, description = '', template, inner_templates = [], parameter_info = [] } = value
    if (typeof name !== 'string' || name.length > 100) throw httpError(400, 'base needs a name')
    if (typeof description !== 'string' || description.length > 2000) throw httpError(400, 'the description of base is not valid')
    if (!isRecord(template)) throw httpError(400, 'base has no body')
    const base = { template_type, name, description, template, inner_templates, parameter_info }
    checkUserTemplateInnerTemplates(base, null)
    refuseInnerCycles(name, template, inner_templates)
    return { ...base, parameter_info: checkGraphic(base) }
}

// The problems the engine found in the browser. They are not trusted: they reach the model as data.
function readProblems(value, types) {
    if (value === undefined) return []
    if (!Array.isArray(value) || value.length > MAX_PROBLEMS) throw httpError(400, `problems must be a list of up to ${MAX_PROBLEMS}`)
    return value.map(problem => {
        const { graphic, code, path = '', detail = '' } = isRecord(problem) ? problem : {}
        const valid = types.includes(graphic) && PROBLEM_CODES.includes(code)
            && typeof path === 'string' && path.length <= MAX_PATH && typeof detail === 'string' && detail.length <= MAX_DETAIL
        if (!valid) throw httpError(400, 'a problem is not valid')
        return { graphic: withoutPrefix(graphic), code, path, detail }
    })
}

function readPage(value) {
    if (value === undefined) return 1
    if (typeof value !== 'string' || !/^[1-9]\d{0,5}$/.test(value)) throw httpError(400, 'page must be a whole number from 1')
    return Number(value)
}

// ---------- state ----------

function toResponse(generation) {
    const { _id, status, types, animated, description, change, graphics, message, paid, retries, started_at, ready_at } = generation
    return {
        _id, status, types, animated, description,
        ...(change !== undefined && { change }),
        started_at,
        ...(status === 'ready' && { graphics, ready_at }),
        ...(status === 'declined' && { message }),
        free_retries: paid ? Math.max(0, FREE_RETRIES - retries) : 0
    }
}

async function availableSettings() {
    const settings = await getSettings()
    if (!settings.available) throw httpError(503, 'Generating graphics is not available for now', { code: 'generation_unavailable' })
    return settings
}

const findByRequest = (userId, requestId) => GraphicGeneration.findOne({ userId, request_ids: requestId }).lean()

async function findOwn(req) {
    const own = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id, userId: req.auth.sub } : null
    if (own !== null) await endLost(own)
    const generation = own === null ? null : await GraphicGeneration.findOne(own).lean()
    if (generation === null) throw httpError(404, 'cannot find graphic generation')
    return generation
}

// Uses one of the user's generations of today for this run; without any left, `undo` and refuse.
async function pay(generation, limit, undo) {
    const { _id, userId, run } = generation
    const run_day = await reserve(userId, limit)
    if (run_day === null) {
        await undo()
        throw httpError(429, 'You have no generations left today', { code: 'daily_limit' })
    }
    return GraphicGeneration.findOneAndUpdate({ _id, run }, { paid: true, run_day }, { returnDocument: 'after' }).lean()
}

function answerAndRun(res, generation, settings) {
    res.status(202).json(toResponse(generation))
    runGeneration(generation, settings).catch(err => console.error(err))
}

// Starts a new generation, or answers with the one this request already started.
async function start(req, res, requestId, asked) {
    const userId = req.auth.sub
    const repeated = await findByRequest(userId, requestId)
    if (repeated !== null) return res.status(202).json(toResponse(repeated))
    const settings = await availableSettings()
    await endLost({ userId })
    let generation
    try {
        const now = new Date()
        const created = await GraphicGeneration.create({
            userId, request_ids: [requestId], ...asked, status: 'running', started_at: now, expires_at: expiryFrom(now)
        })
        generation = created.toObject()
    } catch (err) {
        if (err.code !== 11000) throw err
        const same = await findByRequest(userId, requestId)
        if (same === null) throw inProgress()
        return res.status(202).json(toResponse(same))
    }
    generation = await pay(generation, settings.dailyLimit, () => GraphicGeneration.deleteOne({ _id: generation._id }))
    answerAndRun(res, generation, settings)
}

// ---------- routes ----------

router.get('/quota', async (req, res) => {
    const [{ available, dailyLimit }, used] = await Promise.all([getSettings(), usedToday(req.auth.sub)])
    res.json({ limit: dailyLimit, used, available })
})

// The unused graphics and the one being made, the last one started first. `status=running` leaves only the latter.
router.get('/', async (req, res) => {
    const { type, status } = req.query
    const page = readPage(req.query.page)
    if (type !== undefined && !isGraphicType(type)) throw httpError(400, 'unknown type')
    if (status !== undefined && status !== 'running') throw httpError(400, 'status can only be running')
    const userId = req.auth.sub
    await endLost({ userId })
    const filter = { userId, status: status ?? { $in: ['ready', 'running'] }, ...(type !== undefined && { types: type }) }
    const [items, total] = await Promise.all([
        GraphicGeneration.find(filter).sort({ started_at: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
        GraphicGeneration.countDocuments(filter)
    ])
    res.json({ items: items.map(toResponse), page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) })
})

router.get('/:id', async (req, res) => {
    res.json(toResponse(await findOwn(req)))
})

router.post('/', async (req, res) => {
    const body = req.body ?? {}
    const requestId = readRequestId(body.request_id)
    const types = readTypes(body.types)
    const text = readText(body.description, 'description')
    if (typeof body.animated !== 'boolean') throw httpError(400, 'animated must be true or false')
    // an effect is always animated
    const animated = body.animated || types[0] === 'graphic_effect'
    if (body.base === undefined) return start(req, res, requestId, { types, animated, description: text })
    const base = readBase(body.base, types)
    await start(req, res, requestId, { types, animated, description: base.description, base: [base], change: text })
})

router.post('/:id/modify', async (req, res) => {
    const requestId = readRequestId(req.body?.request_id)
    const change = readText(req.body.instruction, 'instruction')
    const { status, types, animated, description, graphics } = await findOwn(req)
    if (status !== 'ready') throw httpError(409, 'Only a finished graphic can be changed', { code: 'not_ready' })
    await start(req, res, requestId, { types, animated, description, base: graphics, change })
})

router.post('/:id/retry', async (req, res) => {
    const requestId = readRequestId(req.body?.request_id)
    const generation = await findOwn(req)
    if (generation.request_ids.includes(requestId)) return res.status(202).json(toResponse(generation))
    const { _id, userId, status, run, types, paid, retries, run_day, graphics } = generation
    const reported = readProblems(req.body.problems, types)
    if (status === 'running') throw inProgress()
    if (status === 'declined' || (status === 'ready' && reported.length === 0)) {
        throw httpError(409, 'Only a failed graphic can be tried again', { code: 'not_failed' })
    }
    const settings = await availableSettings()
    await endLost({ userId })

    const now = new Date()
    const again = {
        status: 'running', run: run + 1, started_at: now, expires_at: expiryFrom(now), run_day: null, retries: paid ? retries + 1 : retries
    }
    if (reported.length > 0) again.problems = reported
    // the engine refused a graphic that the API had accepted
    if (status === 'ready') again.answer = JSON.stringify(graphics.map(toModel))
    let started
    try {
        started = await GraphicGeneration.findOneAndUpdate({ _id, run, status }, {
            $set: again,
            $push: { request_ids: requestId, ...(reported.length > 0 && { attempts: { outcome: 'refused_by_editor', problems: reported } }) }
        }, { returnDocument: 'after' }).lean()
    } catch (err) {
        if (err.code !== 11000) throw err
        throw inProgress()
    }
    // another retry got there first
    if (started === null) throw inProgress()
    if (!paid || retries >= FREE_RETRIES) {
        started = await pay(started, settings.dailyLimit, () => GraphicGeneration.updateOne({ _id, run: run + 1 },
            { $set: { status, retries, run_day }, $pull: { request_ids: requestId }, ...(status === 'ready' && { $unset: { expires_at: 1 } }) }))
    }
    answerAndRun(res, started, settings)
})

// Moves the graphics to the user's templates, all or none. Repeating it gives the same templates.
router.post('/:id/save', async (req, res) => {
    const names = req.body?.names
    if (!isRecord(names)) throw httpError(400, 'names must have a name for each type')
    let generation
    try {
        generation = await findOwn(req)
    } catch (err) {
        const saved = err.status === 404 ? await findSaved(req.params.id, Object.keys(names).filter(isGraphicType), req.auth.sub) : null
        if (saved === null) throw err
        return res.json({ templates: saved.map(templateResponse) })
    }
    if (generation.status !== 'ready') throw httpError(409, 'Only a finished graphic can be saved', { code: 'not_ready' })
    res.json({ templates: (await saveGraphics(generation, names)).map(templateResponse) })
})

// An adventure has these graphics as templates of its own.
router.post('/:id/used', async (req, res) => {
    const types = req.body?.types
    if (!Array.isArray(types) || types.length === 0 || !types.every(isGraphicType)) throw httpError(400, 'types must be a list of graphic types')
    const generation = await findOwn(req)
    if (generation.status !== 'ready') throw httpError(409, 'Only a finished graphic can be used', { code: 'not_ready' })
    await takeOut(generation, types)
    res.status(204).end()
})

router.delete('/:id', async (req, res) => {
    const { _id, userId } = await findOwn(req)
    // it may have started again since it was read
    const { deletedCount } = await GraphicGeneration.deleteOne({ _id, userId, status: { $ne: 'running' } })
    if (deletedCount === 0 && await GraphicGeneration.exists({ _id }) !== null) throw inProgress()
    res.status(204).end()
})

module.exports = router
