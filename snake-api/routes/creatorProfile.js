// The caller's creator name. It is chosen once: there is no update.
const express = require('express')
const CreatorProfile = require('../models/creatorProfile')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')

const router = express.Router()
router.use(requireUser)

router.get('/me', async (req, res) => {
    const profile = await CreatorProfile.findOne({ userId: req.auth.sub }).lean()
    res.json({ creator_name: profile?.creator_name ?? null })
})

router.post('/', async (req, res) => {
    const value = req.body?.creator_name
    if (typeof value !== 'string' || value.trim() === '') throw httpError(400, 'creator_name is required')
    const creator_name = value.trim()
    if (creator_name.length > 100) throw httpError(400, 'creator_name is too long')
    const fixed = () => httpError(409, 'Your creator name cannot change', { code: 'creator_name_fixed' })
    if (await CreatorProfile.exists({ userId: req.auth.sub }) !== null) throw fixed()
    try {
        await CreatorProfile.create({ userId: req.auth.sub, creator_name, nameKey: creator_name.toLowerCase() })
    } catch (err) {
        if (err.code !== 11000) throw err
        if (err.keyPattern?.userId) throw fixed()
        throw httpError(409, `The creator name "${creator_name}" is already taken`, { code: 'creator_name_taken' })
    }
    res.status(201).json({ creator_name })
})

module.exports = router
