const mongoose = require('mongoose')
const UserTemplate = require('../models/userTemplate')

// The owner's templates among `ids`, as a map of id to document.
async function loadUserTemplates(ids, ownerId) {
    const valid = ids.filter(id => /^[0-9a-f]{24}$/i.test(id)).map(id => new mongoose.Types.ObjectId(id))
    const found = await UserTemplate.find({ _id: { $in: valid }, userId: ownerId }).lean()
    return new Map(found.map(template => [String(template._id), template]))
}

module.exports = { loadUserTemplates }
