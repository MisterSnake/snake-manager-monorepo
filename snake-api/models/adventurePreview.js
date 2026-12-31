const mongoose = require('mongoose')

// One preview image of an adventure, apart from it, so that lists and saves never carry it. It never changes: another
// image is another document.
const adventurePreviewSchema = new mongoose.Schema({
    // its `version` in the adventure's `previews`
    _id: String,
    adventure_id: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    image: { type: Buffer, required: true },
    content_type: { type: String, required: true }
}, { versionKey: false })

module.exports = mongoose.model('AdventurePreview', adventurePreviewSchema, 'adventure_previews')
