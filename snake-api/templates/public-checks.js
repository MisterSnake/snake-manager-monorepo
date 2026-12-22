// What a user template or a publication may refer to.
const { httpError } = require('../errors')
const { reachPublicTemplates, unknownTemplate, removedTemplate, dependencyEntry } = require('./public')
const PublicTemplate = require('../models/publicTemplate')

// The other available versions of the same template, newest first.
function alternativesOf(template) {
    return PublicTemplate.find({
        user_template_id: template.user_template_id,
        state: 'available',
        _id: { $ne: template._id }
    }).select('-template -inner_templates.template_value').sort({ template_version: -1 }).lean()
}

const alternative = template => ({ id: String(template._id), name: template.template_name, version: template.template_version })

// Returns the dependency list of a body with the direct references `references`. References in `had` were accepted
// before and stay. A new one must not be disabled, and neither it nor what it depends on removed or unknown.
async function checkPublicReferences(references, had, loader) {
    const added = references.filter(id => !had.includes(id))
    const reached = await reachPublicTemplates(added, loader)
    if (reached.missing.length > 0) throw unknownTemplate(reached.missing[0])
    const removed = [...reached.templates.values()].find(template => template.state === 'removed')
    if (removed !== undefined) throw removedTemplate(removed)
    for (const id of added) {
        const template = reached.templates.get(id)
        if (template.state === 'disabled') {
            throw httpError(409, `The public template "${template.template_name}" is disabled`, {
                code: 'dependency_disabled',
                id,
                alternatives: (await alternativesOf(template)).map(alternative)
            })
        }
    }
    const { templates } = await reachPublicTemplates(references, loader)
    return [...templates].map(([id, template]) => dependencyEntry(id, template))
}

module.exports = { checkPublicReferences, alternativesOf }
