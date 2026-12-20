// The public creator name of a user who publishes templates. Chosen once, never changed.
const mongoose = require('mongoose')

const creatorProfileSchema = new mongoose.Schema({
    userId: { type: String, required: true, immutable: true },
    creator_name: { type: String, required: true, maxlength: 100, immutable: true },
    // the name as compared for uniqueness: trimmed and lowercased
    nameKey: { type: String, required: true, immutable: true }
})

creatorProfileSchema.index({ userId: 1 }, { unique: true })
creatorProfileSchema.index({ nameKey: 1 }, { unique: true })

module.exports = mongoose.model('CreatorProfile', creatorProfileSchema, 'creator_profiles')
