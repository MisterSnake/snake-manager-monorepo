// The caller's template library. Templates are never deleted, only disabled.
const express = require('express')
const mongoose = require('mongoose')
const UserTemplate = require('../models/userTemplate')
const PublicTemplate = require('../models/publicTemplate')
const CreatorProfile = require('../models/creatorProfile')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')
const { hashTemplate } = require('../templates/hash')
const { PUBLIC, collectReferences, isRecord } = require('../templates/references')
const { resolveTemplates } = require('../templates/resolve')
const { loadUserTemplates, loadPublicTemplates } = require('../templates/loader')
const { checkPublicReferences } = require('../templates/public-checks')
const { extractParameters } = require('../templates/parameters')
const { toSummary } = require('./publicTemplateResponse')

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

// Writes the public templates the body reaches. `had` holds the references the stored body already made.
async function setDependencies(template, had = []) {
    const references = collectReferences(template.template, PUBLIC)
    template.template_dependency_list = await checkPublicReferences(references, had, loadPublicTemplates)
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
    await setDependencies(template)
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
    for (const template of templates) await setDependencies(template)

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
            const had = collectReferences(template.template, PUBLIC)
            template.template = body.template
            await setDependencies(template, had)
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

router.get('/:id/versions', async (req, res) => {
    const template = await findOwn(req)
    const versions = await PublicTemplate.find({ user_template_id: String(template._id) })
        .select('-template').sort({ template_version: -1 }).lean()
    res.json(versions.map(version => toSummary(version, req.auth.sub)))
})

function readPublicName(template, value) {
    if (template.public_name !== '') {
        if (value !== undefined) throw httpError(400, 'The public name cannot change')
        return template.public_name
    }
    if (typeof value !== 'string' || value.trim() === '') {
        throw httpError(400, 'public_name is required on the first publication')
    }
    if (value.trim().length > 100) throw httpError(400, 'public_name is too long')
    return value.trim()
}

const racing = () => httpError(409, 'This template was published meanwhile; try again')

// Whether publishing `body` would repeat the last published version: the editor does not offer it then.
router.post('/:id/publish-check', async (req, res) => {
    const template = await findOwn(req)
    const body = req.body?.body
    if (!isRecord(body) && !Array.isArray(body)) throw httpError(400, 'body is required')
    res.json({ published: hashTemplate(body) === template.last_published_hash })
})

// Publishes a new version. `body` is the template as the editor consolidated it from the saved state that
// `source_hash` names.
router.post('/:id/publish', async (req, res) => {
    const template = await findOwn(req)
    const { body, source_hash, public_name } = req.body ?? {}
    if (!template.enabled) throw httpError(409, 'A disabled template cannot be published')
    if (source_hash !== template.template_hash) {
        throw httpError(409, 'The template changed since it was prepared; save it and publish again')
    }
    const profile = await CreatorProfile.findOne({ userId: req.auth.sub }).lean()
    if (profile === null) throw httpError(409, 'A creator name is required', { code: 'creator_name_required' })

    const name = readPublicName(template, public_name)
    const id = String(template._id)
    const sameName = await PublicTemplate.exists(
        { user_id: req.auth.sub, nameKey: nameKey(name), user_template_id: { $ne: id } })
    if (sameName !== null) {
        throw httpError(409, `You already have a public template named "${name}"`, { code: 'public_name_taken' })
    }

    checkBody(template.template_type, body)
    if (collectReferences(body).length > 0) throw httpError(422, 'The body still refers to a user template')
    const hash = hashTemplate(body)
    if (hash === template.last_published_hash) throw httpError(409, 'This version is already published')
    const dependencies = await checkPublicReferences(collectReferences(body, PUBLIC), [], loadPublicTemplates)

    let published
    try {
        published = await PublicTemplate.create({
            template_name: name,
            nameKey: nameKey(name),
            description: template.description,
            template_type: template.template_type,
            template_version: template.last_published_version + 1,
            creator_name: profile.creator_name,
            creatorKey: profile.nameKey,
            user_id: req.auth.sub,
            user_template_id: id,
            template: body,
            template_dependency_list: dependencies,
            parameters: extractParameters(body)
        })
    } catch (err) {
        throw duplicateKey(err) ? racing() : err
    }
    const updated = await UserTemplate.findOneAndUpdate(
        { _id: template._id, last_published_version: template.last_published_version },
        { public_name: name, last_published_hash: hash, last_published_version: published.template_version },
        { returnDocument: 'after' }).lean()
    if (updated === null) {
        await published.deleteOne()
        throw racing()
    }
    res.status(201).json({
        public_template: toSummary(published.toObject(), req.auth.sub),
        user_template: toResponse(updated)
    })
})

module.exports = router
