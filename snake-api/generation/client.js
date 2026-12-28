// The only module that talks to the language model.
const Anthropic = require('@anthropic-ai/sdk')
const { buildRequest } = require('./prompt')

let client = null

// The generation could not be served, whatever the graphic: no credits, the service down, a wrong model or key, no time.
class ModelUnavailable extends Error {}

/**
 * Asks the model once. Returns `{ outcome, text, seconds, usage }`: `complete`, with the text of the answer; `refused`;
 * or `max_tokens`, `schema_enforcement_failed` or another reason why the answer is not complete, which is never read.
 * Throws `ModelUnavailable`.
 */
async function askModel(request, { model, effort, signal }) {
    const start = performance.now()
    let message
    try {
        client ??= new Anthropic()
        // a stream, because an answer can take minutes; the SDK repeats what can be repeated (rate limits, overload)
        message = await client.messages.stream(buildRequest({ model, effort, ...request }), { signal }).finalMessage()
    } catch (err) {
        if (signal?.aborted) throw new ModelUnavailable('time limit')
        // the message of an error of the API holds neither the key nor the prompt
        if (err instanceof Anthropic.APIError) throw new ModelUnavailable(`${err.status ?? 'no connection'} ${err.type ?? ''} ${err.message}`)
        if (err instanceof Anthropic.AnthropicError) throw new ModelUnavailable(err.message)
        throw err
    }
    const { input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens } = message.usage
    const measured = {
        seconds: Math.round((performance.now() - start) / 100) / 10,
        usage: { input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens }
    }
    if (message.stop_reason === 'refusal') return { ...measured, outcome: 'refused' }
    if (message.stop_reason !== 'end_turn') return { ...measured, outcome: message.stop_reason }
    return { ...measured, outcome: 'complete', text: message.content.findLast(block => block.type === 'text')?.text ?? '' }
}

// For the tests.
function useClient(other) {
    client = other
}

module.exports = { ModelUnavailable, askModel, useClient }
