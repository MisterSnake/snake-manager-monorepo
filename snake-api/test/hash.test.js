const test = require('node:test')
const assert = require('node:assert')
const { createHash } = require('node:crypto')
const { hashTemplate, canonicalJson } = require('../templates/hash')

test('equal bodies with another key order hash the same', () => {
    assert.strictEqual(
        hashTemplate({ x: 1, on_eat: { add_score: 2, grow: true } }),
        hashTemplate({ on_eat: { grow: true, add_score: 2 }, x: 1 }))
})

test('a changed value hashes differently', () => {
    assert.notStrictEqual(hashTemplate({ x: 1 }), hashTemplate({ x: 2 }))
    assert.notStrictEqual(hashTemplate([{ retry: 1 }, { retry: 2 }]), hashTemplate([{ retry: 2 }, { retry: 1 }]))
})

test('a template saved before inner templates existed keeps its hash', () => {
    const body = { x: 1, fail: [{ retry: 2 }] }
    const before = createHash('sha256').update(canonicalJson(body)).digest('hex')
    assert.strictEqual(hashTemplate(body), before)
    assert.strictEqual(hashTemplate(body, []), before)
})

test('an edited inner template changes the hash', () => {
    const inner = value => [{ template_name: 'bonus', _editor: { kind: 'action_list' }, template_value: value }]
    const body = { on_eat: { inner_template: 'bonus' } }
    assert.notStrictEqual(hashTemplate(body, inner([])), hashTemplate(body))
    assert.notStrictEqual(hashTemplate(body, inner([{ add_score: 1 }])), hashTemplate(body, inner([{ add_score: 2 }])))
})
