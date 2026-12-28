// How many graphics and templates reached the user's lists since each one was last opened.
const express = require('express')
const GraphicGeneration = require('../models/graphicGeneration')
const LibraryVisit = require('../models/libraryVisit')
const UserTemplate = require('../models/userTemplate')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')

const router = express.Router()
router.use(requireUser)

const LISTS = { unused_graphics: 'unused_seen_at', user_templates: 'templates_seen_at' }

// The user's dates. The first time they are the present: nothing the user already had is new.
async function visitsOf(userId) {
    const now = new Date()
    const read = () => LibraryVisit.findOneAndUpdate({ userId }, { $setOnInsert: { unused_seen_at: now, templates_seen_at: now } },
        { upsert: true, returnDocument: 'after' }).lean()
    try {
        return await read()
    } catch (err) {
        // another request has just created them
        if (err.code !== 11000) throw err
        return read()
    }
}

async function newsOf({ userId, unused_seen_at, templates_seen_at }) {
    const [[graphics], user_templates] = await Promise.all([
        GraphicGeneration.aggregate([
            { $match: { userId, status: 'ready', ready_at: { $gt: unused_seen_at } } },
            // the head and the body of a snake are two
            { $group: { _id: null, count: { $sum: { $size: '$graphics' } } } }
        ]),
        UserTemplate.countDocuments({ userId, creation_date: { $gt: templates_seen_at } })
    ])
    return { unused_graphics: graphics?.count ?? 0, user_templates }
}

router.get('/', async (req, res) => {
    res.json(await newsOf(await visitsOf(req.auth.sub)))
})

// The user saw a list whose newest entry arrived at `until`: what arrived later is still new.
router.post('/:list/read', async (req, res) => {
    const field = Object.hasOwn(LISTS, req.params.list) ? LISTS[req.params.list] : undefined
    if (field === undefined) throw httpError(404, 'unknown list')
    const until = typeof req.body?.until === 'string' ? new Date(req.body.until) : null
    if (until === null || Number.isNaN(until.getTime())) throw httpError(400, 'until must be a date')
    const userId = req.auth.sub
    await visitsOf(userId)
    // it never goes back, nor hides what is still to come
    const seen = new Date(Math.min(until.getTime(), Date.now()))
    const visits = await LibraryVisit.findOneAndUpdate({ userId }, { $max: { [field]: seen } }, { returnDocument: 'after' }).lean()
    res.json(await newsOf(visits))
})

module.exports = router
