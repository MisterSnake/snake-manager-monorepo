// The check of graphic templates (`graphic_snake_head`, `graphic_wall`...), when one is created and when it is
// published. Only the engine can compile a graphic, so what it would find then (limits, values out of place once the
// parameters are applied) is not looked for here.
//
// The structure is checked against the engine's schema in a partial mode: a use of an inner template or a parameter is
// accepted in any place, and no key is required, since the uses and their overrides complete the value.
const Ajv = require('ajv/dist/2020')
const { httpError } = require('../errors')
const { INNER, isRecord } = require('./references')
const { extractParameters } = require('./parameters')
// a copy of the one published with the engine's release, as the editor's (a test compares both)
const schema = require('./snake-engine.schema.json')

const GRAPHIC_TYPES = ['graphic_snake_head', 'graphic_snake_body', 'graphic_item', 'graphic_enemy', 'graphic_wall', 'graphic_effect']
// what an inner template of a graphic can be
const PART_KINDS = ['graphic_frame', 'graphic_value', 'graphic_color', 'graphic_position']
const MAX_BYTES = 64 * 1024
const MAX_PARAMETERS = 50
const COLOR_CHANNELS = ['red', 'green', 'blue', 'alpha']
// ways of using or defining templates other than inner ones
const OTHER_TEMPLATE_KEYS = ['template', 'base_template', 'user_template', 'public_template', 'define_templates']

const isGraphicType = type => GRAPHIC_TYPES.includes(type)

const refuse = message => httpError(422, message)

// ---------- structure ----------

const TEMPLATED = 'templated_value'

// A copy of a schema node in the partial mode.
function partial(node) {
    if (!isRecord(node)) return node
    const result = {}
    for (const [key, value] of Object.entries(node)) {
        if (key === 'required') continue
        if (key === 'properties') {
            result.properties = Object.fromEntries(Object.entries(value).map(([name, property]) => [name, orTemplated(property)]))
        } else if (key === 'items') {
            result.items = orTemplated(value)
        } else if (key === 'allOf') {
            result.allOf = value.map(partial)
        } else if (key === 'anyOf' || key === 'oneOf') {
            // alternatives that only say which key is required say nothing here; without them several can hold
            const parts = value.map(partial)
            if (parts.every(part => Object.keys(part).length > 0)) result.anyOf = parts
        } else {
            result[key] = value
        }
    }
    return result
}

const orTemplated = node => ({ anyOf: [{ $ref: `#/$defs/${TEMPLATED}` }, partial(node)] })

function compileStructures() {
    const ajv = new Ajv({ strict: true, strictTypes: false, strictRequired: false })
    // the graphic definitions, and those they refer to
    const defs = {
        [TEMPLATED]: { type: 'object', anyOf: [{ required: [INNER] }, { required: ['template_parameter'] }] }
    }
    const pending = [...GRAPHIC_TYPES, ...PART_KINDS]
    while (pending.length > 0) {
        const name = pending.pop()
        if (name in defs) continue
        defs[name] = partial(schema.$defs[name])
        pending.push(...[...JSON.stringify(schema.$defs[name]).matchAll(/"#\/\$defs\/(\w+)"/g)].map(match => match[1]))
    }
    ajv.addSchema({ $id: 'graphics', $defs: defs })
    return new Map([...GRAPHIC_TYPES, ...PART_KINDS].map(name =>
        [name, ajv.compile({ anyOf: [{ $ref: `graphics#/$defs/${TEMPLATED}` }, { $ref: `graphics#/$defs/${name}` }] })]))
}

let structures = null

// What does not fit the type, in words, or null.
function structureProblem(type, value) {
    structures ??= compileStructures()
    const validate = structures.get(type)
    if (validate(value)) return null
    // of the problems of every alternative, the deepest ones are in the alternative the value looks like; a missing key
    // only says that the value is not a template use
    const depth = error => error.instancePath.split('/').length
    const found = validate.errors.filter(error => error.keyword !== 'required' && error.keyword !== 'anyOf')
    if (found.length === 0) return 'the graphic is not valid'
    const { instancePath } = found.reduce((best, error) => depth(error) > depth(best) ? error : best)
    const place = instancePath === '' ? 'the graphic' : instancePath.slice(1)
    // an unknown key can be named when every alternative rejects the same one
    const keys = new Set(found.filter(error => error.instancePath === instancePath).map(error => error.params.additionalProperty))
    const [key] = keys
    return keys.size === 1 && key !== undefined
        ? `${place} has "${key}", which the game does not know there` : `${place} is not something the game accepts there`
}

// ---------- parameters ----------

const isNumber = value => typeof value === 'number' && Number.isFinite(value)

// the colour generated for each wall
const CELL_COLOR = /^\s*\{\{\s*cell_generated_color\s*\}\}\s*$/

let colorChecks = null

// Whether a value is a colour a parameter of the type can start with: a plain one, a colour variable or a formula of
// fixed operations, which does not depend on time or chance.
function isColor(value, type) {
    if (isPlainColor(value)) return true
    if (colorChecks === null) {
        const ajv = new Ajv({ strict: false })
        ajv.addSchema({ $id: 'colors', $defs: schema.$defs })
        const compile = name => ajv.compile({ $ref: `colors#/$defs/${name}` })
        colorChecks = { wall: compile('graphic_wall_fixed_color'), other: compile('graphic_fixed_color') }
    }
    return colorChecks[type === 'graphic_wall' ? 'wall' : 'other'](value)
}

