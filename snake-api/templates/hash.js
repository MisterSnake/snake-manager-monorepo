const { createHash } = require('node:crypto')

// JSON with object keys sorted, so equal values give equal text whatever their key order.
function canonicalJson(value) {
    if (Array.isArray(value)) {
        return `[${value.map(item => canonicalJson(item ?? null)).join(',')}]`
    }
    if (value !== null && typeof value === 'object') {
        const entries = Object.keys(value).sort()
            .filter(key => value[key] !== undefined)
            .map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
        return `{${entries.join(',')}}`
    }
    return JSON.stringify(value)
}

function hashTemplate(body) {
    return createHash('sha256').update(canonicalJson(body)).digest('hex')
}

module.exports = { canonicalJson, hashTemplate }
