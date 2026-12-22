// What the engine receives: the configuration with every library template and every inner template turned into a
// local one.
const { httpError } = require('../errors')
const { USER, PUBLIC, INNER, PREFIXES, RESERVED_PREFIXES, isRecord, referenceId, collectReferences } = require('./references')
const { resolveTemplates } = require('./resolve')
const { readConfiguration, mapsOf, sectionsOf, namedDefinitionsIn } = require('./configuration')
const { usablePublicTemplates } = require('./public')
const { loadPublicTemplates } = require('./loader')
const { innerTemplatesOf } = require('./inner')

const notAvailable = name => httpError(422, `The inner template "${name}" is not available there`)

// Replaces `user_template`, `public_template` and `inner_template` with `template`, keeping parameters, overrides and
// every other key. `innerNames` maps the names of the inner templates the value may use to their local names.
function rewrite(value, innerNames = new Map()) {
    if (Array.isArray(value)) return value.map(item => rewrite(item, innerNames))
    if (!isRecord(value)) return value
    const result = {}
    for (const [key, item] of Object.entries(value)) {
        if (Object.hasOwn(PREFIXES, key)) {
            const id = referenceId(item)
            let name = PREFIXES[key] + id
            if (key === INNER) {
                if (!innerNames.has(id)) throw notAvailable(id)
                name = innerNames.get(id)
            }
            result.template = isRecord(item) ? { ...rewrite(item, innerNames), template_name: name } : name
        } else {
            result[key] = rewrite(item, innerNames)
        }
    }
    return result
}

// Gives each inner template of the configuration a local name, `__it_<n>_<name>`, numbered in one walk.
class InnerNames {
    count = 0

    // The local names of a container's inner templates.
    of(container) {
        return new Map(innerTemplatesOf(container).map(inner => [inner.template_name, `${PREFIXES[INNER]}${++this.count}_${inner.template_name}`]))
    }
}

// The definitions of a container's inner templates, with their uses rewritten.
const innerDefinitions = (container, names) => innerTemplatesOf(container).map(inner => ({
    template_name: names.get(inner.template_name),
    template_value: rewrite(inner.template_value, names)
}))

// Turns, in place, the inner templates of each section's templates into definitions of that section, next to their
// container, so they share its visibility.
function flattenMapTemplates(configuration, innerNames) {
    for (const { section } of sectionsOf(configuration)) {
        const added = []
        for (const definition of namedDefinitionsIn(section)) {
            if (!('inner_templates' in definition)) continue
            const names = innerNames.of(definition)
            added.push(...innerDefinitions(definition, names))
            definition.template_value = rewriteInner(definition.template_value, names)
            delete definition.inner_templates
        }
        if (added.length > 0) {
            const existing = section.define_templates
            section.define_templates = [...(Array.isArray(existing) ? existing : [existing]), ...added]
        }
    }
}

// Rewrites only the `inner_template` uses, leaving library references for the general rewrite.
function rewriteInner(value, names) {
    if (Array.isArray(value)) return value.map(item => rewriteInner(item, names))
    if (!isRecord(value)) return value
    const result = {}
    for (const [key, item] of Object.entries(value)) {
        if (key === INNER) {
            const id = referenceId(item)
            if (!names.has(id)) throw notAvailable(id)
            result.template = isRecord(item) ? { ...rewriteInner(item, names), template_name: names.get(id) } : names.get(id)
        } else {
            result[key] = rewriteInner(item, names)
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

// The definitions of library templates, then those of their inner templates. Each template is defined once however
// many times it is used, and so are its inner templates; they are numbered in the order of the templates' ids.
function definitionsOf(kind, templates, innerNames) {
    const names = new Map([...templates.keys()].sort().map(id => [id, innerNames.of(templates.get(id))]))
    return [
        ...[...templates].map(([id, template]) =>
            ({ template_name: PREFIXES[kind] + id, template_value: rewrite(template.template, names.get(id)) })),
        ...[...templates].flatMap(([id, template]) => innerDefinitions(template, names.get(id)))
    ]
}

// Expands a configuration with the owner's templates and the public ones it reaches. The input is not modified.
async function expandConfiguration(configuration, ownerId, loader, publicLoader = loadPublicTemplates) {
    const source = readConfiguration(configuration)
    if (!isRecord(source)) return source
    const roots = collectReferences(source)
    const templates = await resolveTemplates(roots, ownerId, loader)
    const contents = [...templates.values()].flatMap(template =>
        [template.template, ...innerTemplatesOf(template).map(inner => inner.template_value)])
    const publicTemplates = await usablePublicTemplates(collectReferences([source, ...contents], PUBLIC), publicLoader)

    const innerNames = new InnerNames()
    const flattened = structuredClone(source)
    flattenMapTemplates(flattened, innerNames)
    // an inner template used outside its container fails here
    const expanded = rewrite(flattened)
    removeEditorKeys(expanded.general_configurations)
    mapsOf(expanded).forEach(removeEditorKeys)
    const definitions = [...definitionsOf(USER, templates, innerNames), ...definitionsOf(PUBLIC, publicTemplates, innerNames)]
    if (definitions.length > 0) define(expanded, definitions)
    return expanded
}

module.exports = { expandConfiguration, collectReferences, RESERVED_PREFIXES }
