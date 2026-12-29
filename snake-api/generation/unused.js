// What a user does with the graphics of a `ready` generation: save them as user templates, or take them out because an
// adventure has them now.
const crypto = require('node:crypto')
const mongoose = require('mongoose')
const GraphicGeneration = require('../models/graphicGeneration')
const UserTemplate = require('../models/userTemplate')
const { httpError } = require('../errors')
const { newTemplate, nameInUse, duplicateKey } = require('../templates/user-template')

// The id of the template a graphic becomes. It depends only on the graphic, so that a repeated save finds what an earlier
// one created, even when the generation is gone.
const templateId = (generationId, type) =>
    new mongoose.Types.ObjectId(crypto.createHash('sha256').update(`${generationId}:${type}`).digest('hex').slice(0, 24))

// The templates these types were saved as, or null unless all of them were.
async function findSaved(generationId, types, userId) {
    const ids = types.map(type => templateId(generationId, type))
    const found = await UserTemplate.find({ _id: { $in: ids }, userId }).lean()
    return types.length > 0 && found.length === types.length ? ids.map(id => found.find(template => template._id.equals(id))) : null
}

// Stores a template; false when a save of the same graphic did it first.
async function insert(template) {
    try {
        await template.save()
        return true
    } catch (err) {
        if (!duplicateKey(err)) throw err
        if (await UserTemplate.exists({ _id: template._id }) !== null) return false
        throw nameInUse(template.name)
    }
}

// Creates a user template for each graphic, all or none, with `names` by type, and deletes the generation. There are no
// transactions (a local MongoDB has none): a save that stops halfway is completed by repeating it.
async function saveGraphics(generation, names) {
    const { _id, userId, graphics } = generation
    const templates = graphics.map(graphic =>
        newTemplate({ ...graphic, name: names[graphic.template_type] }, userId, templateId(_id, graphic.template_type)))
    const ids = templates.map(template => template._id)
    const repeated = templates.find((template, i) => templates.slice(0, i).some(other => other.nameKey === template.nameKey))
    if (repeated !== undefined) throw nameInUse(repeated.name)
    const existing = new Set((await UserTemplate.find({ _id: { $in: ids } }).select('_id').lean()).map(template => String(template._id)))
    const missing = templates.filter(template => !existing.has(String(template._id)))
    // not one of these templates: a save of the same graphic may have just created it
    const taken = await UserTemplate.findOne({ _id: { $nin: ids }, userId, nameKey: { $in: missing.map(template => template.nameKey) } }).lean()
    if (taken !== null) throw nameInUse(taken.name)
    const created = []
    try {
        for (const template of missing) {
            if (await insert(template)) created.push(template._id)
        }
    } catch (err) {
        // a name was taken in between: remove what this save created
        await UserTemplate.deleteMany({ _id: { $in: created } })
        throw err
    }
    await GraphicGeneration.deleteOne({ _id, userId })
    return findSaved(_id, graphics.map(graphic => graphic.template_type), userId)
}

// Takes the graphics of these types out; the generation goes on with the others, or is deleted without any.
async function takeOut({ _id, userId }, types) {
    const ofTypes = { template_type: { $in: types } }
    const left = await GraphicGeneration.findOneAndUpdate({ _id, userId, status: 'ready' },
        { $pull: { types: { $in: types }, graphics: ofTypes, base: ofTypes } }, { returnDocument: 'after' }).lean()
    if (left?.types.length === 0) await GraphicGeneration.deleteOne({ _id, types: { $size: 0 } })
}

module.exports = { saveGraphics, findSaved, takeOut }
