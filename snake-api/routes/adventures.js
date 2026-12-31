require('dotenv').config({ quiet: true })
const express = require('express')
const router = express.Router()
const Adventure = require('../models/adventure')
const AdventurePreview = require('../models/adventurePreview')
const util = require('util')
const { requireUser } = require('../auth')
const { expandConfiguration } = require('../templates/expand')
const { prepareConfiguration } = require('../templates/save')
const { loadUserTemplates } = require('../templates/loader')
const { httpError } = require('../errors')
const { parseIntParam, escapeRegex } = require('./query')


const LIST_FIELDS = 'name description date ready previews.version'
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100
const SORT_FIELDS = ['date', 'name']

// An adventure as the lists give it: of its images, only the versions, which their addresses need.
function listItem(adventure) {
    const { previews = [], ...item } = adventure.toObject()
    return { ...item, preview_versions: previews.map(preview => preview.version) }
}

function badRequest(message) {
    const err = new Error(message)
    err.status = 400
    return err
}

function parseDateParam(value, name) {
    if (value === undefined) return undefined
    const d = typeof value === 'string' ? new Date(value) : new Date(NaN)
    if (isNaN(d.getTime())) {
        throw badRequest(`${name} must be a valid ISO date`)
    }
    return d
}

// Get the authenticated user's own adventures (published and drafts)
router.get('/mine', requireUser, async (req,res,next) => {
    try{
        const adventures = await Adventure.find({ userId: req.auth.sub })
            .select(LIST_FIELDS)
            .sort({ date: -1 });
        res.json(adventures.map(listItem));
    } catch (err){
        next(err)
    }
});

// Get all published adventures: requires sign-in, paginated and filtered
router.get('/', requireUser, async (req,res,next) => {
    try{
        const q = req.query
        const page = parseIntParam(q.page, 'page', 1, Number.MAX_SAFE_INTEGER)
        const limit = parseIntParam(q.limit, 'limit', DEFAULT_LIMIT, MAX_LIMIT)

        const sortField = q.sort ?? 'date'
        if (!SORT_FIELDS.includes(sortField)) {
            throw badRequest(`sort must be one of: ${SORT_FIELDS.join(', ')}`)
        }
        const order = q.order ?? (sortField === 'date' ? 'desc' : 'asc')
        if (order !== 'asc' && order !== 'desc') {
            throw badRequest('order must be asc or desc')
        }

        const filter = { ready: true }
        if (q.q !== undefined) {
            if (typeof q.q !== 'string') throw badRequest('q must be a string')
            if (q.q.length > 100) throw badRequest('q is too long')
            if (q.q.trim() !== '') {
                filter.name = { $regex: escapeRegex(q.q.trim()), $options: 'i' }
            }
        }
        const from = parseDateParam(q.from, 'from')
        const to = parseDateParam(q.to, 'to')
        if (from || to) {
            filter.date = {}
            if (from) filter.date.$gte = from
            if (to) filter.date.$lte = to
        }

        const sort = { [sortField]: order === 'asc' ? 1 : -1, _id: 1 }
        const [items, total] = await Promise.all([
            Adventure.find(filter)
                .select(LIST_FIELDS)
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit),
            Adventure.countDocuments(filter)
        ])
        res.json({ items: items.map(listItem), page, limit, total, totalPages: Math.ceil(total / limit) })
    } catch (err){
        next(err)
    }
});




// Get one
// Drafts are visible only to their owner; `userId` and `previews` are only shown to the owner.
// The configuration comes ready to play, expanded with the owner's templates; `?view=stored` gives the owner the
// stored form, for editing.
router.get('/:id', requireUser, getAdventure, async (req,res) => {
    const isOwner = res.adventure.userId === req.auth.sub
    if(!res.adventure.ready && !isOwner){
        return res.status(404).json({message:'cannot find adventure'})
    }
    const stored = req.query.view === 'stored'
    if(stored && !isOwner){
        return res.status(403).json({message: 'Forbidden'})
    }
    const body = res.adventure.toObject()
    if(!stored && body.configuration != null){
        body.configuration = await expandConfiguration(body.configuration, res.adventure.userId, loadUserTemplates)
    }
    if(!isOwner){
        delete body.userId
        delete body.previews
    }
    res.json(body)
});

// Expands a configuration that may not be saved, as playing it would (the editor's previews and tests).
router.post('/:id/expand', requireUser, getAdventure, async (req, res) => {
    if(res.adventure.userId !== req.auth.sub){
        return res.status(403).json({message: 'Forbidden'})
    }
    const configuration = req.body?.configuration
    if(configuration == null){
        throw httpError(400, 'configuration is required')
    }
    res.json({ configuration: await expandConfiguration(configuration, req.auth.sub, loadUserTemplates) })
})


router.use('/:id/preview-images', require('./previewImages'))

// Create one
router.post('/',requireUser, async (req,res) => {
    const body = req.body ?? {}
    const adventure = new Adventure(
        {
            name: body.name,
            userId: req.auth.sub
        })
    console.log(util.inspect(adventure, false, null, true))
    try {
        const newAdventure = await adventure.save()
        console.log('Created adventure')
        console.log(util.inspect(newAdventure, false, null, true))
        res.status(201).json(newAdventure);

    }catch(err){
        console.log('ERROR CREATING ADVENTURE')
        res.status(400).json({message: err.message})
    }


});

// Delete one
router.delete('/:id',requireUser, getAdventure, async (req, res) => {
    if(res.adventure.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbidden'})
        console.log(util.inspect(res.adventure, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    try{
        // the images first: if the adventure cannot be deleted afterwards, deleting it again leaves nothing behind
        await AdventurePreview.deleteMany({ adventure_id: res.adventure._id })
        await res.adventure.deleteOne()
        res.json({success: true})
    }catch(err){
        res.status(500).json({message: err.message})
    }
})

// Update one
router.patch('/:id', requireUser,getAdventure,async (req, res) => {
    if(res.adventure.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbidden'})
        console.log(util.inspect(res.adventure, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    // Express 5 leaves req.body undefined when no body was parsed
    const body = req.body ?? {}
    const wasReady = res.adventure.ready
    if(body.ready  != null){
        res.adventure.ready = body.ready
    }
    // only when it is published: one published before images existed can still be saved
    if(res.adventure.ready && !wasReady && !res.adventure.previews?.length){
        throw httpError(409, 'A preview image is needed to publish the adventure', { code: 'preview_image_required' })
    }
    if(body.name != null){
        res.adventure.name = body.name
    }
    if(body.configuration != null){
        // refuses what the adventure may not hold and writes its dependency lists (a 4xx through the error handler)
        res.adventure.configuration = await prepareConfiguration(
            body.configuration, res.adventure.configuration, req.auth.sub, loadUserTemplates)
    }
    if(body.description  != null){
        res.adventure.description = body.description
    }
    try{

        const updatedAdventure =  await res.adventure.save()
        res.json(updatedAdventure)
    }catch(err){
        res.status(400).json({message: err.message})
    }
})

async function  getAdventure(req, res,next){
    let adventure;
    try{
        adventure = await Adventure.findById(req.params.id)
        if(adventure == null){
            return res.status(404).json({message:'cannot find adventure'})
        }
    }catch(err){
        return res.status(500).json({message: err.message})
    }
    res.adventure = adventure
    next()
}


module.exports = router
