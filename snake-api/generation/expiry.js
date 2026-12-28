// How long a generation without a result is kept.
const GraphicGeneration = require('../models/graphicGeneration')

const KEPT_MS = 7 * 24 * 60 * 60 * 1000
const OLD_INDEX = 'createdAt_1'
const NAMESPACE_NOT_FOUND = 26

const expiryFrom = date => new Date(date.getTime() + KEPT_MS)

// Every generation used to be deleted 7 days after it was created, by an index over `createdAt`. Drops it, and gives
// those made then the dates they have now. Does nothing the next time.
async function replaceOldExpiry() {
    const { collection } = GraphicGeneration
    try {
        const indexes = await collection.indexes()
        if (!indexes.some(index => index.name === OLD_INDEX)) return
    } catch (err) {
        if (err.code === NAMESPACE_NOT_FOUND) return
        throw err
    }
    // the dates first: if this stops halfway, the index is still there and the next start repeats it
    await collection.updateMany({ status: 'ready', ready_at: { $exists: false } },
        [{ $set: { ready_at: '$createdAt' } }, { $unset: 'expires_at' }])
    await collection.updateMany({ status: { $ne: 'ready' }, expires_at: { $exists: false } },
        [{ $set: { expires_at: { $add: ['$createdAt', KEPT_MS] } } }])
    await collection.dropIndex(OLD_INDEX)
}

module.exports = { expiryFrom, replaceOldExpiry }
