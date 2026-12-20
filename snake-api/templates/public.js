// Following references to public templates.
const { httpError } = require('../errors')
const { PUBLIC, collectReferences } = require('./references')

// Every public template reached from `rootIds`, one query per level. `missing` holds the ids that do not exist.
async function reachPublicTemplates(rootIds, loader) {
    const templates = new Map()
    const missing = []
    const seen = new Set(rootIds)
    let pending = [...seen]
    while (pending.length > 0) {
        const loaded = await loader(pending)
        const next = []
        for (const id of pending) {
            const template = loaded.get(id)
            if (template === undefined) {
                missing.push(id)
                continue
            }
            templates.set(id, template)
            for (const used of collectReferences(template.template, PUBLIC)) {
                if (!seen.has(used)) {
                    seen.add(used)
                    next.push(used)
                }
            }
        }
        pending = next
    }
    return { templates, missing }
}

const unknownTemplate = id => httpError(422, `The public template "${id}" does not exist`)

const removedTemplate = template => httpError(422,
    `The public template "${template.template_name}" by ${template.creator_name} (version ${template.template_version}) has been removed`)

// The templates reached, all of them usable: throws on a removed or unknown one.
async function usablePublicTemplates(rootIds, loader) {
    const { templates, missing } = await reachPublicTemplates(rootIds, loader)
    if (missing.length > 0) throw unknownTemplate(missing[0])
    const removed = [...templates.values()].find(template => template.state === 'removed')
    if (removed !== undefined) throw removedTemplate(removed)
    return templates
}

const dependencyEntry = (id, template) => ({
    kind: 'public',
    id,
    name: template.template_name,
    creator_name: template.creator_name,
    version: template.template_version
})

module.exports = { reachPublicTemplates, usablePublicTemplates, unknownTemplate, removedTemplate, dependencyEntry }
