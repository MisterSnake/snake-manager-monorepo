// A generation of graphics: what was asked, where it is, and a record of what it took. One that is `ready` is an unused
// graphic: it stays until the user saves, uses or discards it. Any other is deleted 7 days after its last run started.
const mongoose = require('mongoose')

const { Mixed } = mongoose.Schema.Types

const generationSchema = new mongoose.Schema({
    userId: { type: String, required: true, immutable: true },
    // given by the editor, one for each request about this generation: a repeated one does nothing
    request_ids: { type: [String], required: true },
    types: { type: [String], required: true },
    animated: { type: Boolean, required: true },
    description: { type: String, default: '' },
    // a change of these graphics, in the author's words
    base: { type: [Mixed], default: undefined },
    change: { type: String },

    status: { type: String, required: true, enum: ['running', 'ready', 'declined', 'failed', 'unavailable'] },
    // ready: the graphic templates; declined: what the model said
    graphics: { type: [Mixed], default: undefined },
    message: { type: String },
    // of the last answer that could not be used, for the next attempt. Never in a response
    answer: { type: String },
    problems: { type: [Mixed], default: [] },

    // each run (the first one and each retry) has its number, so that a late one cannot change another
    run: { type: Number, required: true, default: 1 },
    started_at: { type: Date, required: true },
    // when its graphics were ready; when it is deleted, unless they are
    ready_at: { type: Date },
    expires_at: { type: Date },
    // whether a generation of the daily limit stands for this one; the day of the one the last run used, if any
    paid: { type: Boolean, required: true, default: false },
    run_day: { type: String, default: null },
    retries: { type: Number, required: true, default: 0 },

    // `{ model, effort, outcome, seconds, usage, problems }` of each request to the model
    attempts: { type: [Mixed], default: [] },
    createdAt: { type: Date, default: Date.now }
}, { minimize: false })

generationSchema.index({ userId: 1, request_ids: 1 }, { unique: true })
generationSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 })
// one in progress for each user
generationSchema.index({ userId: 1 }, { name: 'one_running', unique: true, partialFilterExpression: { status: 'running' } })

module.exports = mongoose.model('GraphicGeneration', generationSchema, 'graphic_generations')
