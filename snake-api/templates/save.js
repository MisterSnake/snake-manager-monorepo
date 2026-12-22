// What a save of an adventure's configuration must satisfy, and the dependency lists the server writes into it.
const { httpError } = require('../errors')
const { USER, PUBLIC, isRecord, isReservedName, collectReferences } = require('./references')
const { readConfiguration, mapsOf } = require('./configuration')
const { unknownTemplate, removedTemplate, dependencyEntry } = require('./public')
const { loadPublicTemplates } = require('./loader')
const { checkConfigurationInnerTemplates } = require('./inner')
const { refuseConfigurationCycles } = require('./graph')

// Local and inner template names, at any depth.
function checkReservedNames(value) {
    if (Array.isArray(value)) return value.forEach(checkReservedNames)
    if (!isRecord(value)) return
    for (const list of [value.define_templates, value.inner_templates]) {
        for (const definition of Array.isArray(list) ? list : [list]) {
            const name = definition?.template_name
            if (typeof name === 'string' && isReservedName(name)) {
                throw httpError(422, `"${name}" is a reserved template name`)
            }
        }
    }
    Object.values(value).forEach(checkReservedNames)
}

const sectionId = section => typeof section?._editor?.id === 'string' ? section._editor.id : null

const referencesOf = value => ({ user: collectReferences(value, USER), public: collectReferences(value, PUBLIC) })

const noReferences = () => ({ user: [], public: [] })

// The references the section with the same id had when the adventure was last saved, and all of them.
function previousReferences(previous) {
    let configuration
    try {
        configuration = readConfiguration(previous)
    } catch {
        return { all: noReferences(), global: noReferences(), maps: new Map() }
    }
    const maps = new Map()
    for (const map of mapsOf(configuration)) {
        const id = sectionId(map)
        if (id === null) continue
        const found = referencesOf(map)
        const known = maps.get(id) ?? noReferences()
        maps.set(id, { user: [...known.user, ...found.user], public: [...known.public, ...found.public] })
    }
    return { all: referencesOf(configuration), global: referencesOf(configuration?.general_configurations ?? null), maps }
}

// Returns the configuration to store, or throws. `previous` is the stored one; nothing the client wrote about its
// references (dependency lists) is read.
async function prepareConfiguration(configuration, previous, ownerId, loader, publicLoader = loadPublicTemplates) {
    const source = readConfiguration(configuration)
    if (!isRecord(source)) return configuration
    checkReservedNames(source)
    checkConfigurationInnerTemplates(source)
    refuseConfigurationCycles(source)

    const next = structuredClone(source)
    const before = previousReferences(previous)
    const sections = []
    if (isRecord(next.general_configurations)) {
        sections.push({ section: next.general_configurations, label: 'the general configuration', had: before.global })
    }
    mapsOf(next).forEach((map, index) => sections.push({
        section: map,
        label: typeof map.name === 'string' && map.name !== '' ? `the map "${map.name}"` : `map ${index + 1}`,
        had: before.maps.get(sectionId(map)) ?? noReferences()
    }))
    for (const section of sections) {
        delete section.section.template_dependency_list
        section.references = referencesOf(section.section)
    }

    // every reference, also one outside the sections, must be one of the owner's templates
    const all = referencesOf(next)
    const templates = all.user.length > 0 ? await loader(all.user, ownerId) : new Map()
    const missing = all.user.find(id => !templates.has(id))
    if (missing !== undefined) {
        throw httpError(422, `The user template "${missing}" does not exist`)
    }
    // a public one may have been removed since: only adding such a reference is refused
    const publicTemplates = all.public.length > 0 ? await publicLoader(all.public) : new Map()
    for (const id of all.public.filter(id => !before.all.public.includes(id))) {
        const template = publicTemplates.get(id)
        if (template === undefined) throw unknownTemplate(id)
        if (template.state === 'removed') throw removedTemplate(template)
    }

    for (const { section, label, had, references } of sections) {
        const added = references.user.find(id => !templates.get(id).enabled && !had.user.includes(id))
        if (added !== undefined) {
            throw httpError(422, `The user template "${templates.get(added).name}" is disabled and cannot be added to ${label}`)
        }
        for (const id of references.public.filter(id => !had.public.includes(id))) {
            const template = publicTemplates.get(id)
            if (template?.state === 'removed') throw removedTemplate(template)
            if (template?.state === 'disabled') {
                throw httpError(422, `The public template "${template.template_name}" is disabled and cannot be added to ${label}`)
            }
        }
        const dependencies = [
            ...references.user.map(id => ({ kind: 'user', id, name: templates.get(id).name })),
            ...references.public.filter(id => publicTemplates.has(id)).map(id => dependencyEntry(id, publicTemplates.get(id)))
        ]
        if (dependencies.length > 0) section.template_dependency_list = dependencies
    }
    return next
}

module.exports = { prepareConfiguration }
