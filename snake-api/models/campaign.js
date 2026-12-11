const mongoose = require('mongoose')

const campaignSchema = new mongoose.Schema({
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
})

module.exports = mongoose.model('Campaign', campaignSchema, 'campaigns')