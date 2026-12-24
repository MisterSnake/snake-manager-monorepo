const test = require('node:test')
const assert = require('node:assert')
const { createSettings } = require('../generation/settings')

const MINUTE = 60 * 1000
const INITIAL = { enabled: true, model: 'claude-opus-5-6', effort: 'medium', dailyLimit: 10 }

// A store whose values and failures the test changes, with a clock of its own.
function fake(values) {
    const store = { values, fails: false, reads: 0, time: 0 }
    store.get = createSettings({
        readStore: async () => {
            store.reads++
            if (store.fails) throw new Error('no answer')
            return store.values
        },
        now: () => store.time
    })
    return store
}

test('settings from the store', async t => {
    t.mock.method(console, 'error', () => {})
    const on = { 'graphics:enabled': 'true' }

    await t.test('another model applies within 5 minutes, without asking the store each time', async () => {
        const store = fake(on)
        assert.deepStrictEqual(await store.get(), INITIAL)
        store.values = { ...on, 'graphics:model': 'claude-sonnet-5-6', 'graphics:effort': 'high', 'graphics:daily-limit': '3' }
        store.time = 4 * MINUTE
        assert.strictEqual((await store.get()).model, 'claude-opus-5-6')
        assert.strictEqual(store.reads, 1)
        store.time = 5 * MINUTE
        assert.deepStrictEqual(await store.get(), { enabled: true, model: 'claude-sonnet-5-6', effort: 'high', dailyLimit: 3 })
    })

    await t.test('switching off', async () => {
        const store = fake(on)
        await store.get()
        store.values = { 'graphics:enabled': 'false' }
        store.time = 5 * MINUTE
        assert.strictEqual((await store.get()).enabled, false)
    })

    await t.test('a failure after starting keeps the last values', async () => {
        const store = fake({ ...on, 'graphics:daily-limit': '3' })
        await store.get()
        store.fails = true
        store.time = 60 * MINUTE
        assert.deepStrictEqual(await store.get(), { ...INITIAL, dailyLimit: 3 })
    })

    await t.test('a failure when starting leaves generation off until the store answers', async () => {
        const store = fake(on)
        store.fails = true
        assert.strictEqual((await store.get()).enabled, false)
        store.fails = false
        assert.strictEqual((await store.get()).enabled, false)
        assert.strictEqual(store.reads, 1)
        store.time = MINUTE
        assert.strictEqual((await store.get()).enabled, true)
    })

    await t.test('a value that is not valid keeps the previous one and is logged', async () => {
        const store = fake({ ...on, 'graphics:effort': 'low' })
        await store.get()
        console.error.mock.resetCalls()
        store.values = { 'graphics:enabled': 'maybe', 'graphics:effort': 'huge', 'graphics:daily-limit': '2.5', 'graphics:model': '' }
        store.time = 5 * MINUTE
        assert.deepStrictEqual(await store.get(), { ...INITIAL, effort: 'low' })
        assert.strictEqual(console.error.mock.callCount(), 4)
    })

    await t.test('requests at the same time share one read', async () => {
        const store = fake(on)
        await Promise.all([store.get(), store.get(), store.get()])
        assert.strictEqual(store.reads, 1)
    })
})

test('without a store the settings come from the environment', async () => {
    assert.deepStrictEqual(await createSettings({ env: {} })(), INITIAL)
    assert.deepStrictEqual(await createSettings({ env: { GRAPHICS_ENABLED: 'false', GRAPHICS_DAILY_LIMIT: '2' } })(),
        { ...INITIAL, enabled: false, dailyLimit: 2 })
})
