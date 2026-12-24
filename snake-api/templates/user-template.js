// A user template from what a client sent, and as a response shows it.
const UserTemplate = require('../models/userTemplate')
const { httpError } = require('../errors')
const { hashTemplate } = require('./hash')
const { isRecord } = require('./references')
const { checkUserTemplateInnerTemplates } = require('./inner')
const { isGraphicType, checkGraphic } = require('./graphics')

const { TEMPLATE_TYPES, nameKey } = UserTemplate

function toResponse(template) {
    const { userId, nameKey: key, __v, ...body } = template
    return body
}

function readName(value) {
    if (typeof value !== 'string' || value.trim() === '') throw httpError(400, 'name is required')
    if (value.trim().length > 100) throw httpError(400, 'name is too long')
    return value.trim()
}

function readDescription(value) {
    if (typeof value !== 'string') throw httpError(400, 'description must be a string')
    if (value.length > 2000) throw httpError(400, 'description is too long')
    return value
}

function checkBody(type, body) {
    const readable = type === 'fail_strategy_list' ? isRecord(body) || Array.isArray(body) : isRecord(body)
    if (!readable) throw httpError(400, 'template is not a body of its type')
}

const nameInUse = name => httpError(409, `The name "${name}" is already in use`)

const duplicateKey = err => err.code === 11000 || err.writeErrors?.some(e => e.code === 11000)

// The parameter information of a new template, which only graphics have; refuses a graphic the game could not use.
function readParameterInfo(input, inner_templates) {
    const parameter_info = input.parameter_info ?? []
    if (isGraphicType(input.template_type)) return checkGraphic({ ...input, inner_templates, parameter_info })
    if (!Array.isArray(parameter_info) || parameter_info.length > 0) throw httpError(400, 'parameter_info is only for graphics')
    return []
}

// A new document from what the client sent; only these fields are read.
function newTemplate(input, userId, _id) {
    const name = readName(input.name)
    if (!TEMPLATE_TYPES.includes(input.template_type)) {
        throw httpError(400, `template_type must be one of: ${TEMPLATE_TYPES.join(', ')}`)
    }
    checkBody(input.template_type, input.template)
    const inner = input.inner_templates ?? []
    checkUserTemplateInnerTemplates({ name, template: input.template, inner_templates: inner }, null)
    return new UserTemplate({
        parameter_info: readParameterInfo(input, inner),
        ...(_id !== undefined && { _id }),
        userId,
        name,
        nameKey: nameKey(name),
        description: input.description === undefined ? '' : readDescription(input.description),
        template_type: input.template_type,
        template: input.template,
        inner_templates: inner,
        template_hash: hashTemplate(input.template, inner)
    })
}

module.exports = { toResponse, readName, readDescription, checkBody, nameInUse, duplicateKey, newTemplate }
