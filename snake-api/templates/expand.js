// What the engine receives: the configuration with every user template turned into a local one.
const { isRecord, referenceId, collectReferences } = require('./references')
const { resolveTemplates } = require('./resolve')
const { readConfiguration, mapsOf } = require('./configuration')

const USER_PREFIX = '__ut_'
// `__pt_` is kept for public templates.
const RESERVED_PREFIXES = [USER_PREFIX, '__pt_']

// Replaces `user_template` with `template`, keeping parameters, overrides and every other key.
function rewrite(value) {
    if (Array.isArray(value)) return value.map(rewrite)
    if (!isRecord(value)) return value
    const result = {}
    for (const [key, item] of Object.entries(value)) {
        if (key === 'user_template') {
            const name = USER_PREFIX + referenceId(item)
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

// Expands a configuration with the owner's templates. The input is not modified.
async function expandConfiguration(configuration, ownerId, loader) {
    const source = readConfiguration(configuration)
    if (!isRecord(source)) return source
    const roots = collectReferences(source)
    const templates = await resolveTemplates(roots, ownerId, loader)
    const expanded = rewrite(source)
    removeEditorKeys(expanded.general_configurations)
    mapsOf(expanded).forEach(removeEditorKeys)
    if (templates.size > 0) {
        define(expanded, [...templates].map(([id, template]) =>
            ({ template_name: USER_PREFIX + id, template_value: rewrite(template.template) })))
    }
    return expanded
}

module.exports = { expandConfiguration, collectReferences, RESERVED_PREFIXES }
