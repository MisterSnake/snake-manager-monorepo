// What a save of an adventure's configuration must satisfy, and the dependency lists the server writes into it.
const { httpError } = require('../errors')
const { isRecord, collectReferences } = require('./references')
const { readConfiguration, mapsOf } = require('./configuration')
const { RESERVED_PREFIXES } = require('./expand')

function checkReservedNames(value) {
    if (Array.isArray(value)) return value.forEach(checkReservedNames)
    if (!isRecord(value)) return
    const definitions = value.define_templates
    for (const definition of Array.isArray(definitions) ? definitions : [definitions]) {
        const name = definition?.template_name
        if (typeof name === 'string' && RESERVED_PREFIXES.some(prefix => name.startsWith(prefix))) {
            throw httpError(422, `"${name}" is a reserved template name`)
        }
    }
    Object.values(value).forEach(checkReservedNames)
}

const sectionId = section => typeof section?._editor?.id === 'string' ? section._editor.id : null

// The references the section with the same id had when the adventure was last saved.
function previousReferences(previous) {
    let configuration
    try {
        configuration = readConfiguration(previous)
    } catch {
        return { global: [], maps: new Map() }
    }
    const maps = new Map()
    for (const map of mapsOf(configuration)) {
        const id = sectionId(map)
        if (id !== null) maps.set(id, [...(maps.get(id) ?? []), ...collectReferences(map)])
    }
    return { global: collectReferences(configuration?.general_configurations ?? null), maps }
}

// Returns the configuration to store, or throws. `previous` is the stored one; nothing the client wrote about its
// references (dependency lists) is read.
async function prepareConfiguration(configuration, previous, ownerId, loader) {
    const source = readConfiguration(configuration)
    if (!isRecord(source)) return configuration
    checkReservedNames(source)

    const next = structuredClone(source)
    const before = previousReferences(previous)
    const sections = []
    if (isRecord(next.general_configurations)) {
        sections.push({ section: next.general_configurations, label: 'the general configuration', had: before.global })
    }
    mapsOf(next).forEach((map, index) => sections.push({
        section: map,
        label: typeof map.name === 'string' && map.name !== '' ? `the map "${map.name}"` : `map ${index + 1}`,
        had: before.maps.get(sectionId(map)) ?? []
    }))
    for (const section of sections) {
        delete section.section.template_dependency_list
        section.references = collectReferences(section.section)
    }

    // every reference, also one outside the sections, must be one of the owner's templates
    const all = collectReferences(next)
    const templates = all.length > 0 ? await loader(all, ownerId) : new Map()
    const missing = all.find(id => !templates.has(id))
    if (missing !== undefined) {
        throw httpError(422, `The user template "${missing}" does not exist`)
    }

    for (const { section, label, had, references } of sections) {
        const added = references.find(id => !templates.get(id).enabled && !had.includes(id))
        if (added !== undefined) {
            throw httpError(422, `The user template "${templates.get(added).name}" is disabled and cannot be added to ${label}`)
        }
        if (references.length > 0) {
            section.template_dependency_list = references.map(id => ({ kind: 'user', id, name: templates.get(id).name }))
        }
    }
    return next
}

module.exports = { prepareConfiguration }
