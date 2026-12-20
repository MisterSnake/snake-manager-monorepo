// Reading query parameters.
const { httpError } = require('../errors')

// An optional positive integer; a 400 if invalid.
function parseIntParam(value, name, fallback, max) {
    if (value === undefined) return fallback
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        throw httpError(400, `${name} must be a positive integer`)
    }
    const n = Number(value)
    if (n < 1 || n > max) {
        throw httpError(400, `${name} must be between 1 and ${max}`)
    }
    return n
}

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

module.exports = { parseIntParam, escapeRegex }
