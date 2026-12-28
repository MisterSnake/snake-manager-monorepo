// The daily limit of each user. A generation is reserved before the model is called, and given back if it is not served.
const Usage = require('../models/graphicGenerationUsage')

const today = () => new Date().toISOString().slice(0, 10)

// Reserves one if the user has any left. Returns its day, or null.
async function reserve(userId, limit) {
    const day = today()
    const take = options => Usage.findOneAndUpdate({ userId, day, used: { $lt: limit } }, { $inc: { used: 1 } }, options)
    if (limit <= 0) return null
    try {
        await take({ upsert: true })
        return day
    } catch (err) {
        if (err.code !== 11000) throw err
        // the day's document exists: the limit was reached, or another request has just created it
        return await take({}) === null ? null : day
    }
}

async function giveBack(userId, day) {
    await Usage.updateOne({ userId, day, used: { $gt: 0 } }, { $inc: { used: -1 } })
}

async function usedToday(userId) {
    return (await Usage.findOne({ userId, day: today() }).lean())?.used ?? 0
}

module.exports = { reserve, giveBack, usedToday }
