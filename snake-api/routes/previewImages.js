// The preview images of an adventure: `/adventures/:id/preview-images`. The adventure has their list, `previews`, the
// cover first; each image is a document of its own, written before the list has it and deleted after the list loses it.
// The list is changed by one conditional update, which holds the rules with requests at the same time and cannot
// overwrite a save of the configuration.
const crypto = require('crypto')
const express = require('express')
const Adventure = require('../models/adventure')
const AdventurePreview = require('../models/adventurePreview')
const { requireUser } = require('../auth')
const { httpError } = require('../errors')
const { readImage } = require('../images')

const WIDTH = 800
const HEIGHT = 500
const MAX_BYTES = 100 * 1024
const MAX_IMAGES = 5

const router = express.Router({ mergeParams: true })
router.use(requireUser)

async function findAdventure({ id }) {
    return /^[0-9a-f]{24}$/i.test(id) ? Adventure.findById(id).select('userId ready previews') : null
}

async function requireOwner(req, res, next) {
    const adventure = await findAdventure(req.params)
    if (adventure === null) throw httpError(404, 'cannot find adventure')
    if (adventure.userId !== req.auth.sub) throw httpError(403, 'Forbidden')
    res.adventure = adventure
    next()
}

// The bytes as they arrive: the declared type says nothing.
const readBody = express.raw({ type: () => true, limit: MAX_BYTES, inflate: false })

function readMap({ map_id, map_index }) {
    if (map_id !== undefined && map_index !== undefined) {
        throw httpError(400, 'map_id and map_index cannot be used together')
    }
    if (map_id !== undefined) {
        if (typeof map_id !== 'string' || map_id === '' || map_id.length > 100) throw httpError(400, 'map_id is not valid')
        return { map_id }
    }
    if (map_index !== undefined) {
        if (typeof map_index !== 'string' || !/^\d{1,6}$/.test(map_index)) throw httpError(400, 'map_index must be a whole number')
        return { map_index: Number(map_index) }
    }
    return {}
}

// Updates the adventure's list when it still meets `condition`; null otherwise.
async function changeList(adventure, condition, update, options) {
    const changed = await Adventure.findOneAndUpdate({ _id: adventure._id, ...condition }, update,
        { returnDocument: 'after', ...options }).select('previews')
    return changed && { previews: changed.previews ?? [] }
}

// Stores the image of the request and has the list take it; the image is deleted when the list does not.
async function storeImage(req, adventure, takeIt) {
    const { fingerprint } = req.query
    if (typeof fingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(fingerprint)) {
        throw httpError(400, 'fingerprint must be a SHA-256 in hexadecimal')
    }
    const map = readMap(req.query)
    const image = Buffer.isBuffer(req.body) ? readImage(req.body) : null
    if (image === null || image.animated || image.width !== WIDTH || image.height !== HEIGHT) {
        throw httpError(422, `The image must be a still WebP or JPEG of ${WIDTH} x ${HEIGHT} pixels`)
    }
    const version = crypto.randomUUID()
    await AdventurePreview.create({ _id: version, adventure_id: adventure._id, image: req.body, content_type: image.type })
    let result = null
    try {
        result = await takeIt({ version, ...map, fingerprint })
    } finally {
        if (result === null) await AdventurePreview.deleteOne({ _id: version })
    }
    return result
}

const notFound = () => httpError(404, 'cannot find image')

// Adds one at the end.
router.post('/', requireOwner, readBody, async (req, res) => {
    const result = await storeImage(req, res.adventure, preview =>
        changeList(res.adventure, { [`previews.${MAX_IMAGES - 1}`]: { $exists: false } }, { $push: { previews: preview } }))
    if (result === null) {
        if (await Adventure.exists({ _id: res.adventure._id }) === null) throw httpError(404, 'cannot find adventure')
        throw httpError(409, `An adventure has at most ${MAX_IMAGES} preview images`, { code: 'preview_images_full' })
    }
    res.json(result)
})

// Replaces one, in its place.
router.put('/:version', requireOwner, readBody, async (req, res) => {
    const { version } = req.params
    const result = await storeImage(req, res.adventure, preview =>
        changeList(res.adventure, { 'previews.version': version }, { $set: { 'previews.$': preview } }))
    if (result === null) throw notFound()
    await AdventurePreview.deleteOne({ _id: version, adventure_id: res.adventure._id })
    res.json(result)
})

// Moves one to the first place.
router.post('/:version/cover', requireOwner, async (req, res) => {
    const { version } = req.params
    const those = operator => ({ $filter: { input: '$previews', cond: { [operator]: ['$$this.version', { $literal: version }] } } })
    const result = await changeList(res.adventure, { 'previews.version': version },
        [{ $set: { previews: { $concatArrays: [those('$eq'), those('$ne')] } } }], { updatePipeline: true })
    if (result === null) throw notFound()
    res.json(result)
})

// Deletes one. A published adventure that has images keeps at least one.
router.delete('/:version', requireOwner, async (req, res) => {
    const { version } = req.params
    const result = await changeList(res.adventure,
        { 'previews.version': version, $or: [{ ready: { $ne: true } }, { 'previews.1': { $exists: true } }] },
        { $pull: { previews: { version } } })
    if (result === null) {
        if (await Adventure.exists({ _id: res.adventure._id, 'previews.version': version }) === null) throw notFound()
        throw httpError(409, 'A published adventure needs a preview image', { code: 'preview_image_required' })
    }
    await AdventurePreview.deleteOne({ _id: version, adventure_id: res.adventure._id })
    res.json(result)
})

// To the owner, and to anybody signed in while the adventure is published. 404 otherwise, without saying why.
router.get('/:version', async (req, res) => {
    const { version } = req.params
    const adventure = await findAdventure(req.params)
    const allowed = adventure !== null && (adventure.ready || adventure.userId === req.auth.sub)
        && adventure.previews?.some(preview => preview.version === version)
    const preview = allowed ? await AdventurePreview.findById(version) : null
    if (preview === null) throw notFound()
    res.set({
        'Content-Type': preview.content_type,
        // an address never gives another image
        'Cache-Control': 'private, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
    })
    res.send(preview.image)
})

module.exports = router
