// Whether a user's adventures use a public template.
const Adventure = require('../models/adventure')
const { mapsOf } = require('./configuration')
const { resolveTemplates } = require('./resolve')
const { reachPublicTemplates } = require('./public')
const { loadUserTemplates, loadPublicTemplates } = require('./loader')
const { isRecord } = require('./references')

// Directly, or through the templates they use, by the dependency lists the server wrote in the adventures' sections.
async function usesPublicTemplate(userId, id) {
    const adventures = await Adventure.find({ userId }).select('configuration').lean()
    const used = { user: new Set(), public: new Set() }
    for (const { configuration } of adventures) {
        for (const section of [configuration?.general_configurations, ...mapsOf(configuration)].filter(isRecord)) {
            const list = section.template_dependency_list
            for (const entry of Array.isArray(list) ? list.filter(isRecord) : []) used[entry.kind]?.add(entry.id)
        }
    }
    if (used.public.has(id)) return true
    // a user template's own list has every public template it reaches
    const templates = await resolveTemplates([...used.user], userId, loadUserTemplates)
    for (const template of templates.values()) {
        for (const entry of template.template_dependency_list ?? []) used.public.add(entry.id)
    }
    return used.public.has(id) || (await reachPublicTemplates([...used.public], loadPublicTemplates)).templates.has(id)
}

module.exports = { usesPublicTemplate }
