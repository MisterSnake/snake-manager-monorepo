// Reading a stored configuration and its sections: the global one (`general_configurations`) and each map.
const { httpError } = require('../errors')
const { isRecord } = require('./references')

// An old configuration may be stored as text, with comments and trailing commas, which the game accepts.
function parseJsonWithComments(text) {
    const withoutComments = text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, string) => string ?? '')
    return JSON.parse(withoutComments.replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, string) => string ?? ''))
}

const mentionsTemplates = text => /user_template|public_template|inner_template|__ut_|__pt_|__it_/.test(text)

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

const DEVICES = ['general', 'desktop', 'mobile']

// Every section that may define templates, in order: the global ones, then each map's; `map` is the map's index, or
// null for the global level.
function sectionsOf(configuration) {
    const levels = [[null, configuration?.general_configurations], ...mapsOf(configuration).map((map, index) => [index, map])]
    return levels.flatMap(([map, level]) => isRecord(level)
        ? DEVICES.filter(device => isRecord(level[device])).map(device => ({ map, device, section: level[device] }))
        : [])
}

// A section's `define_templates` as a list (it may be written as one entry).
function definitionsIn(section) {
    const value = section?.define_templates
    return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]
}

// The definitions the API reads: entries with a name.
const namedDefinitionsIn = section => definitionsIn(section).filter(entry => isRecord(entry) && typeof entry.template_name === 'string')

const sectionLabel = ({ map, device }, configuration) => {
    if (map === null) return `the general configuration (${device})`
    const name = mapsOf(configuration)[map]?.name
    return `${typeof name === 'string' && name !== '' ? `the map "${name}"` : `map ${map + 1}`} (${device})`
}

module.exports = {
    readConfiguration, mapsOf, parseJsonWithComments, sectionsOf, definitionsIn, namedDefinitionsIn, sectionLabel, DEVICES
}