const isPlainColor = value => isRecord(value)
    && Object.entries(value).every(([key, channel]) => COLOR_CHANNELS.includes(key) && isNumber(channel) && channel >= 0 && channel <= 255)
    && ['red', 'green', 'blue'].some(key => key in value)

// Every default the body gives a parameter (one that appears twice may have two).
function defaultsOf(body, name) {
    const defaults = []
    const walk = value => {
        if (Array.isArray(value)) return value.forEach(walk)
        if (!isRecord(value)) return
        if (value.template_parameter === name) defaults.push(value.default_value)
        else Object.values(value).forEach(walk)
    }
    walk(body)
    return defaults
}

// The parameter information to store: `[{ name, label, type, min?, max?, step? }]`. Refuses what does not match the
// parameters the body declares.
function readParameterInfo(info, body, graphicType) {
    if (!Array.isArray(info) || info.length > MAX_PARAMETERS) throw refuse(`parameter_info must be a list of up to ${MAX_PARAMETERS} parameters`)
    const declared = new Set(extractParameters(body).map(parameter => parameter.name))
    const names = new Set()
    return info.map(entry => {
        if (!isRecord(entry) || typeof entry.name !== 'string') throw refuse('Each parameter in parameter_info needs its name')
        const { name, label, type, ...range } = entry
        const wrong = reason => refuse(`The information about the parameter "${name}" is not valid: ${reason}`)
        if (!declared.has(name)) throw wrong('the graphic has no such parameter')
        if (names.has(name)) throw wrong('it is given twice')
        names.add(name)
        if (typeof label !== 'string' || label.trim() === '' || label.length > 100) throw wrong('it needs a label of up to 100 characters')
        if (type !== 'number' && type !== 'color') throw wrong('its type must be "number" or "color"')
        const unknown = Object.keys(range).find(key => type === 'color' || !['min', 'max', 'step'].includes(key))
        if (unknown !== undefined) throw wrong(`"${unknown}" does not apply to it`)
        if (!Object.values(range).every(isNumber)) throw wrong('min, max and step must be numbers')
        const { min = -Infinity, max = Infinity, step } = range
        if (min > max) throw wrong('min is greater than max')
        if (step !== undefined && step <= 0) throw wrong('step must be greater than 0')
        for (const value of defaultsOf(body, name)) {
            if (type === 'color' ? !isColor(value, graphicType) : !isNumber(value)) throw wrong(`its default value is not a ${type}`)
            if (type === 'number' && (value < min || value > max)) throw wrong('its default value is out of range')
        }
        return { name, label: label.trim(), type, ...range }
    })
}

// ---------- the whole check ----------

const usesCellColor = value => typeof value === 'string' ? CELL_COLOR.test(value)
    : value !== null && typeof value === 'object' && Object.values(value).some(usesCellColor)

function checkSelfContained(value, label) {
    if (Array.isArray(value)) return value.forEach(item => checkSelfContained(item, label))
    if (!isRecord(value)) return
    const other = OTHER_TEMPLATE_KEYS.find(key => key in value)
    if (other !== undefined) throw refuse(`${label} can use only its own inner templates: it has "${other}"`)
    Object.values(value).forEach(item => checkSelfContained(item, label))
}

/**
 * Throws a 422 unless the graphic `{ template_type, template, inner_templates, parameter_info }` can be stored: its size,
 * the templates it uses, its structure and its parameter information. Returns the parameter information to store.
 */
function checkGraphic({ template_type, template, inner_templates, parameter_info }) {
    if (Buffer.byteLength(JSON.stringify({ template, inner_templates })) > MAX_BYTES) {
        throw refuse(`A graphic can have at most ${MAX_BYTES / 1024} KB`)
    }
    checkSelfContained([template, inner_templates.map(inner => inner.template_value)], 'A graphic')
    // every type shares its definitions in the schema, so the structure does not tell this
    if (template_type !== 'graphic_wall' && usesCellColor([template, inner_templates])) {
        throw refuse('Only the graphic of a wall can use {{cell_generated_color}}')
    }
    const problem = structureProblem(template_type, template)
    if (problem !== null) throw refuse(`This is not a graphic the game can draw: ${problem}`)
    for (const inner of inner_templates) {
        const kind = inner._editor?.kind
        if (!PART_KINDS.includes(kind)) {
            throw refuse(`The inner template "${inner.template_name}" of a graphic must have one of these types: ${PART_KINDS.join(', ')}`)
        }
        const innerProblem = structureProblem(kind, inner.template_value)
        if (innerProblem !== null) throw refuse(`The inner template "${inner.template_name}" is not valid: ${innerProblem}`)
    }
    return readParameterInfo(parameter_info, template, template_type)
}

module.exports = { GRAPHIC_TYPES, PART_KINDS, MAX_BYTES, isGraphicType, checkGraphic }
