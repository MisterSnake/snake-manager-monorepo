const { httpError } = require('../errors')
const { collectReferences } = require('./references')

// Loads every template reached from `rootIds`, following references inside bodies, one query per level. Only the
// owner's templates are found. `overlay` (id -> { name, template }) stands for templates about to be saved.
// Throws a 422 naming a missing template, or the templates of a cycle.
async function resolveTemplates(rootIds, ownerId, loader, overlay = new Map()) {
    const templates = new Map(overlay)
    const references = new Map()
    let pending = rootIds
    while (pending.length > 0) {
        const unknown = pending.filter(id => !templates.has(id))
        if (unknown.length > 0) {
            for (const [id, template] of await loader(unknown, ownerId)) {
                templates.set(id, template)
            }
        }
        const next = new Set()
        for (const id of pending) {
            const template = templates.get(id)
            if (template === undefined) {
                throw httpError(422, `The user template "${id}" does not exist`)
            }
            const used = collectReferences(template.template)
            references.set(id, used)
            used.forEach(reference => next.add(reference))
        }
        pending = [...next].filter(id => !references.has(id))
    }
    checkCycles(rootIds, references, templates)
    return templates
}

function checkCycles(rootIds, references, templates) {
    const done = new Set()
    const path = []
    const visit = id => {
        if (path.includes(id)) {
            const cycle = [...path.slice(path.indexOf(id)), id].map(step => `"${templates.get(step).name}"`)
            throw httpError(422, `User templates refer to each other in a cycle: ${cycle.join(' → ')}`)
        }
        if (done.has(id)) return
        path.push(id)
        references.get(id).forEach(visit)
        path.pop()
        done.add(id)
    }
    rootIds.forEach(visit)
}

module.exports = { resolveTemplates }
