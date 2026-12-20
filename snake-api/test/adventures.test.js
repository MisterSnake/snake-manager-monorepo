const test = require('node:test')
const assert = require('node:assert')
const { startApi, as, createTemplate, createAdventure } = require('./helpers')

const item = id => ({ general: { fruit_list: [{ user_template: id, x: 4 }] } })
const map = (mapId, name, id) => ({ name, _editor: { id: mapId }, ...(id ? item(id) : {}) })

test('adventures and user templates', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)
    const ana = as('ana')
    const fruit = name => createTemplate('ana', name ?? 'Gold', 'fruit_item', { y: 2 })
    const disable = id => ana.patch(`/user-templates/${id}`).send({ enabled: false })

    await t.test('playing gets the expansion with the owner\'s templates, editing the stored form', async () => {
        const { _id: template } = await fruit()
        const id = await createAdventure('ana', { custom_maps: [map('m1', 'One', template)] }, true)
        const played = (await as('ben').get(`/adventures/${id}`)).body
        assert.doesNotMatch(JSON.stringify(played.configuration), /user_template|template_dependency_list/)
        assert.deepStrictEqual(played.configuration.general_configurations.general.define_templates,
            [{ template_name: `__ut_${template}`, template_value: { y: 2 } }])
        await ana.patch(`/user-templates/${template}`).send({ template: { y: 7 } })
        const again = (await ana.get(`/adventures/${id}`)).body
        assert.deepStrictEqual(again.configuration.general_configurations.general.define_templates[0].template_value, { y: 7 })
        const storedForm = (await ana.get(`/adventures/${id}?view=stored`)).body
        assert.strictEqual(storedForm.configuration.custom_maps[0].general.fruit_list[0].user_template, template)
        assert.strictEqual((await as('ben').get(`/adventures/${id}?view=stored`)).status, 403)
    })

    await t.test('an unsaved configuration is expanded for the owner only', async () => {
        const { _id: template } = await fruit()
        const id = await createAdventure('ana')
        const configuration = { custom_maps: [map('m1', 'One', template)] }
        const response = await ana.post(`/adventures/${id}/expand`).send({ configuration })
        assert.strictEqual(response.body.configuration.custom_maps[0].general.fruit_list[0].template, `__ut_${template}`)
        assert.strictEqual((await as('ben').post(`/adventures/${id}/expand`).send({ configuration })).status, 403)
        assert.strictEqual((await ana.post(`/adventures/${id}/expand`).send({})).status, 400)
    })

    await t.test('a map keeps a disabled template, another map cannot add it', async () => {
        const { _id: template } = await fruit()
        const id = await createAdventure('ana', { custom_maps: [map('m1', 'One', template), map('m2', 'Two')] })
        await disable(template)
        const kept = await ana.patch(`/adventures/${id}`)
            .send({ configuration: { custom_maps: [map('m2', 'Two'), map('m1', 'Renamed', template)] } })
        assert.strictEqual(kept.status, 200)
        const added = await ana.patch(`/adventures/${id}`)
            .send({ configuration: { custom_maps: [map('m1', 'One', template), map('m2', 'Two', template)] } })
        assert.strictEqual(added.status, 422)
        assert.match(added.body.message, /"Gold".*"Two"/)
        const stored = (await ana.get(`/adventures/${id}?view=stored`)).body.configuration
        assert.strictEqual(stored.custom_maps[0].name, 'Two')
    })

    await t.test('the global section keeps its disabled template, a map may not add it', async () => {
        const { _id: template } = await fruit()
        const global = { _editor: { id: 'g' }, ...item(template) }
        const id = await createAdventure('ana', { general_configurations: global, custom_maps: [map('m1', 'One')] })
        await disable(template)
        const kept = await ana.patch(`/adventures/${id}`).send({ configuration: { general_configurations: global, custom_maps: [map('m1', 'One')] } })
        assert.strictEqual(kept.status, 200)
        const added = await ana.patch(`/adventures/${id}`)
            .send({ configuration: { general_configurations: global, custom_maps: [map('m1', 'One', template)] } })
        assert.strictEqual(added.status, 422)
    })

    await t.test('the server writes the dependency lists', async () => {
        const { _id: template } = await fruit()
        const wrong = [{ kind: 'user', id: 'other', name: 'Other' }]
        const id = await createAdventure('ana', {
            general_configurations: { template_dependency_list: wrong },
            custom_maps: [{ ...map('m1', 'One', template), template_dependency_list: wrong }, { ...map('m2', 'Two'), template_dependency_list: wrong }]
        })
        const { configuration } = (await ana.get(`/adventures/${id}?view=stored`)).body
        assert.deepStrictEqual(configuration.custom_maps[0].template_dependency_list, [{ kind: 'user', id: template, name: 'Gold' }])
        assert.strictEqual(configuration.custom_maps[1].template_dependency_list, undefined)
        assert.strictEqual(configuration.general_configurations?.template_dependency_list, undefined)
    })

    await t.test('unknown and foreign references are refused', async () => {
        const foreign = await createTemplate('ben', 'Theirs', 'fruit_item', {})
        const id = await createAdventure('ana')
        for (const reference of [foreign._id, '0123456789abcdef01234567']) {
            const response = await ana.patch(`/adventures/${id}`).send({ configuration: { custom_maps: [map('m1', 'One', reference)] } })
            assert.strictEqual(response.status, 422)
            assert.ok(response.body.message.includes(reference))
        }
    })

    await t.test('reserved local names are refused', async () => {
        const id = await createAdventure('ana')
        for (const name of ['__ut_gold', '__pt_gold']) {
            const response = await ana.patch(`/adventures/${id}`).send({ configuration: {
                custom_maps: [{ general: { define_templates: [{ template_name: name, template_value: {} }] } }]
            } })
            assert.strictEqual(response.status, 422)
            assert.ok(response.body.message.includes(name))
        }
    })
})
