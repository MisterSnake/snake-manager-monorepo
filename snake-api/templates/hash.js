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

// A template's hash covers its body and its inner templates. Without inner templates it is the hash of the body alone,
// as it was before inner templates existed.
function hashTemplate(body, innerTemplates = []) {
    const value = innerTemplates.length === 0 ? body : { template: body, inner_templates: innerTemplates }
    return createHash('sha256').update(canonicalJson(value)).digest('hex')
}

module.exports = { canonicalJson, hashTemplate }
