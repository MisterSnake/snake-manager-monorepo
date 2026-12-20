// References to library templates, written where `{ template: ... }` is:
// `{ user_template: "<id>" }` or `{ user_template: { template_name: "<id>", ...parameters } }`, and the same with
// `public_template`.
const { httpError } = require('../errors')

const USER = 'user_template'
const PUBLIC = 'public_template'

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

module.exports = { USER, PUBLIC, isRecord, referenceId, collectReferences }
