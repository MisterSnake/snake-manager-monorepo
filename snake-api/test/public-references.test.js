const test = require('node:test')
const assert = require('node:assert')
const { startApi, as, createAdventure } = require('./helpers')
const { creator, published, setState } = require('./publishing')
const { expandConfiguration } = require('../templates/expand')
const PublicTemplate = require('../models/publicTemplate')

const stored = {
    p7: { template_name: 'Awesome', creator_name: 'Ana', template_version: 1, state: 'disabled', template: { fail: { public_template: 'p3' } } },
    p3: { template_name: 'Safe', creator_name: 'Ana', template_version: 2, state: 'available', template: [{ retry: 1 }] },
    gone: { template_name: 'Gone', creator_name: 'Ana', template_version: 1, state: 'removed', template: {} }
}
const publicLoader = async ids => new Map(ids.filter(id => stored[id]).map(id => [id, stored[id]]))
const noUserTemplates = async () => new Map()
const using = reference => ({ custom_maps: [{ general: { fruit_list: [reference] } }] })

test('a public template expands with its dependencies, also when disabled', async () => {
    const expanded = await expandConfiguration(
        using({ public_template: { template_name: 'p7', n: 2 }, x: 1 }), 'ana', noUserTemplates, publicLoader)
    assert.deepStrictEqual(expanded.custom_maps[0].general.fruit_list, [{ template: { template_name: '__pt_p7', n: 2 }, x: 1 }])
    assert.deepStrictEqual(expanded.general_configurations.general.define_templates, [
        { template_name: '__pt_p7', template_value: { fail: { template: '__pt_p3' } } },
        { template_name: '__pt_p3', template_value: [{ retry: 1 }] }
    ])
})

test('a public template reached through a user template expands too', async () => {
    const userLoader = async () => new Map([['u1', { name: 'Gold', template: { fail: { public_template: 'p3' } } }]])
    const expanded = await expandConfiguration(using({ user_template: 'u1' }), 'ana', userLoader, publicLoader)
    assert.deepStrictEqual(expanded.general_configurations.general.define_templates.map(d => d.template_name),
        ['__ut_u1', '__pt_p3'])
})

test('a removed or unknown public template fails the expansion and is named', async () => {
    await assert.rejects(expandConfiguration(using({ public_template: 'gone' }), 'ana', noUserTemplates, publicLoader),
        { status: 422, message: /"Gone".*removed/ })
    await assert.rejects(expandConfiguration(using({ public_template: 'zz' }), 'ana', noUserTemplates, publicLoader),
        { status: 422, message: /"zz"/ })
})

test('public references on save', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(async () => {
        await api.clear()
        await creator('ana', 'Creator name')
    })
    const ana = as('ana')

    const map = (id, list, extra = {}) => ({ name: `Map ${id}`, _editor: { id }, general: { fruit_list: list, ...extra } })
    const save = (id, ...maps) => ana.patch(`/adventures/${id}`).send({ configuration: { custom_maps: maps } })
    const storedMaps = async id => (await ana.get(`/adventures/${id}?view=stored`)).body.configuration.custom_maps

    const awesome = () => published('ana', 'Awesome Template', 'fruit_item', { x: 1 })

    await t.test("a map's dependency list holds the name, creator and version", async () => {
        const { id } = await awesome()
        const adventure = await createAdventure('ana', { custom_maps: [map('m1', [{ public_template: id }])] })
        assert.deepStrictEqual((await storedMaps(adventure))[0].template_dependency_list,
            [{ kind: 'public', id, name: 'Awesome Template', creator_name: 'Creator name', version: 1 }])
        const played = (await ana.get(`/adventures/${adventure}`)).body.configuration
        assert.strictEqual(played.general_configurations.general.define_templates[0].template_name, `__pt_${id}`)
    })

    await t.test('a disabled one cannot be added, but stays where it was', async () => {
        const { id } = await awesome()
        const used = map('m1', [{ public_template: id }])
        const adventure = await createAdventure('ana', { custom_maps: [used, map('m2', [])] })
        await setState('ana', id, 'disabled')
        assert.strictEqual((await save(adventure, used, map('m2', []))).status, 200)
        const refused = await save(adventure, used, map('m2', [{ public_template: id }]))
        assert.strictEqual(refused.status, 422)
        assert.match(refused.body.message, /"Awesome Template".*"Map m2"/)
    })

    await t.test('a removed one cannot be added, but a map holding it can be saved', async () => {
        const { id } = await awesome()
        const used = map('m1', [{ public_template: id }])
        const adventure = await createAdventure('ana', { custom_maps: [used] })
        await PublicTemplate.updateOne({ _id: id }, { state: 'removed' })
        const edited = map('m1', [{ public_template: id }], { game_speed: 5 })
        assert.strictEqual((await save(adventure, edited)).status, 200)
        assert.strictEqual((await ana.get(`/adventures/${adventure}`)).status, 422)
        assert.strictEqual((await save(adventure, edited, map('m2', [{ public_template: id }]))).status, 422)
        const fresh = await createAdventure('ana')
        assert.strictEqual((await save(fresh, used)).status, 422)
        assert.strictEqual((await save(fresh, map('m1', [{ public_template: 'f'.repeat(24) }]))).status, 422)
    })

    await t.test('a converted template keeps its public reference and lists its dependencies', async () => {
        const q = await published('ana', 'Q', 'fail_strategy_list', [])
        const p = await published('ana', 'P', 'fail_strategy_list', [{ public_template: q.id }])
        const response = await ana.post('/user-templates/batch').send({ templates: [
            { key: 'gold', name: 'Gold', template_type: 'fruit_item', template: { fail: { public_template: p.id } } }
        ] })
        assert.strictEqual(response.status, 201, response.body.message)
        const gold = (await ana.get(`/user-templates/${response.body.ids.gold}`)).body
        assert.deepStrictEqual(gold.template.fail, { public_template: p.id })
        assert.deepStrictEqual(gold.template_dependency_list.map(d => d.id), [p.id, q.id])
    })

    await t.test('a user template keeps a disabled reference it had, and takes no new one', async () => {
        const { id } = await awesome()
        const body = { fail: { public_template: id } }
        const had = (await ana.post('/user-templates').send({ name: 'Had', template_type: 'fruit_item', template: body })).body
        await setState('ana', id, 'disabled')
        const kept = await ana.patch(`/user-templates/${had._id}`).send({ template: { ...body, x: 2 } })
        assert.strictEqual(kept.status, 200, kept.body.message)
        assert.strictEqual(kept.body.template_dependency_list.length, 1)
        const added = await ana.post('/user-templates').send({ name: 'New', template_type: 'fruit_item', template: body })
        assert.strictEqual(added.status, 409)
        assert.strictEqual(added.body.code, 'dependency_disabled')
    })
})
