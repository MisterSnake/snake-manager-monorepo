// The graph of template uses, to refuse a chain of uses that comes back to a template already on it (the engine
// would never finish resolving it).
//
// Map templates and their inner templates are resolved by the engine, by name, in the context of the section being
// read: a map's device section sees its own templates, then the map's general ones, the global device ones and the
// global general ones; a template's body is read in the context where it is used. So a name is an edge to the
// definition each context sees, and the check runs once per context.
//
// User and public templates are leaves of that graph: a user template can only use user and public templates, and a
// public one only public templates, so a chain that leaves the map templates never comes back to them. Cycles
// between user templates (and their inner templates) are refused when one is saved, and a published version only
// refers to earlier publications, so public templates cannot form one.
const { httpError } = require('../errors')
const { USER, INNER, LOCAL, collectReferences, collectNames } = require('./references')
const { sectionsOf, mapsOf, namedDefinitionsIn } = require('./configuration')
const { innerTemplatesOf } = require('./inner')

const cycleError = names => httpError(422,
    `Templates refer to each other in a cycle: ${names.map(name => `"${name}"`).join(' → ')}`)

// Depth-first walk from `roots`: `edges(node)` lists the nodes it uses, `label(node)` names it. Throws a 422 naming
// the templates of the first cycle, in order.
function refuseCycles(roots, edges, label) {
    const done = new Set()
    const path = []
    const visit = node => {
        const at = path.indexOf(node)
        if (at !== -1) throw cycleError([...path.slice(at), node].map(label))
        if (done.has(node)) return
        path.push(node)
        edges(node).forEach(visit)
        path.pop()
        done.add(node)
    }
    roots.forEach(visit)
}

// The places whose definitions each context sees, most specific first.
function contextsOf(configuration, places) {
    const at = (map, device) => places.find(place => place.map === map && place.device === device)
    const lists = [[[null, 'general']], [[null, 'desktop'], [null, 'general']], [[null, 'mobile'], [null, 'general']]]
    mapsOf(configuration).forEach((_, map) => {
        for (const played of ['desktop', 'mobile']) {
            lists.push([[map, 'general'], [null, played], [null, 'general']])
            lists.push([[map, played], [map, 'general'], [null, played], [null, 'general']])
        }
    })
    return lists.map(list => list.map(([map, device]) => at(map, device)).filter(place => place !== undefined))
}

// Throws a 422 when the map templates of a configuration, with their inner templates, use each other in a cycle.
function refuseConfigurationCycles(configuration) {
    // node: { label, names: local names it uses, inner: inner nodes it uses }
    const nodes = new Map()
    const byPlace = new Map()
    const places = sectionsOf(configuration)
    for (const place of places) {
        const definitions = new Map()
        for (const definition of namedDefinitionsIn(place.section)) {
            // the engine keeps the last of two definitions with one name
            const key = `${place.map}|${place.device}|${definition.template_name}`
            const inner = innerTemplatesOf(definition).filter(item => typeof item?.template_name === 'string')
            const innerKey = name => `${key}|${name}`
            const innerNames = new Set(inner.map(item => item.template_name))
            const node = (label, value) => ({
                label,
                names: collectNames(value, LOCAL),
                inner: collectReferences(value, INNER).filter(name => innerNames.has(name)).map(innerKey)
            })
            nodes.set(key, { ...node(definition.template_name, definition.template_value), held: [...innerNames].map(innerKey) })
            inner.forEach(item => nodes.set(innerKey(item.template_name), node(item.template_name, item.template_value)))
            definitions.set(definition.template_name, key)
        }
        byPlace.set(place, definitions)
    }
    for (const context of contextsOf(configuration, places)) {
        const lookup = name => context.map(place => byPlace.get(place).get(name)).find(key => key !== undefined)
        // every definition the context sees, and its inner templates, even unused ones
        const visible = [...new Set(context.flatMap(place => [...byPlace.get(place).values()]))]
            .flatMap(key => [key, ...nodes.get(key).held])
        const edges = key => {
            const node = nodes.get(key)
            return [...node.names.map(lookup).filter(found => found !== undefined), ...node.inner]
        }
        refuseCycles(visible, edges, key => nodes.get(key).label)
    }
}

/**
 * Throws a 422 when user templates, with their inner templates, use each other in a cycle. `templates` maps each id
 * reached from `rootIds` to `{ name, template, inner_templates }`.
 */
function refuseUserTemplateCycles(rootIds, templates) {
    const userNode = id => `u|${id}`
    const innerNode = (id, name) => `i|${id}|${name}`
    const nodes = new Map()
    for (const [id, template] of templates) {
        const inner = innerTemplatesOf(template)
        const innerNames = new Set(inner.map(item => item.template_name))
        const edges = value => [
            ...collectReferences(value, USER).filter(used => templates.has(used)).map(userNode),
            ...collectReferences(value, INNER).filter(name => innerNames.has(name)).map(name => innerNode(id, name))
        ]
        nodes.set(userNode(id), { label: template.name, edges: edges(template.template) })
        inner.forEach(item => nodes.set(innerNode(id, item.template_name),
            { label: item.template_name, edges: edges(item.template_value) }))
    }
    // the roots and their inner templates, even unused ones
    const roots = rootIds.filter(id => templates.has(id))
        .flatMap(id => [userNode(id), ...innerTemplatesOf(templates.get(id)).map(item => innerNode(id, item.template_name))])
    refuseCycles(roots,
        node => nodes.get(node).edges, node => nodes.get(node).label)
}

// Throws a 422 when the inner templates of one template use each other in a cycle.
function refuseInnerCycles(name, body, innerTemplates) {
    refuseUserTemplateCycles(['self'], new Map([['self', { name, template: body, inner_templates: innerTemplates }]]))
}

module.exports = { refuseConfigurationCycles, refuseUserTemplateCycles, refuseInnerCycles, refuseCycles, cycleError }
