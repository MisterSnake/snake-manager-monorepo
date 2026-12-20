// What the engine receives: the configuration with every library template turned into a local one.
const { USER, PUBLIC, isRecord, referenceId, collectReferences } = require('./references')
const { resolveTemplates } = require('./resolve')
const { readConfiguration, mapsOf } = require('./configuration')
const { usablePublicTemplates } = require('./public')
const { loadPublicTemplates } = require('./loader')

const PREFIXES = { [USER]: '__ut_', [PUBLIC]: '__pt_' }
const RESERVED_PREFIXES = Object.values(PREFIXES)

// Replaces `user_template` and `public_template` with `template`, keeping parameters, overrides and every other key.
function rewrite(value) {
    if (Array.isArray(value)) return value.map(rewrite)
    if (!isRecord(value)) return value
    const result = {}
    for (const [key, item] of Object.entries(value)) {
        if (Object.hasOwn(PREFIXES, key)) {
            const name = PREFIXES[key] + referenceId(item)
            result.template = isRecord(item) ? { ...rewrite(item), template_name: name } : name
        } else {
            result[key] = rewrite(item)
        }
    }
    return result
}

// Removes what only the editor and the API read from a section.
function removeEditorKeys(section) {
    if (isRecord(section)) {
        delete section._editor
        delete section.template_dependency_list
    }
}

// Adds the definitions to the global general section, which every map and device sees.
function define(configuration, definitions) {
    const global = isRecord(configuration.general_configurations) ? configuration.general_configurations : {}
    const general = isRecord(global.general) ? global.general : {}
    const existing = general.define_templates ?? []
    general.define_templates = [...(Array.isArray(existing) ? existing : [existing]), ...definitions]
    global.general = general
    configuration.general_configurations = global
}

const definitionsOf = (kind, templates) => [...templates].map(([id, template]) =>
    ({ template_name: PREFIXES[kind] + id, template_value: rewrite(template.template) }))

// Expands a configuration with the owner's templates and the public ones it reaches. The input is not modified.
async function expandConfiguration(configuration, ownerId, loader, publicLoader = loadPublicTemplates) {
    const source = readConfiguration(configuration)
    if (!isRecord(source)) return source
    const roots = collectReferences(source)
    const templates = await resolveTemplates(roots, ownerId, loader)
    const bodies = [...templates.values()].map(template => template.template)
    const publicTemplates = await usablePublicTemplates(collectReferences([source, ...bodies], PUBLIC), publicLoader)
    const expanded = rewrite(source)
    removeEditorKeys(expanded.general_configurations)
    mapsOf(expanded).forEach(removeEditorKeys)
    const definitions = [...definitionsOf(USER, templates), ...definitionsOf(PUBLIC, publicTemplates)]
    if (definitions.length > 0) define(expanded, definitions)
    return expanded
}

module.exports = { expandConfiguration, collectReferences, RESERVED_PREFIXES }
