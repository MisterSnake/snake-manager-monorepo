// How many generations each user has used in a day (UTC).
const mongoose = require('mongoose')

const usageSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    // YYYY-MM-DD
    day: { type: String, required: true },
    used: { type: Number, required: true, default: 0 },
    createdAt: { type: Date, default: Date.now, expires: '7d' }
})

usageSchema.index({ userId: 1, day: 1 }, { unique: true })

module.exports = mongoose.model('GraphicGenerationUsage', usageSchema, 'graphic_generation_usage')
