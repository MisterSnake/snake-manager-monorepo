const test = require('node:test')
const assert = require('node:assert')
const Anthropic = require('@anthropic-ai/sdk')
const { ModelUnavailable, askModel, useClient } = require('../generation/client')

const usage = { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 9000, output_tokens: 500, service_tier: 'standard' }
const request = { types: ['graphic_item'], animated: true, description: 'a coin' }
const ask = (options = {}) => askModel(request, { model: 'the-model', effort: 'low', ...options })

// A client whose stream ends with this message, or fails with this error.
function answer(message) {
    const calls = []
    useClient({
        messages: {
            stream: (params, options) => {
                calls.push({ params, options })
                return { finalMessage: async () => { if (message instanceof Error) throw message; return { usage, ...message } } }
            }
        }
    })
    return calls
}
const apiError = (status, type) => Anthropic.APIError.generate(status, { type: 'error', error: { type, message: 'no' } }, 'no', new Headers())
const text = value => ({ type: 'text', text: value })

test('a complete answer, asked for with streaming, caching and a schema', async () => {
    const calls = answer({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, text('{}')] })
    const { seconds, ...result } = await ask()
    assert.strictEqual(typeof seconds, 'number')
    assert.deepStrictEqual(result, {
        outcome: 'complete', text: '{}',
        usage: { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 9000, output_tokens: 500 }
    })
    const { params } = calls[0]
    assert.strictEqual(params.model, 'the-model')
    assert.strictEqual(params.max_tokens, 64000)
    assert.strictEqual(params.output_config.effort, 'low')
    assert.strictEqual(params.output_config.format.type, 'json_schema')
    assert.deepStrictEqual(params.system.at(-1).cache_control, { type: 'ephemeral' })
})

test('an answer that is not complete is never read', async () => {
    for (const [stop_reason, outcome] of [['refusal', 'refused'], ['max_tokens', 'max_tokens'], ['schema_enforcement_failed', 'schema_enforcement_failed']]) {
        answer({ stop_reason, content: [text('{"outcome":')] })
        const result = await ask()
        assert.strictEqual(result.outcome, outcome)
        assert.ok(!('text' in result))
    }
})

test('what is not the fault of the graphic is unavailable', async () => {
    const errors = [
        apiError(400, 'invalid_request_error'), apiError(402, 'billing_error'), apiError(404, 'not_found_error'),
        apiError(429, 'rate_limit_error'), apiError(529, 'overloaded_error'), new Anthropic.APIConnectionError({ message: 'down' }),
        new Anthropic.AnthropicError('the stream was cut')
    ]
    for (const error of errors) {
        answer(error)
        await assert.rejects(ask(), ModelUnavailable)
    }
})

test('the time limit ends a request', async () => {
    useClient({
        messages: {
            stream: (params, { signal }) => ({
                finalMessage: () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Anthropic.APIUserAbortError())))
            })
        }
    })
    // the timer of AbortSignal.timeout does not keep the process alive
    const alive = setTimeout(() => {}, 1000)
    await assert.rejects(ask({ signal: AbortSignal.timeout(20) }), /time limit/)
    clearTimeout(alive)
})
