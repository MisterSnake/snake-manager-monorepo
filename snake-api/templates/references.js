// References to templates, written where `{ template: ... }` is:
// `{ user_template: "<id>" }` or `{ user_template: { template_name: "<id>", ...parameters } }`, and the same with
// `public_template` and `inner_template` (whose name is that of an inner template of the container that holds the use).
const { httpError } = require('../errors')

const USER = 'user_template'
const PUBLIC = 'public_template'
const INNER = 'inner_template'
// a use of a local (map) template, which the engine resolves
const LOCAL = 'template'

// The local names the API gives the templates it hands to the engine: reserved.
const PREFIXES = { [USER]: '__ut_', [PUBLIC]: '__pt_', [INNER]: '__it_' }
const RESERVED_PREFIXES = Object.values(PREFIXES)
const isReservedName = name => RESERVED_PREFIXES.some(prefix => name.startsWith(prefix))

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function referenceId(reference) {
    if (typeof reference === 'string') return reference
    if (isRecord(reference) && typeof reference.template_name === 'string') return reference.template_name
    throw httpError(422, 'A template reference cannot be read')
}

// Calls `found(id)` for every reference of one kind at any depth.
function forEachReference(value, kind, found) {
    if (Array.isArray(value)) {
        value.forEach(item => forEachReference(item, kind, found))
    } else if (isRecord(value)) {
        if (kind in value) found(referenceId(value[kind]))
        Object.values(value).forEach(item => forEachReference(item, kind, found))
    }
}

// The ids the value refers to, each once, in the order found.
function collectReferences(value, kind = USER) {
    const ids = new Set()
    forEachReference(value, kind, id => ids.add(id))
    return [...ids]
}

// The names of a template use, also one the editor or the engine cannot read (then skipped): for local uses, which
// the engine leaves as written when they are not readable.
function collectNames(value, kind) {
    const names = new Set()
    const walk = item => {
        if (Array.isArray(item)) return item.forEach(walk)
        if (!isRecord(item)) return
        if (kind in item) {
            const reference = item[kind]
            const name = typeof reference === 'string' ? reference : isRecord(reference) ? reference.template_name : undefined
            if (typeof name === 'string') names.add(name)
        }
        Object.values(item).forEach(walk)
    }
    walk(value)
    return [...names]
}

module.exports = {
    USER, PUBLIC, INNER, LOCAL, PREFIXES, RESERVED_PREFIXES,
    isReservedName, isRecord, referenceId, collectReferences, collectNames
}
