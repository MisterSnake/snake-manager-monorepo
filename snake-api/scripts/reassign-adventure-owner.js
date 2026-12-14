// One-off: move adventures from one owner (Auth0 `sub`) to another.
// Needed when users switch to Google login, because their `sub` changes
// (e.g. `auth0|abc` -> `google-oauth2|123`).
//
//   node scripts/reassign-adventure-owner.js <old-sub> <new-sub> [--dry-run]
//
// Idempotent: a second run finds nothing to move. Back up first (mongodump).
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const Adventure = require('../models/adventure')

async function main() {
    const args = process.argv.slice(2)
    const dryRun = args.includes('--dry-run')
    const [oldSub, newSub] = args.filter(a => !a.startsWith('--'))
    if (!oldSub || !newSub || oldSub === newSub) {
        throw new Error('Usage: node scripts/reassign-adventure-owner.js <old-sub> <new-sub> [--dry-run]')
    }
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not set')
    }
    await mongoose.connect(process.env.DATABASE_URL)

    const count = await Adventure.countDocuments({ userId: oldSub })
    if (dryRun) {
        console.log(`[dry run] ${count} adventure(s) owned by "${oldSub}" would move to "${newSub}".`)
        return
    }
    const result = await Adventure.updateMany({ userId: oldSub }, { $set: { userId: newSub } })
    console.log(`Moved ${result.modifiedCount} adventure(s) from "${oldSub}" to "${newSub}".`)
}

main()
    .catch(err => {
        console.error('Failed:', err.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
