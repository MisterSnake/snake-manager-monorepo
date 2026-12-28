// What the model answers: its schema, and the way from an answer to graphic templates as the library stores them.
const { GRAPHIC_TYPES, PART_KINDS, checkGraphic } = require('../templates/graphics')
const { checkUserTemplateInnerTemplates } = require('../templates/inner')
const { refuseInnerCycles } = require('../templates/graph')
const { extractParameters } = require('../templates/parameters')
const { isRecord } = require('../templates/references')

// the guide and the model name the types without this
const PREFIX = 'graphic_'
const withoutPrefix = type => type.slice(PREFIX.length)

const MAX_NAME = 100
const MAX_DESCRIPTION = 2000

const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const list = items => ({ type: 'array', items })
const string = { type: 'string' }
const optionalNumber = { type: ['number', 'null'] }

// Bodies travel as JSON text, because structured outputs do not take the recursive schema of a graphic.
const OUTPUT_SCHEMA = object({
    outcome: { type: 'string', enum: ['graphics', 'declined'] },
    message: string,
    graphics: list(object({
        type: { type: 'string', enum: GRAPHIC_TYPES.map(withoutPrefix) },
        name: string,
        description: string,
        body_json: string,
        inner_templates: list(object({
            name: string,
            type: { type: 'string', enum: PART_KINDS.map(withoutPrefix) },
            body_json: string
        })),
        parameters: list(object({
            name: string,
            label: string,
            type: { type: 'string', enum: ['number', 'color'] },
            min: optionalNumber,
            max: optionalNumber,
            step: optionalNumber
        }))
    }))
})

class OutputProblem extends Error {}

function parseBody(text, label) {
    try {
        return JSON.parse(text)
    } catch (err) {
        throw new OutputProblem(`${label} is not valid JSON: ${err.message}`)
    }
}

// A graphic of the answer as a template: `{ template_type, name, description, template, inner_templates,
// parameter_info }`. Throws when it is not one the library would take.
function toTemplate(graphic) {
    const template = parseBody(graphic.body_json, 'body_json')
    if (!isRecord(template)) throw new OutputProblem('body_json is not an object')
    const inner_templates = graphic.inner_templates.map(inner => ({
        template_name: inner.name,
        _editor: { kind: PREFIX + inner.type },
        template_value: parseBody(inner.body_json, `body_json of the inner template "${inner.name}"`)
    }))
    const name = graphic.name.trim()
    if (name === '') throw new OutputProblem('name is empty')
    const result = {
        template_type: PREFIX + graphic.type,
        name: name.slice(0, MAX_NAME).trim(),
        description: graphic.description.trim().slice(0, MAX_DESCRIPTION),
        template,
        inner_templates,
        // the keys that do not apply come as null
        parameter_info: graphic.parameters.map(parameter =>
            Object.fromEntries(Object.entries(parameter).filter(([, value]) => value !== null)))
    }
    checkUserTemplateInnerTemplates(result, null)
    refuseInnerCycles(name, template, inner_templates)
    result.parameter_info = checkGraphic(result)
    const described = new Set(result.parameter_info.map(parameter => parameter.name))
    const missing = extractParameters(template).find(parameter => !described.has(parameter.name))
    if (missing !== undefined) throw new OutputProblem(`parameters has no entry for "${missing.name}"`)
    const noDefault = extractParameters(template).find(parameter => !('default_value' in parameter))
    if (noDefault !== undefined) throw new OutputProblem(`the parameter "${noDefault.name}" has no default_value`)
    return result
}

/**
 * Reads a complete answer to a request for `types`: `{ outcome: 'declined', message }`, `{ outcome: 'graphics',
 * graphics }`, or `{ outcome: 'wrong', problems }` with one `{ graphic, code, path, detail }` for each graphic that
 * cannot be used.
 */
function readOutput(text, types) {
    const wrong = problems => ({ outcome: 'wrong', problems })
    const problem = (graphic, detail) => ({ graphic, code: 'structure', path: '', detail })
    let output
    try {
        output = parseBody(text, 'The answer')
    } catch (err) {
        return wrong([problem(null, err.message)])
    }
    if (output.outcome === 'declined') return { outcome: 'declined', message: output.message.trim() }
    const given = output.graphics.map(graphic => PREFIX + graphic.type)
    if (given.join() !== types.join()) {
        return wrong([problem(null, `The graphics must be exactly: ${types.map(withoutPrefix).join(', ')}`)])
    }
    const problems = []
    const graphics = []
    for (const graphic of output.graphics) {
        try {
            graphics.push(toTemplate(graphic))
        } catch (err) {
            // a 422 of the checks shared with the library
            if (!(err instanceof OutputProblem) && err.status !== 422) throw err
            problems.push(problem(graphic.type, err.message))
        }
    }
    return problems.length > 0 ? wrong(problems) : { outcome: 'graphics', graphics }
}

// A stored template as the model writes it, but with its bodies as JSON.
function toModel({ template_type, name, description, template, inner_templates, parameter_info }) {
    return {
        type: withoutPrefix(template_type),
        name,
        description,
        body: template,
        inner_templates: inner_templates.map(inner => ({
            name: inner.template_name, type: withoutPrefix(inner._editor.kind), body: inner.template_value
        })),
        parameters: parameter_info
    }
}

module.exports = { OUTPUT_SCHEMA, readOutput, toModel, withoutPrefix }
