// Reading a stored configuration and its sections: the global one (`general_configurations`) and each map.
const { httpError } = require('../errors')
const { isRecord } = require('./references')

// An old configuration may be stored as text, with comments and trailing commas, which the game accepts.
function parseJsonWithComments(text) {
    const withoutComments = text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string) => string ?? '')
    return JSON.parse(withoutComments.replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, string) => string ?? ''))
}

const mentionsTemplates = text => /user_template|public_template|__ut_|__pt_/.test(text)

// The configuration as an object. Text that names no library template is returned unchanged: there is nothing to do
// with it.
function readConfiguration(configuration) {
    if (typeof configuration !== 'string' || !mentionsTemplates(configuration)) return configuration
    try {
        return parseJsonWithComments(configuration)
    } catch {
        throw httpError(422, 'The configuration is not readable JSON')
    }
}

// The map entries, also of a list written through `t_random_order` or `t_complement`.
function mapsOf(configuration) {
    const maps = configuration?.custom_maps
    if (Array.isArray(maps)) return maps.filter(isRecord)
    if (!isRecord(maps)) return []
    const list = maps.t_random_order ?? maps.t_complement
    return Array.isArray(list) ? list.filter(isRecord) : [maps]
}

module.exports = { readConfiguration, mapsOf, parseJsonWithComments }
