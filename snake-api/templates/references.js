// References to user templates, `{ user_template: "<id>" }` or
// `{ user_template: { template_name: "<id>", ...parameters } }`, written where `{ template: ... }` is.
const { httpError } = require('../errors')

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function referenceId(reference) {
    if (typeof reference === 'string') return reference
    if (isRecord(reference) && typeof reference.template_name === 'string') return reference.template_name
    throw httpError(422, 'A user template reference cannot be read')
}

// Calls `found(id)` for every reference at any depth.
function forEachReference(value, found) {
    if (Array.isArray(value)) {
        value.forEach(item => forEachReference(item, found))
    } else if (isRecord(value)) {
        if ('user_template' in value) found(referenceId(value.user_template))
        Object.values(value).forEach(item => forEachReference(item, found))
    }
}

// The ids the value refers to, each once, in the order found.
function collectReferences(value) {
    const ids = new Set()
    forEachReference(value, id => ids.add(id))
    return [...ids]
}

module.exports = { isRecord, referenceId, collectReferences }
