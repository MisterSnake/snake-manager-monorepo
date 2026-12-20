const test = require('node:test')
const assert = require('node:assert')
const { startApi, as, createTemplate } = require('./helpers')

test('user templates', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)
    const ana = as('ana')

    await t.test('a new template is enabled, unpublished and hashed', async () => {
        const template = await createTemplate('ana', 'Golden fruit', 'fruit_item', { x: 1 })
        assert.strictEqual(template.enabled, true)
        assert.strictEqual(template.public_name, '')
        assert.strictEqual(template.last_published_version, 0)
        assert.strictEqual(template.creation_date, template.modification_date)
        assert.match(template.template_hash, /^[0-9a-f]{64}$/)
        assert.deepStrictEqual(template.template_dependency_list, [])
        assert.strictEqual(template.userId, undefined)
    })

    await t.test("another user's template does not exist", async () => {
        const { _id } = await createTemplate('ana', 'Golden fruit', 'fruit_item', {})
        assert.strictEqual((await as('ben').get(`/user-templates/${_id}`)).status, 404)
        assert.strictEqual((await as('ben').patch(`/user-templates/${_id}`).send({ name: 'Mine' })).status, 404)
        assert.deepStrictEqual((await as('ben').get(`/user-templates?ids=${_id}`)).body, [])
        assert.strictEqual((await ana.get('/user-templates/nonsense')).status, 404)
    })

    await t.test('names are unique per user, ignoring case', async () => {
        await createTemplate('ana', 'Golden fruit', 'fruit_item', {})
        const repeated = await ana.post('/user-templates')
            .send({ name: 'golden FRUIT', template_type: 'fruit_item', template: {} })
        assert.strictEqual(repeated.status, 409)
        assert.match(repeated.body.message, /in use/)
        await createTemplate('ben', 'Golden fruit', 'fruit_item', {})
        const other = await createTemplate('ana', 'Silver fruit', 'fruit_item', {})
        assert.strictEqual((await ana.patch(`/user-templates/${other._id}`).send({ name: 'GOLDEN fruit' })).status, 409)
    })

    await t.test('the hash follows body changes, the date any change', async () => {
        const created = await createTemplate('ana', 'Golden fruit', 'fruit_item', { x: 1, y: 2 })
        const url = `/user-templates/${created._id}`
        await new Promise(resolve => setTimeout(resolve, 5))
        const described = (await ana.patch(url).send({ description: 'shiny', template: { y: 2, x: 1 } })).body
        assert.strictEqual(described.template_hash, created.template_hash)
        assert.notStrictEqual(described.modification_date, created.modification_date)
        await new Promise(resolve => setTimeout(resolve, 5))
        const edited = (await ana.patch(url).send({ template: { x: 3 } })).body
        assert.notStrictEqual(edited.template_hash, created.template_hash)
        assert.notStrictEqual(edited.modification_date, described.modification_date)
        assert.deepStrictEqual((await ana.get(url)).body.template, { x: 3 })
    })

    await t.test('the list filters and omits bodies; the type is fixed; nothing is deleted', async () => {
        const fruit = await createTemplate('ana', 'Fruit', 'fruit_item', {})
        const list = await createTemplate('ana', 'Safe', 'fail_strategy_list', [{ retry: 2 }])
        await ana.patch(`/user-templates/${list._id}`).send({ enabled: false })
        const all = (await ana.get('/user-templates')).body
        assert.deepStrictEqual(all.map(x => [x.name, x.enabled, 'template' in x]), [['Fruit', true, false], ['Safe', false, false]])
        assert.deepStrictEqual((await ana.get('/user-templates?type=fruit_item')).body.map(x => x.name), ['Fruit'])
        assert.deepStrictEqual((await ana.get('/user-templates?enabled=false')).body.map(x => x.name), ['Safe'])
        assert.deepStrictEqual((await ana.get(`/user-templates?ids=${list._id}`)).body[0].template, [{ retry: 2 }])
        const retyped = await ana.patch(`/user-templates/${fruit._id}`).send({ template_type: 'fail_strategy_list' })
        assert.strictEqual(retyped.status, 400)
        assert.strictEqual((await ana.delete(`/user-templates/${fruit._id}`)).status, 404)
    })

    await t.test('a cycle is refused and named', async () => {
        const second = await createTemplate('ana', 'u2', 'fruit_item', {})
        const first = await createTemplate('ana', 'u1', 'fruit_item', { fail: { user_template: second._id } })
        const closed = await ana.patch(`/user-templates/${second._id}`)
            .send({ template: { fail: { user_template: first._id } } })
        assert.strictEqual(closed.status, 422)
        assert.match(closed.body.message, /cycle.*u2.*u1.*u2/)
        const itself = await ana.patch(`/user-templates/${second._id}`)
            .send({ template: { fail: { user_template: second._id } } })
        assert.strictEqual(itself.status, 422)
    })

    await t.test('a batch creates every template and links them by key', async () => {
        const response = await ana.post('/user-templates/batch').send({ templates: [
            { key: 'gold', name: 'Gold', template_type: 'fruit_item', template: { fail: { user_template: { template_name: 'safe', n: 1 } } } },
            { key: 'safe', name: 'Safe', template_type: 'fail_strategy_list', template: [{ retry: 1 }] }
        ] })
        assert.strictEqual(response.status, 201)
        const { ids } = response.body
        const gold = (await ana.get(`/user-templates/${ids.gold}`)).body
        assert.deepStrictEqual(gold.template.fail, { user_template: { template_name: ids.safe, n: 1 } })
    })

    await t.test('a clash in the second template of a batch creates none', async () => {
        await createTemplate('ana', 'Safe', 'fail_strategy_list', [])
        const response = await ana.post('/user-templates/batch').send({ templates: [
            { key: 'gold', name: 'Gold', template_type: 'fruit_item', template: {} },
            { key: 'safe', name: 'SAFE', template_type: 'fail_strategy_list', template: [] }
        ] })
        assert.strictEqual(response.status, 409)
        assert.deepStrictEqual((await ana.get('/user-templates')).body.map(x => x.name), ['Safe'])
    })
})
