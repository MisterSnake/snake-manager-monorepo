// Moderation: sets the state of one public template. `removed` stops it being served; only this script sets or
// undoes it.
//
//   node scripts/set-public-template-state.js <id> <removed|disabled|available> [--dry-run]
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const PublicTemplate = require('../models/publicTemplate')

async function main() {
    const args = process.argv.slice(2)
    const dryRun = args.includes('--dry-run')
    const [id, state] = args.filter(a => !a.startsWith('--'))
    if (!mongoose.isValidObjectId(id) || !PublicTemplate.STATES.includes(state)) {
        throw new Error('Usage: node scripts/set-public-template-state.js <id> <removed|disabled|available> [--dry-run]')
    }
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not set')
    }
    await mongoose.connect(process.env.DATABASE_URL)

    const template = await PublicTemplate.findById(id)
    if (template === null) {
        throw new Error(`No public template has the id "${id}"`)
    }
    const what = `"${template.template_name}" by ${template.creator_name}, version ${template.template_version}`
    if (dryRun) {
        console.log(`[dry run] ${what} would change from "${template.state}" to "${state}".`)
        return
    }
    const previous = template.state
    template.state = state
    await template.save()
    console.log(`${what} changed from "${previous}" to "${state}".`)
}

main()
    .catch(err => {
        console.error('Failed:', err.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
