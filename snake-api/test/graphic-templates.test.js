// Graphic templates through the API: as user templates, published, and their previews.
const test = require('node:test')
const assert = require('node:assert')
const { Types } = require('mongoose')
const { startApi, as, createTemplate, createAdventure } = require('./helpers')
const { creator, publish, setState } = require('./publishing')
const PublicTemplate = require('../models/publicTemplate')
const UserTemplate = require('../models/userTemplate')
const samples = require('../scripts/sample-graphics.json')

const sample = type => samples.find(item => item.template_type === type)
const create = (user, body) => as(user).post('/user-templates').send(body)

async function publishSample(user, type) {
    const { body } = await create(user, sample(type))
    const response = await publish(user, body._id)
    assert.strictEqual(response.status, 201, response.body.message)
    return { userTemplateId: body._id, id: response.body.public_template._id }
}

test('graphic user templates', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)
    const ana = as('ana')

    await t.test('each type can be created, listed and filtered', async () => {
        for (const item of samples) {
            const response = await create('ana', item)
            assert.strictEqual(response.status, 201, response.body.message)
            assert.deepStrictEqual(response.body.parameter_info, item.parameter_info)
            const { body: list } = await ana.get(`/user-templates?type=${item.template_type}`)
            assert.deepStrictEqual(list.map(template => [template.name, 'template' in template]), [[item.name, false]])
        }
        assert.strictEqual((await ana.get('/user-templates')).body.length, 6)
    })

    await t.test('a graphic that is not valid is refused and nothing is stored', async () => {
        const wall = sample('graphic_wall')
        const other = await createTemplate('ana', 'Other', 'fruit_item', {})
        for (const change of [
            { template: { animation: [{ triangle: {} }] }, parameter_info: [] },
            { template: { animation: [{ user_template: other._id }] }, parameter_info: [] },
            { parameter_info: [{ name: 'nothing', label: 'Nothing', type: 'number' }] }
        ]) {
            assert.strictEqual((await create('ana', { ...wall, ...change })).status, 422)
            const batch = await ana.post('/user-templates/batch').send({ templates: [{ key: 'a', ...wall, ...change }] })
            assert.strictEqual(batch.status, 422)
        }
        assert.strictEqual(await UserTemplate.countDocuments(), 1)
    })

    await t.test('only graphics have parameter information', async () => {
        const response = await create('ana', {
            name: 'Gold', template_type: 'fruit_item', template: { x: { template_parameter: 'x', default_value: 1 } },
            parameter_info: [{ name: 'x', label: 'X', type: 'number' }]
        })
        assert.strictEqual(response.status, 400)
    })

    await t.test('its name, description and state change, and the graphic is the same', async () => {
        const { body: created } = await create('ana', sample('graphic_enemy'))
        const response = await ana.patch(`/user-templates/${created._id}`).send({ name: 'Bug', description: 'New', enabled: false })
        assert.strictEqual(response.status, 200)
        const { name, description, enabled, template, inner_templates, parameter_info, template_hash } = response.body
        assert.deepStrictEqual([name, description, enabled], ['Bug', 'New', false])
        assert.deepStrictEqual({ template, inner_templates, parameter_info, template_hash }, {
            template: created.template, inner_templates: created.inner_templates,
            parameter_info: created.parameter_info, template_hash: created.template_hash
        })
    })

    await t.test('its body, inner templates and parameter information cannot change', async () => {
        const { body: created } = await create('ana', sample('graphic_enemy'))
        for (const change of [{ template: { animation: [{ circle: {} }] } }, { inner_templates: [] }, { parameter_info: [] }]) {
            const response = await ana.patch(`/user-templates/${created._id}`).send({ name: 'Bug', ...change })
            assert.strictEqual(response.status, 422)
        }
        const { body: after } = await ana.get(`/user-templates/${created._id}`)
        assert.deepStrictEqual(after, created)
    })
})

