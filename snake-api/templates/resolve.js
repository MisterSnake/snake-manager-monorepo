const { httpError } = require('../errors')
const { collectReferences } = require('./references')
const { innerTemplatesOf } = require('./inner')
const { refuseUserTemplateCycles } = require('./graph')

// The user templates a template uses, from its body and its inner templates.
const usedByTemplate = template =>
    collectReferences([template.template, ...innerTemplatesOf(template).map(inner => inner.template_value)])

// Loads every template reached from `rootIds`, following references inside bodies and inner templates, one query per
// level. Only the owner's templates are found. `overlay` (id -> { name, template, inner_templates }) stands for
// templates about to be saved. Throws a 422 naming a missing template, or the templates of a cycle.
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
            const used = usedByTemplate(template)
            references.set(id, used)
            used.forEach(reference => next.add(reference))
        }
        pending = [...next].filter(id => !references.has(id))
    }
    refuseUserTemplateCycles(rootIds, templates)
    return templates
}

module.exports = { resolveTemplates, usedByTemplate }
