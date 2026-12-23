// Adds one graphic template of each type (`sample-graphics.json`) to an account's library, since the editor cannot
// create graphics yet. A name the account already has is skipped.
//
//   node scripts/add-sample-graphic-templates.js <sub> [--dry-run]
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const UserTemplate = require('../models/userTemplate')
const { checkGraphic } = require('../templates/graphics')
const { hashTemplate } = require('../templates/hash')
const samples = require('./sample-graphics.json')

async function main() {
    const args = process.argv.slice(2)
    const dryRun = args.includes('--dry-run')
    const [userId] = args.filter(a => !a.startsWith('--'))
    if (!userId) {
        throw new Error('Usage: node scripts/add-sample-graphic-templates.js <sub> [--dry-run]')
    }
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not set')
    }
    await mongoose.connect(process.env.DATABASE_URL)

    for (const sample of samples) {
        const nameKey = UserTemplate.nameKey(sample.name)
        if (await UserTemplate.exists({ userId, nameKey }) !== null) {
            console.log(`"${sample.name}" already exists: skipped`)
            continue
        }
        const parameter_info = checkGraphic(sample)
        if (dryRun) {
            console.log(`[dry run] "${sample.name}" (${sample.template_type}) would be added`)
            continue
        }
        await UserTemplate.create({
            ...sample, userId, nameKey, parameter_info, template_hash: hashTemplate(sample.template, sample.inner_templates)
        })
        console.log(`"${sample.name}" (${sample.template_type}) added`)
    }
}

main()
    .catch(err => {
        console.error(err.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