test('public graphics', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(async () => {
        await api.clear()
        await creator('ana', 'Ana')
    })
    const ana = as('ana')
    const ben = as('ben')

    await t.test('publishing keeps the graphic and its parameter information', async () => {
        const enemy = sample('graphic_enemy')
        const { body: created } = await create('ana', enemy)
        const preview = await ana.post(`/user-templates/${created._id}/publish-preview`).send({})
        assert.deepStrictEqual(preview.body.parameter_info, enemy.parameter_info)
        const { body } = await publish('ana', created._id)
        const stored = await PublicTemplate.findById(body.public_template._id).lean()
        assert.deepStrictEqual(stored.template, enemy.template)
        assert.deepStrictEqual(stored.parameter_info, enemy.parameter_info)
        assert.strictEqual(stored.description, enemy.description)
    })

    await t.test('a wall of beveled blocks is created, published and expanded with its colour (spec: Wall of blocks)', async () => {
        const tone = { template_parameter: 'tone', default_value: { red: 90, green: 90, blue: 110 } }
        const block = {
            name: 'Blocks', template_type: 'graphic_wall', description: '', inner_templates: [],
            template: { animation: [
                { beveled_block: { size: 100, color: tone, bevel_composition: [{ direction: 'up', color: tone, intensity: 30 }] } },
                { sphere: { size: 20, light_colors: [{ red: 255, intensity: 40 }], softness: 30, degradation_direction: 90 } }
            ] },
            parameter_info: [{ name: 'tone', label: 'Tone', type: 'color' }]
        }
        const { status, body: created } = await create('ana', block)
        assert.strictEqual(status, 201, created.message)
        const published = await publish('ana', created._id)
        assert.strictEqual(published.status, 201, published.body.message)
        const id = published.body.public_template._id
        const { body: graphic } = await ben.get(`/public-templates/${id}/graphic`)
        assert.deepStrictEqual(graphic, { template: block.template, inner_templates: [], parameter_info: block.parameter_info })
        const red = { red: 200, green: 0, blue: 0 }
        const adventure = await createAdventure('ana', { custom_maps: [{ general: { appearance: { graphic_defaults: { walls: {
            entity: { user_template: { template_name: created._id, tone: red } }, regions: [{ x: 0, entity: { public_template: id } }]
        } } } } }] })
        const { configuration } = (await ana.get(`/adventures/${adventure}`)).body
        assert.deepStrictEqual(configuration.custom_maps[0].general.appearance.graphic_defaults.walls, {
            entity: { template: { template_name: `__ut_${created._id}`, tone: red } }, regions: [{ x: 0, entity: { template: `__pt_${id}` } }]
        })
        const definitions = configuration.general_configurations.general.define_templates
        assert.deepStrictEqual(definitions.map(definition => definition.template_value), [block.template, block.template])
    })

    await t.test('a wall whose colour starts at the generated one is created and published, and its variant for an item is not', async () => {
        const wall = sample('graphic_wall')
        const { status, body: created } = await create('ana', wall)
        assert.strictEqual(status, 201, created.message)
        const { status: published, body } = await publish('ana', created._id)
        assert.strictEqual(published, 201, body.message)
        const { body: graphic } = await ben.get(`/public-templates/${body.public_template._id}/graphic`)
        assert.deepStrictEqual(graphic.template, wall.template)
        assert.strictEqual((await create('ana', { ...wall, name: 'Item', template_type: 'graphic_item' })).status, 422)
        // one stored in another way is checked again when it is published
        const { body: other } = await create('ana', { ...wall, name: 'Other wall' })
        await UserTemplate.collection.updateOne({ _id: new Types.ObjectId(String(other._id)) }, { $set: { template_type: 'graphic_item' } })
        assert.strictEqual((await publish('ana', other._id)).status, 422)
    })

    await t.test('a stored graphic the game cannot draw is not published', async () => {
        const { body: created } = await create('ana', sample('graphic_enemy'))
        await UserTemplate.updateOne({ _id: created._id }, { template: { animation: [{ triangle: {} }] } })
        assert.strictEqual((await publish('ana', created._id)).status, 422)
        assert.strictEqual(await PublicTemplate.countDocuments(), 0)
    })

    await t.test('a graphic brought into another template keeps its description and parameters', async () => {
        const item = sample('graphic_item')
        const { body: graphic } = await create('ana', item)
        const fruit = await createTemplate('ana', 'Gem fruit', 'fruit_item', { graphic: { user_template: graphic._id } })
        const { body } = await publish('ana', fruit._id)
        const stored = await PublicTemplate.findById(body.public_template._id).lean()
        assert.deepStrictEqual(stored.inner_templates[0]._editor,
            { kind: 'graphic_item', description: item.description, parameters: item.parameter_info })
    })

    await t.test('the content is given to anyone while available, and the other responses hold no body', async () => {
        const wall = sample('graphic_wall')
        const { id, userTemplateId } = await publishSample('ana', 'graphic_wall')
        const { status, body } = await ben.get(`/public-templates/${id}/graphic`)
        assert.strictEqual(status, 200)
        assert.deepStrictEqual(body, { template: wall.template, inner_templates: [], parameter_info: wall.parameter_info })
        for (const response of [
            await ben.get(`/public-templates/${id}`), await ben.get('/public-templates?type=graphic_wall'),
            await ana.get(`/user-templates/${userTemplateId}/versions`)
        ]) {
            assert.strictEqual(response.status, 200)
            assert.match(JSON.stringify(response.body), /Sample wall/)
            assert.doesNotMatch(JSON.stringify(response.body), /animation|polygon|template_value/)
        }
    })

    await t.test('the content of another type is refused', async () => {
        const fruit = await createTemplate('ana', 'Gold', 'fruit_item', { x: 1 })
        const { body } = await publish('ana', fruit._id)
        const response = await ana.get(`/public-templates/${body.public_template._id}/graphic`)
        assert.strictEqual(response.status, 400)
        assert.strictEqual(response.body.template, undefined)
    })

    await t.test('a disabled one is given to its creator and to who uses it', async () => {
        const { id } = await publishSample('ana', 'graphic_item')
        const content = user => as(user).get(`/public-templates/${id}/graphic`)
        // eva through a template of hers, dan inside a map
        await createAdventure('dan', { custom_maps: [{ general: { fruit_list: [{ graphic: { public_template: id } }] } }] })
        const fruit = await createTemplate('eva', 'Gem', 'fruit_item', { graphic: { public_template: id } })
        await createAdventure('eva', { general_configurations: { general: { fruit_list: [{ user_template: fruit._id }] } } })
        await setState('ana', id, 'disabled')
        assert.strictEqual((await content('ana')).status, 200)
        assert.strictEqual((await content('dan')).status, 200)
        assert.strictEqual((await content('eva')).status, 200)
        const unknown = await ben.get('/public-templates/5eaab40105e674386470dfe1/graphic')
        const hidden = await content('ben')
        assert.strictEqual(hidden.status, 404)
        assert.deepStrictEqual(hidden.body, unknown.body)
    })

    await t.test('a removed one is given only to its creator', async () => {
        const { id } = await publishSample('ana', 'graphic_item')
        await PublicTemplate.updateOne({ _id: id }, { state: 'removed' })
        assert.strictEqual((await ana.get(`/public-templates/${id}/graphic`)).status, 200)
        assert.strictEqual((await ben.get(`/public-templates/${id}/graphic`)).status, 410)
    })
})
