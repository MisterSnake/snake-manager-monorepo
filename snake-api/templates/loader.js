const mongoose = require('mongoose')
const UserTemplate = require('../models/userTemplate')
const PublicTemplate = require('../models/publicTemplate')

const objectIds = ids => ids.filter(id => /^[0-9a-f]{24}$/i.test(id)).map(id => new mongoose.Types.ObjectId(id))

const byId = found => new Map(found.map(template => [String(template._id), template]))

// The owner's templates among `ids`, as a map of id to document.
async function loadUserTemplates(ids, ownerId) {
    return byId(await UserTemplate.find({ _id: { $in: objectIds(ids) }, userId: ownerId }).lean())
}

// Public templates of any creator and state.
async function loadPublicTemplates(ids) {
    return byId(await PublicTemplate.find({ _id: { $in: objectIds(ids) } }).lean())
}

module.exports = { loadUserTemplates, loadPublicTemplates }
