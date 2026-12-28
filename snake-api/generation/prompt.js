// The request to the model. Everything that does not change between requests goes first, in `system`, so that it is
// cached; what the author wrote travels as data in the user's message.
const fs = require('node:fs')
const path = require('node:path')
const { OUTPUT_SCHEMA, toModel, withoutPrefix } = require('./output')

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8')

const SYSTEM = [
    { type: 'text', text: read('instructions.md') },
    // the engine's guide, copied from each release together with the schema (a test compares their versions)
    { type: 'text', text: read('snake-engine.graphics.md'), cache_control: { type: 'ephemeral' } }
]

const MAX_TOKENS = 64000

// JSON in which no text can close the tag that holds it.
const asData = value => JSON.stringify(value).replaceAll('<', '\\u003c')
const tag = (name, value) => `<${name}>${asData(value)}</${name}>`

/**
 * The user's message. `previous` is a list of graphic templates, with the `change` the author wants in them; `answer`
 * is the text of an answer to this request that could not be used, if there is one, with the `problems` found.
 */
function userMessage({ types, animated, description, previous, change, answer, problems }) {
    const parts = [tag('request', {
        types: types.map(withoutPrefix),
        animation: animated ? 'animated' : 'static',
        description
    })]
    if (previous !== undefined) parts.push(tag('previous', previous.map(toModel)), tag('change', change))
    if (answer) parts.push(tag('answer', answer))
    if (problems !== undefined) parts.push(tag('problems', problems))
    return parts.join('\n')
}

// The parameters of the Messages API for one generation.
function buildRequest({ model, effort, ...request }) {
    return {
        model,
        max_tokens: MAX_TOKENS,
        system: SYSTEM,
        output_config: { effort, format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
        messages: [{ role: 'user', content: userMessage(request) }]
    }
}

module.exports = { buildRequest, userMessage }
