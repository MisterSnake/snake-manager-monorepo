// The caller's template library. Templates are never deleted, only disabled.
const express = require('express')
const mongoose = require('mongoose')
const UserTemplate = require('../models/userTemplate')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')
const { hashTemplate } = require('../templates/hash')
const { collectReferences, isRecord } = require('../templates/references')
const { resolveTemplates } = require('../templates/resolve')
const { loadUserTemplates } = require('../templates/loader')

const router = express.Router()
router.use(requireUser)

const { TEMPLATE_TYPES, nameKey } = UserTemplate
const MAX_BATCH = 50

function toResponse(template) {
    const { userId, nameKey: key, __v, ...body } = template
    return body
}

function readName(value) {
    if (typeof value !== 'string' || value.trim() === '') throw httpError(400, 'name is required')
    if (value.trim().length > 100) throw httpError(400, 'name is too long')
    return value.trim()
}

function readDescription(value) {
    if (typeof value !== 'string') throw httpError(400, 'description must be a string')
    if (value.length > 2000) throw httpError(400, 'description is too long')
    return value
}

function checkBody(type, body) {
    const readable = type === 'fail_strategy_list' ? isRecord(body) || Array.isArray(body) : isRecord(body)
    if (!readable) throw httpError(400, 'template is not a body of its type')
}

const nameInUse = name => httpError(409, `The name "${name}" is already in use`)

const duplicateKey = err => err.code === 11000 || err.writeErrors?.some(e => e.code === 11000)

// A new document from what the client sent; only these fields are read.
function newTemplate(input, userId, _id) {
    const name = readName(input.name)
    if (!TEMPLATE_TYPES.includes(input.template_type)) {
        throw httpError(400, `template_type must be one of: ${TEMPLATE_TYPES.join(', ')}`)
    }
    checkBody(input.template_type, input.template)
    return new UserTemplate({
        ...(_id !== undefined && { _id }),
        userId,
        name,
        nameKey: nameKey(name),
        description: input.description === undefined ? '' : readDescription(input.description),
        template_type: input.template_type,
        template: input.template,
        template_hash: hashTemplate(input.template)
    })
}

// The list without bodies; `ids` returns those templates with their bodies.
router.get('/', async (req, res) => {
    const { type, enabled, ids } = req.query
    const filter = { userId: req.auth.sub }
    if (type !== undefined) {
        if (!TEMPLATE_TYPES.includes(type)) throw httpError(400, 'unknown type')
        filter.template_type = type
    }
    if (enabled !== undefined) {
        if (enabled !== 'true' && enabled !== 'false') throw httpError(400, 'enabled must be true or false')
        filter.enabled = enabled === 'true'
    }
    if (ids !== undefined) {
        if (typeof ids !== 'string') throw httpError(400, 'ids must be a comma-separated list')
        filter._id = { $in: ids.split(',').filter(id => mongoose.isValidObjectId(id)) }
    }
    const query = UserTemplate.find(filter).sort({ nameKey: 1 })
    if (ids === undefined) query.select('-template')
    res.json((await query.lean()).map(toResponse))
})

async function findOwn(req) {
    const template = mongoose.isValidObjectId(req.params.id)
        ? await UserTemplate.findOne({ _id: req.params.id, userId: req.auth.sub })
        : null
    if (template === null) throw httpError(404, 'cannot find user template')
    return template
}

router.get('/:id', async (req, res) => {
    res.json(toResponse((await findOwn(req)).toObject()))
})

router.post('/', async (req, res) => {
    const template = newTemplate(req.body ?? {}, req.auth.sub)
    // refuses unknown references (a new template cannot be in a cycle: nothing refers to it yet)
    await resolveTemplates(collectReferences(template.template), req.auth.sub, loadUserTemplates)
    try {
        await template.save()
    } catch (err) {
        throw duplicateKey(err) ? nameInUse(template.name) : err
    }
    res.status(201).json(toResponse(template.toObject()))
})

// Creates several templates at once, all or none. They refer to each other by their temporary `key`.
router.post('/batch', async (req, res) => {
    const inputs = req.body?.templates
    if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > MAX_BATCH || !inputs.every(isRecord)) {
        throw httpError(400, `templates must be a list of 1 to ${MAX_BATCH} templates`)
    }
    const ids = new Map()
    for (const { key } of inputs) {
        if (typeof key !== 'string' || key === '' || ids.has(key)) {
            throw httpError(400, 'each template needs its own key')
        }
        ids.set(key, new mongoose.Types.ObjectId())
    }
    const useIds = value => {
        if (Array.isArray(value)) return value.map(useIds)
        if (!isRecord(value)) return value
        return Object.fromEntries(Object.entries(value).map(([key, item]) => {
            if (key !== 'user_template') return [key, useIds(item)]
            if (ids.has(item)) return [key, String(ids.get(item))]
            if (isRecord(item) && ids.has(item.template_name)) {
                return [key, { ...useIds(item), template_name: String(ids.get(item.template_name)) }]
            }
            return [key, useIds(item)]
        }))
    }
    const templates = inputs.map(input =>
        newTemplate({ ...input, template: useIds(input.template) }, req.auth.sub, ids.get(input.key)))

    const names = new Set()
    for (const template of templates) {
        if (names.has(template.nameKey)) throw nameInUse(template.name)
        names.add(template.nameKey)
    }
    const taken = await UserTemplate.findOne({ userId: req.auth.sub, nameKey: { $in: [...names] } }).lean()
    if (taken !== null) throw nameInUse(taken.name)
    await Promise.all(templates.map(template => template.validate()))
    const overlay = new Map(templates.map(template => [String(template._id), template]))
    await resolveTemplates([...overlay.keys()], req.auth.sub, loadUserTemplates, overlay)

    try {
        await UserTemplate.insertMany(templates)
    } catch (err) {
        // another request took a name in between: remove what was inserted
        await UserTemplate.deleteMany({ _id: { $in: [...ids.values()] } })
        throw duplicateKey(err) ? httpError(409, 'A name is already in use') : err
    }
    res.status(201).json({ ids: Object.fromEntries([...ids].map(([key, id]) => [key, String(id)])) })
})

router.patch('/:id', async (req, res) => {
    const template = await findOwn(req)
    const body = req.body ?? {}
    if (body.template_type !== undefined && body.template_type !== template.template_type) {
        throw httpError(400, 'The type of a user template cannot change')
    }
    if (body.name !== undefined) {
        template.name = readName(body.name)
        template.nameKey = nameKey(template.name)
    }
    if (body.description !== undefined) template.description = readDescription(body.description)
    if (body.enabled !== undefined) {
        if (typeof body.enabled !== 'boolean') throw httpError(400, 'enabled must be true or false')
        template.enabled = body.enabled
    }
    if (body.template !== undefined) {
        checkBody(template.template_type, body.template)
        const hash = hashTemplate(body.template)
        if (hash !== template.template_hash) {
            const id = String(template._id)
            const overlay = new Map([[id, { name: template.name, template: body.template }]])
            await resolveTemplates([id], req.auth.sub, loadUserTemplates, overlay)
            template.template = body.template
            template.template_hash = hash
        }
    }
    try {
        await template.save()
    } catch (err) {
        throw duplicateKey(err) ? nameInUse(template.name) : err
    }
    res.json(toResponse(template.toObject()))
})

module.exports = router
