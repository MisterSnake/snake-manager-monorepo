const { isRecord } = require('./references')

// The parameters a body asks for (`{ template_parameter, default_value?, optional_parameter? }`), each name once.
function extractParameters(body) {
    const found = new Map()
    const walk = value => {
        if (Array.isArray(value)) return value.forEach(walk)
        if (!isRecord(value)) return
        const name = value.template_parameter
        if (typeof name !== 'string') return Object.values(value).forEach(walk)
        const parameter = found.get(name) ?? { name, optional: false }
        if (!('default_value' in parameter) && 'default_value' in value) parameter.default_value = value.default_value
        parameter.optional ||= value.optional_parameter === true
        found.set(name, parameter)
    }
    walk(body)
    return [...found.values()]
}

module.exports = { extractParameters }
