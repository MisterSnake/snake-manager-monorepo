// Published templates, for every signed-in user. Bodies are never returned.
const express = require('express')
const mongoose = require('mongoose')
const PublicTemplate = require('../models/publicTemplate')
const { TEMPLATE_TYPES } = require('../models/userTemplate')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')
const { escapeRegex, parseIntParam } = require('./query')
const { alternativesOf } = require('../templates/public-checks')
const { removedTemplate } = require('../templates/public')
const { toSummary } = require('./publicTemplateResponse')

const router = express.Router()
router.use(requireUser)

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100
const ORDER = { nameKey: 1, creatorKey: 1, template_version: -1, _id: 1 }
// the response never holds them: `toSummary` keeps only the inner templates' names and types
const WITHOUT_BODIES = '-template -inner_templates.template_value'

function readText(value, name) {
    if (value === undefined) return ''
    if (typeof value !== 'string' || value.length > 100) throw httpError(400, `${name} must be a short string`)
    return value.trim()
}

function readFlag(value, name) {
    if (value !== undefined && value !== 'true' && value !== 'false') throw httpError(400, `${name} must be true or false`)
    return value === 'true'
}

function listFilter(query, userId) {
    const filter = { state: 'available' }
    const creator = readText(query.creator, 'creator')
    if (creator !== '') filter.creatorKey = { $regex: `^${escapeRegex(creator.toLowerCase())}` }
    const mine = readFlag(query.mine, 'mine')
    if (mine) filter.user_id = userId
    // only the creator can list what they disabled
    if (readFlag(query.disabled, 'disabled') && mine) filter.state = { $in: ['available', 'disabled'] }
    if (query.type !== undefined) {
        if (!TEMPLATE_TYPES.includes(query.type)) throw httpError(400, 'unknown type')
        filter.template_type = query.type
    }
    const name = readText(query.q, 'q')
    if (name !== '') filter.nameKey = { $regex: escapeRegex(name.toLowerCase()) }
    if (query.version !== undefined) {
        filter.template_version = parseIntParam(query.version, 'version', undefined, Number.MAX_SAFE_INTEGER)
    }
    return filter
}

router.get('/', async (req, res) => {
    const page = parseIntParam(req.query.page, 'page', 1, Number.MAX_SAFE_INTEGER)
    const limit = parseIntParam(req.query.limit, 'limit', DEFAULT_LIMIT, MAX_LIMIT)
    const filter = listFilter(req.query, req.auth.sub)
    // `latest` keeps the newest of the matching versions of each template
    const newest = [
        { $sort: { template_version: -1 } },
        { $group: { _id: '$user_template_id', version: { $first: '$$ROOT' } } },
        { $replaceRoot: { newRoot: '$version' } }
    ]
    const [result] = await PublicTemplate.aggregate([
        { $match: filter },
        { $project: { template: 0, 'inner_templates.template_value': 0 } },
        ...(readFlag(req.query.latest, 'latest') ? newest : []),
        { $facet: {
            items: [{ $sort: ORDER }, { $skip: (page - 1) * limit }, { $limit: limit }],
            count: [{ $count: 'total' }]
        } }
    ])
    const total = result.count[0]?.total ?? 0
    res.json({
        items: result.items.map(item => toSummary(item, req.auth.sub)),
        page, limit, total,
        totalPages: Math.ceil(total / limit)
    })
})

async function find(req) {
    const template = mongoose.isValidObjectId(req.params.id)
        ? await PublicTemplate.findById(req.params.id).select(WITHOUT_BODIES).lean()
        : null
    if (template === null) throw httpError(404, 'cannot find public template')
    return template
}

// Disabled ones too: the editor shows the names of the templates in use.
router.get('/:id', async (req, res) => {
    const template = await find(req)
    if (template.state === 'removed') {
        throw httpError(410, removedTemplate(template).message, {
            state: 'removed',
            template_name: template.template_name,
            creator_name: template.creator_name,
            template_version: template.template_version
        })
    }
    res.json(toSummary(template, req.auth.sub))
})

router.get('/:id/alternatives', async (req, res) => {
    const alternatives = await alternativesOf(await find(req))
    res.json(alternatives.map(item => toSummary(item, req.auth.sub)))
})

router.patch('/:id/state', async (req, res) => {
    const template = await find(req)
    if (template.user_id !== req.auth.sub) throw httpError(403, 'Only the creator can change its state')
    const state = req.body?.state
    if (state !== 'available' && state !== 'disabled') throw httpError(400, 'state must be available or disabled')
    const updated = await PublicTemplate.findOneAndUpdate(
        { _id: template._id, state: { $ne: 'removed' } }, { state }, { returnDocument: 'after' }).select(WITHOUT_BODIES).lean()
    if (updated === null) throw httpError(409, 'A removed template cannot change')
    res.json(toSummary(updated, req.auth.sub))
})

module.exports = router
