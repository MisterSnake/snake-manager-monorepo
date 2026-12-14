// One-off migration: rename the Mongo collection `campaigns` to `adventures`.
// Idempotent. Run once per environment BEFORE deploying the API that uses the
// `Adventure` model:  node scripts/rename-campaigns-collection.js
// Back up first on production (mongodump).
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')

const OLD_NAME = 'campaigns'
const NEW_NAME = 'adventures'

async function main() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not set')
    }
    await mongoose.connect(process.env.DATABASE_URL)
    const db = mongoose.connection.db
    const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name)

    if (!names.includes(OLD_NAME)) {
        console.log(`Nothing to do: collection "${OLD_NAME}" does not exist.` +
            (names.includes(NEW_NAME) ? ` "${NEW_NAME}" already exists.` : ''))
        return
    }
    if (names.includes(NEW_NAME)) {
        throw new Error(`Both "${OLD_NAME}" and "${NEW_NAME}" exist. Resolve manually; nothing was changed.`)
    }

    const count = await db.collection(OLD_NAME).countDocuments()
    await db.collection(OLD_NAME).rename(NEW_NAME)
    console.log(`Renamed "${OLD_NAME}" to "${NEW_NAME}" (${count} documents).`)
}

main()
    .catch(err => {
        console.error('Migration failed:', err.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
