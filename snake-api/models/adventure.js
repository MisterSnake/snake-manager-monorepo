const mongoose = require('mongoose')

// A preview image (models/adventurePreview.js) and what it is of: the map by its `_editor.id`, or by its place for one without
// an id; neither for the first map. `fingerprint` is the editor's, to know whether the map has changed.
const previewSchema = new mongoose.Schema({
    version: { type: String, required: true },
    map_id: String,
    map_index: Number,
    fingerprint: { type: String, required: true }
}, { _id: false })

const adventureSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: false
    },
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    ready: {
        type: Boolean,
        required: true,
        default: false
    },
    userId:{
        type: String,
        required: true
    },
    configuration: {

    },
    // At most 5, the cover first. Without a default: the next save of an adventure without the list would write an empty
    // one, over an image stored meanwhile.
    previews: {
        type: [previewSchema],
        default: undefined
    }
}, {
    // an empty object has a meaning in a configuration: `{default_graphic: {}}` is the game's own graphic
    minimize: false
})

// Public listing: published adventures, newest first.
adventureSchema.index({ ready: 1, date: -1 })
// Owner listing.
adventureSchema.index({ userId: 1, date: -1 })

module.exports = mongoose.model('Adventure', adventureSchema, 'adventures')
