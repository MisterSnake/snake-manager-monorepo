const test = require('node:test')
const assert = require('node:assert')
const { hashTemplate } = require('../templates/hash')

test('equal bodies with another key order hash the same', () => {
    assert.strictEqual(
        hashTemplate({ x: 1, on_eat: { add_score: 2, grow: true } }),
        hashTemplate({ on_eat: { grow: true, add_score: 2 }, x: 1 }))
})

test('a changed value hashes differently', () => {
    assert.notStrictEqual(hashTemplate({ x: 1 }), hashTemplate({ x: 2 }))
    assert.notStrictEqual(hashTemplate([{ retry: 1 }, { retry: 2 }]), hashTemplate([{ retry: 2 }, { retry: 1 }]))
})
