// When each user last opened Unused graphics and My Templates: the badges count what arrived later.
const mongoose = require('mongoose')

const visitSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    unused_seen_at: { type: Date, required: true },
    templates_seen_at: { type: Date, required: true }
})

module.exports = mongoose.model('LibraryVisit', visitSchema, 'library_visits')
