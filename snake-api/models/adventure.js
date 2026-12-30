const mongoose = require('mongoose')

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
