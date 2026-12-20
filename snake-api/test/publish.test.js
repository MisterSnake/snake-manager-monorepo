const test = require('node:test')
const assert = require('node:assert')
const { startApi, as, createTemplate } = require('./helpers')
const { creator, publish, published, saveBody, setState } = require('./publishing')
const PublicTemplate = require('../models/publicTemplate')
const { extractParameters } = require('../templates/parameters')

test('parameters are listed with their default and whether optional', () => {
    assert.deepStrictEqual(extractParameters({
        x: { template_parameter: 'x', optional_parameter: true },
        on_eat: { add_score: { template_parameter: 'score', default_value: 0 } },
        list: [{ template_parameter: 'plain' }, { template_parameter: 'score' }]
    }), [
        { name: 'x', optional: true },
        { name: 'score', optional: false, default_value: 0 },
        { name: 'plain', optional: false }
    ])
})

test('publishing', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(async () => {
        await api.clear()
        await creator('ana', 'Ana')
    })
    const ana = as('ana')

    await t.test('a publication stores the body, its parameters and the version', async () => {
        const template = await createTemplate('ana', 'Golden fruit', 'fruit_item',
            { x: { template_parameter: 'x', default_value: 3 } })
        const response = await publish('ana', template._id)
        assert.strictEqual(response.status, 201)
        const { public_template, user_template } = response.body
        assert.strictEqual(public_template.template_version, 1)
        assert.strictEqual(public_template.state, 'available')
        assert.strictEqual(public_template.creator_name, 'Ana')
        assert.deepStrictEqual(public_template.parameters, [{ name: 'x', optional: false, default_value: 3 }])
        assert.strictEqual(user_template.public_name, 'Golden fruit')
        assert.strictEqual(user_template.last_published_version, 1)
        assert.strictEqual(user_template.last_published_hash, template.template_hash)
    })

    await t.test('unsaved changes, a disabled template and another owner are refused', async () => {
        const { _id } = await createTemplate('ana', 'Gold', 'fruit_item', { x: 1 })
        assert.strictEqual((await publish('ana', _id, { source_hash: 'old' })).status, 409)
        assert.strictEqual((await as('ben').post(`/user-templates/${_id}/publish`).send({})).status, 404)
        await ana.patch(`/user-templates/${_id}`).send({ enabled: false })
        assert.match((await publish('ana', _id)).body.message, /disabled/)
        assert.strictEqual(await PublicTemplate.countDocuments(), 0)
    })

    await t.test('a creator name is required', async () => {
        const { _id } = await createTemplate('ben', 'Gold', 'fruit_item', {})
        const refused = await publish('ben', _id)
        assert.strictEqual(refused.status, 409)
        assert.strictEqual(refused.body.code, 'creator_name_required')
    })

    await t.test('nothing new to publish, until the consolidated body changes', async () => {
        const { userTemplateId } = await published('ana', 'Gold', 'fruit_item', { x: 1 })
        const again = await publish('ana', userTemplateId)
        assert.strictEqual(again.status, 409)
        assert.match(again.body.message, /already published/)
        // a used template changed: same saved state, another consolidated body
        assert.strictEqual((await publish('ana', userTemplateId, { body: { x: 2 } })).status, 201)
    })

    await t.test('a second version keeps the first one and its body', async () => {
        const first = await published('ana', 'Gold', 'fruit_item', { x: 1 })
        await saveBody('ana', first.userTemplateId, { x: 2 })
        assert.deepStrictEqual((await PublicTemplate.findById(first.id).lean()).template, { x: 1 })
        const second = await publish('ana', first.userTemplateId)
        assert.strictEqual(second.body.public_template.template_version, 2)
        assert.notStrictEqual(second.body.public_template._id, first.id)
        assert.strictEqual(second.body.user_template.last_published_version, 2)
        const versions = (await ana.get(`/user-templates/${first.userTemplateId}/versions`)).body
        assert.deepStrictEqual(versions.map(v => [v.template_version, v.state, 'template' in v]),
            [[2, 'available', false], [1, 'available', false]])
        assert.strictEqual((await as('ben').get(`/user-templates/${first.userTemplateId}/versions`)).status, 404)
    })

    await t.test('the public name is asked once and is unique per creator', async () => {
        const first = await published('ana', 'Golden fruit', 'fruit_item', { x: 1 })
        await ana.patch(`/user-templates/${first.userTemplateId}`).send({ name: 'Gold v2', template: { x: 2 } })
        assert.strictEqual((await publish('ana', first.userTemplateId, { public_name: 'New' })).status, 400)
        const later = await publish('ana', first.userTemplateId)
        assert.strictEqual(later.body.public_template.template_name, 'Golden fruit')
        const other = await createTemplate('ana', 'Golden fruit', 'fruit_item', {})
        assert.strictEqual((await publish('ana', other._id, { public_name: undefined })).status, 400)
        const taken = await publish('ana', other._id, { public_name: 'golden FRUIT' })
        assert.strictEqual(taken.body.code, 'public_name_taken')
        await creator('ben', 'Ben')
        await published('ben', 'Golden fruit', 'fruit_item', {})
    })

    await t.test('a body with a user template reference left is refused', async () => {
        const { _id } = await createTemplate('ana', 'Gold', 'fruit_item', {})
        const response = await publish('ana', _id, { body: { fail: { user_template: _id } } })
        assert.strictEqual(response.status, 422)
    })

    await t.test('public dependencies are listed, transitively', async () => {
        const q = await published('ana', 'Q', 'fail_strategy_list', [{ retry: 1 }])
        const p = await published('ana', 'P', 'fail_strategy_list', [{ public_template: q.id }])
        const top = await published('ana', 'Top', 'fruit_item', { fail: { public_template: p.id } })
        const { template_dependency_list } = await PublicTemplate.findById(top.id).lean()
        assert.deepStrictEqual(template_dependency_list.map(d => [d.id, d.name, d.creator_name, d.version]),
            [[p.id, 'P', 'Ana', 1], [q.id, 'Q', 'Ana', 1]])
    })

    await t.test('a disabled dependency is refused with its other versions, newest first', async () => {
        const safe = await published('ana', 'Safe strategy', 'fail_strategy_list', [{ retry: 1 }])
        const ids = [safe.id]
        for (const retry of [2, 3]) {
            await saveBody('ana', safe.userTemplateId, [{ retry }])
            ids.push((await publish('ana', safe.userTemplateId)).body.public_template._id)
        }
        const user = await createTemplate('ana', 'Gold', 'fruit_item', { fail: { public_template: safe.id } })
        await setState('ana', safe.id, 'disabled')
        const refused = await publish('ana', user._id)
        assert.strictEqual(refused.status, 409)
        assert.strictEqual(refused.body.id, safe.id)
        assert.deepStrictEqual(refused.body.alternatives.map(a => a.id), [ids[2], ids[1]])
    })

    await t.test('a removed dependency of a dependency refuses the publication', async () => {
        const q = await published('ana', 'Q', 'fail_strategy_list', [])
        const p = await published('ana', 'P', 'fail_strategy_list', [{ public_template: q.id }])
        const user = await createTemplate('ana', 'Gold', 'fruit_item', { fail: { public_template: p.id } })
        await PublicTemplate.updateOne({ _id: q.id }, { state: 'removed' })
        const refused = await publish('ana', user._id)
        assert.strictEqual(refused.status, 422)
        assert.match(refused.body.message, /"Q".*removed/)
    })
})

test('the check tells whether a body is what was published last', async t => {
    const api = await startApi()
    t.after(api.stop)
    await creator('ana', 'Ana')
    const { userTemplateId } = await published('ana', 'Gold', 'fruit_item', { x: 1, y: 2 })
    const check = (user, body) => as(user).post(`/user-templates/${userTemplateId}/publish-check`).send({ body })

    assert.deepStrictEqual((await check('ana', { y: 2, x: 1 })).body, { published: true })
    assert.deepStrictEqual((await check('ana', { x: 2, y: 2 })).body, { published: false })
    assert.strictEqual((await check('ana', undefined)).status, 400)
    assert.strictEqual((await check('ben', { x: 1 })).status, 404)
})
