// Inner templates: a template's own building blocks, `inner_templates: [{ template_name, _editor: { kind },
// template_value }]` next to its body. Only the template that holds them (their container) and the other inner
// templates of the same container may use them, with `{ inner_template: name }`.
const { httpError } = require('../errors')
const { USER, PUBLIC, INNER, LOCAL, isRecord, isReservedName, collectReferences, collectNames } = require('./references')
const { sectionsOf, namedDefinitionsIn, sectionLabel } = require('./configuration')

// What the inner templates of each kind of container may use, besides each other.
const ALLOWED = { map: [LOCAL, USER, PUBLIC], user: [USER, PUBLIC], public: [PUBLIC] }
const KIND_NAMES = { [LOCAL]: 'map templates', [USER]: 'user templates', [PUBLIC]: 'public templates' }

const innerTemplatesOf = container => Array.isArray(container?.inner_templates) ? container.inner_templates : []

// Throws a 422 unless `list` (undefined for none) is a list of inner templates: each with a name of its own that is
// not reserved, and none holding inner templates.
function checkInnerList(list, label) {
    if (list === undefined) return
    if (!Array.isArray(list)) throw httpError(422, `The inner templates of ${label} must be a list`)
    const names = new Set()
    for (const inner of list) {
        if (!isRecord(inner) || typeof inner.template_name !== 'string' || inner.template_name.trim() === '') {
            throw httpError(422, `An inner template of ${label} has no name`)
        }
        const name = inner.template_name
        if (isReservedName(name)) throw httpError(422, `"${name}" is a reserved template name`)
        if (names.has(name)) throw httpError(422, `${capitalize(label)} has two inner templates named "${name}"`)
        if ('inner_templates' in inner) {
            throw httpError(422, `The inner template "${name}" of ${label} cannot hold inner templates`)
        }
        names.add(name)
    }
}

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

const usesOf = (value, kind) => kind === LOCAL ? collectNames(value, LOCAL) : collectReferences(value, kind)

/**
 * Throws a 422 when a container breaks the rules of its inner templates: a use of an inner name it does not hold, an
 * inner template that uses its container directly (`isSelf(kind, name)`), or one that uses a kind of template its
 * container's kind does not allow. `kind` is `map`, `user` or `public`.
 */
function checkContainer({ kind, label, body, inner, isSelf }) {
    const names = new Set(inner.map(template => template.template_name))
    const parts = [[null, body], ...inner.map(template => [template.template_name, template.template_value])]
    for (const [name, value] of parts) {
        const unknown = collectReferences(value, INNER).find(used => !names.has(used))
        if (unknown !== undefined) throw notAvailable(unknown, label)
        if (name === null) continue
        for (const used of [LOCAL, USER, PUBLIC]) {
            const found = usesOf(value, used)
            if (found.length === 0) continue
            if (found.some(item => isSelf(used, item))) {
                throw httpError(422, `The inner template "${name}" cannot use its container, ${label}`)
            }
            if (!ALLOWED[kind].includes(used)) {
                throw httpError(422, `The inner template "${name}" of ${label} uses ${KIND_NAMES[used]}, which are not available there`)
            }
        }
    }
}

const notAvailable = (name, label) => httpError(422,
    `The inner template "${name}" is not available ${label === null ? 'there' : `in ${label}`}`)

// The template definitions of the configuration's sections: the containers of inner templates.
function containersOf(configuration) {
    return sectionsOf(configuration).flatMap(place => namedDefinitionsIn(place.section).map(definition => ({
        ...place, definition, label: `the template "${definition.template_name}" of ${sectionLabel(place, configuration)}`
    })))
}

// Throws a 422 when a configuration's inner templates break a rule, or one is used outside its container.
function checkConfigurationInnerTemplates(configuration) {
    const containers = containersOf(configuration)
    for (const { definition, label } of containers) {
        checkInnerList(definition.inner_templates, label)
        checkContainer({
            kind: 'map', label, body: definition.template_value, inner: innerTemplatesOf(definition),
            isSelf: (kind, name) => kind === LOCAL && name === definition.template_name
        })
    }
    const inside = new Set(containers.map(container => container.definition))
    const outside = []
    const walk = value => {
        if (Array.isArray(value)) return value.forEach(walk)
        if (!isRecord(value) || inside.has(value)) return
        if (INNER in value) outside.push(value[INNER])
        Object.values(value).forEach(walk)
    }
    walk(configuration)
    if (outside.length > 0) {
        const name = collectReferences({ [INNER]: outside[0] }, INNER)[0]
        throw notAvailable(name, null)
    }
}

// Throws a 422 when a user template's inner templates break a rule. `id` is its own id (null for a new one).
function checkUserTemplateInnerTemplates(template, id) {
    const label = `the user template "${template.name}"`
    checkInnerList(template.inner_templates, label)
    checkContainer({
        kind: 'user', label, body: template.template, inner: innerTemplatesOf(template),
        isSelf: (kind, name) => kind === USER && name === id
    })
}

module.exports = {
    innerTemplatesOf, checkInnerList, checkContainer, containersOf,
    checkConfigurationInnerTemplates, checkUserTemplateInnerTemplates
}
