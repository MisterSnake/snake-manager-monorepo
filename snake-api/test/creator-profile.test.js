const test = require('node:test')
const assert = require('node:assert')
const { startApi, as } = require('./helpers')

test('creator profiles', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)
    const ana = as('ana')

    await t.test('a name is chosen once, trimmed', async () => {
        assert.deepStrictEqual((await ana.get('/creator-profile/me')).body, { creator_name: null })
        const created = await ana.post('/creator-profile').send({ creator_name: '  SnakeMaster ' })
        assert.strictEqual(created.status, 201)
        assert.deepStrictEqual((await ana.get('/creator-profile/me')).body, { creator_name: 'SnakeMaster' })
    })

    await t.test('name taken, ignoring case and spaces', async () => {
        await ana.post('/creator-profile').send({ creator_name: 'SnakeMaster' })
        const taken = await as('ben').post('/creator-profile').send({ creator_name: ' snakemaster' })
        assert.strictEqual(taken.status, 409)
        assert.strictEqual(taken.body.code, 'creator_name_taken')
    })

    await t.test('no rename', async () => {
        await ana.post('/creator-profile').send({ creator_name: 'SnakeMaster' })
        const again = await ana.post('/creator-profile').send({ creator_name: 'Other' })
        assert.strictEqual(again.body.code, 'creator_name_fixed')
        assert.strictEqual((await ana.patch('/creator-profile/me').send({ creator_name: 'Other' })).status, 404)
        assert.strictEqual((await ana.get('/creator-profile/me')).body.creator_name, 'SnakeMaster')
    })

    await t.test('an empty name is refused', async () => {
        for (const creator_name of ['', '   ', undefined, 5]) {
            assert.strictEqual((await ana.post('/creator-profile').send({ creator_name })).status, 400)
        }
    })
})
