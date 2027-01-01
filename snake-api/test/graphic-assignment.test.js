// Graphic templates used where the game takes a graphic: a section's `appearance` and an item's `graphic`.
const test = require('node:test')
const assert = require('node:assert')
const { startApi, as, createTemplate, createAdventure } = require('./helpers')
const { creator, publish, setState } = require('./publishing')
const { expandConfiguration } = require('../templates/expand')
const PublicTemplate = require('../models/publicTemplate')
const samples = require('../scripts/sample-graphics.json')

const sample = type => samples.find(item => item.template_type === type)

// `use(type)` in every role of `graphic_defaults`, in a wall zone and in an item's own graphic.
const everyPlace = use => ({
    appearance: {
        graphic_defaults: {
            snake: { head: use('graphic_snake_head'), body: use('graphic_snake_body') },
            item: { entity: use('graphic_item'), on_eat: use('graphic_effect') },
            normal_enemy: { entity: use('graphic_enemy'), on_player_crash: use('graphic_effect') },
            erratic_enemy: { entity: use('graphic_enemy'), on_player_crash: use('graphic_effect') },
            walls: {
                entity: use('graphic_wall'), on_player_crash: use('graphic_effect'),
                regions: [{ x: { from: 0, to: 3 }, y: 0, entity: use('graphic_wall'), on_player_crash: use('graphic_effect') }]
            }
        }
    },
    fruit_list: [{ x: 1, y: 1, graphic: { entity: use('graphic_item'), on_eat: use('graphic_effect') } }]
})
const TYPES = samples.map(item => item.template_type)

test('expansion of graphics in every place', async t => {
    // the id of each type's template is the type itself
    const userLoader = async ids => new Map(ids.map(id => [id, { name: id, template: sample(id).template, inner_templates: sample(id).inner_templates }]))
    const publicLoader = async ids => new Map(ids.map(id => [id, { template_name: id, state: 'available', template: sample(id).template, inner_templates: sample(id).inner_templates }]))
    const none = async () => new Map()
    const expand = section => expandConfiguration({ custom_maps: [{ general: section }] }, 'ana', userLoader, publicLoader)

    for (const [key, prefix] of [['user_template', '__ut_'], ['public_template', '__pt_']]) {
        await t.test(`${key}, with parameters`, async () => {
            const expanded = await expand(everyPlace(type => ({ [key]: { template_name: type, size: 60 } })))
            assert.deepStrictEqual(expanded.custom_maps[0].general, everyPlace(type => ({ template: { size: 60, template_name: prefix + type } })))
            const names = expanded.general_configurations.general.define_templates.map(definition => definition.template_name)
            for (const type of TYPES) assert.strictEqual(names.filter(name => name === prefix + type).length, 1)
            // the inner template of the head's sample came along
            assert.ok(names.includes('__it_1_eye'))
        })
    }

    await t.test('map templates stay as they are written', async () => {
        const section = everyPlace(type => ({ template: type }))
        const configuration = { custom_maps: [{ general: section }] }
        assert.deepStrictEqual(await expandConfiguration(configuration, 'ana', none, none), configuration)
    })

    await t.test('inner templates of a map section template', async () => {
        const inner = TYPES.map(type => ({ template_name: type, _editor: { kind: type }, template_value: { animation: [{ circle: {} }] } }))
        const profile = { template_name: 'profile', template_value: everyPlace(type => ({ inner_template: type })), inner_templates: inner }
        const expanded = await expandConfiguration(
            { custom_maps: [{ general: { template: 'profile', define_templates: [profile] } }] }, 'ana', none, none)
        const [container, ...rest] = expanded.custom_maps[0].general.define_templates
        assert.deepStrictEqual(container.template_value, everyPlace(type => ({ template: `__it_${TYPES.indexOf(type) + 1}_${type}` })))
        assert.deepStrictEqual(rest.map(definition => definition.template_name), TYPES.map((type, index) => `__it_${index + 1}_${type}`))
    })
})

test('saving an adventure with graphics', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(async () => {
        await api.clear()
        await creator('ana', 'Ana')
    })
    const ana = as('ana')

    const createSamples = async () => {
        const ids = {}
        for (const item of samples) {
            const response = await ana.post('/user-templates').send(item)
            assert.strictEqual(response.status, 201, response.body.message)
            ids[item.template_type] = response.body._id
        }
        return ids
    }
    const publishAll = async ids => {
        const published = {}
        for (const [type, id] of Object.entries(ids)) published[type] = (await publish('ana', id)).body.public_template._id
        return published
    }
    const map = (id, general) => ({ name: `Map ${id}`, _editor: { id }, general })
    const save = (id, ...maps) => ana.patch(`/adventures/${id}`).send({ configuration: { custom_maps: maps } })
    const stored = async id => (await ana.get(`/adventures/${id}?view=stored`)).body.configuration
    // one place at a time: [name, the section with `use` only there]
    const places = [
        ...[['snake', 'head', 'graphic_snake_head'], ['snake', 'body', 'graphic_snake_body'], ['item', 'entity', 'graphic_item'],
            ['item', 'on_eat', 'graphic_effect'], ['normal_enemy', 'entity', 'graphic_enemy'], ['normal_enemy', 'on_player_crash', 'graphic_effect'],
            ['erratic_enemy', 'entity', 'graphic_enemy'], ['erratic_enemy', 'on_player_crash', 'graphic_effect'],
            ['walls', 'entity', 'graphic_wall'], ['walls', 'on_player_crash', 'graphic_effect']
        ].map(([entity, role, type]) => [`${entity}.${role}`, type, use => ({ appearance: { graphic_defaults: { [entity]: { [role]: use } } } })]),
        ['a zone', 'graphic_wall', use => ({ appearance: { graphic_defaults: { walls: { regions: [{ x: 0, entity: use }] } } } })],
        ['a zone\'s effect', 'graphic_effect', use => ({ appearance: { graphic_defaults: { walls: { regions: [{ x: 0, on_player_crash: use }] } } } })],
        ['an item', 'graphic_item', use => ({ fruit_list: [{ graphic: { entity: use } }] })],
        ['an item\'s effect', 'graphic_effect', use => ({ fruit_list: [{ graphic: { on_eat: use } }] })]
    ]

    await t.test('the dependency list has each template once, for a map and for the global section', async () => {
        const ids = await createSamples()
        const publicIds = await publishAll(ids)
        const section = { ...everyPlace(type => ({ user_template: ids[type] })), snake: everyPlace(type => ({ public_template: publicIds[type] })) }
        const adventure = await createAdventure('ana', { general_configurations: { general: section }, custom_maps: [map('m1', section)] })
        const configuration = await stored(adventure)
        for (const level of [configuration.general_configurations, configuration.custom_maps[0]]) {
            const list = kind => level.template_dependency_list.filter(entry => entry.kind === kind).map(entry => entry.id).sort()
            assert.deepStrictEqual(list('user'), Object.values(ids).sort())
            assert.deepStrictEqual(list('public'), Object.values(publicIds).sort())
        }
    })

    await t.test('a disabled one stays where it was and is refused in any other place', async () => {
        const ids = await createSamples()
        const publicIds = await publishAll(ids)
        const kinds = [['user_template', ids], ['public_template', publicIds]]
        const adventures = {}
        for (const [key, known] of kinds) {
            for (const [name, type, section] of places) {
                adventures[key + name] = await createAdventure('ana', { custom_maps: [map('m1', section({ [key]: known[type] })), map('m2', {})] })
            }
        }
        for (const id of Object.values(ids)) await ana.patch(`/user-templates/${id}`).send({ enabled: false })
        for (const id of Object.values(publicIds)) await setState('ana', id, 'disabled')
        for (const [key, known] of kinds) {
            for (const [name, type, section] of places) {
                const used = map('m1', section({ [key]: known[type] }))
                const kept = await save(adventures[key + name], used, map('m2', {}))
                assert.strictEqual(kept.status, 200, `${key} in ${name}: ${kept.body.message}`)
                const added = await save(adventures[key + name], used, map('m2', section({ [key]: known[type] })))
                assert.strictEqual(added.status, 422, `${key} in ${name}`)
                assert.match(added.body.message, /disabled.*"Map m2"/)
            }
        }
    })

    await t.test('a removed or unknown one is refused when it is added', async () => {
        const ids = await createSamples()
        const publicIds = await publishAll(ids)
        await PublicTemplate.updateMany({}, { state: 'removed' })
        const adventure = await createAdventure('ana')
        for (const [name, type, section] of places) {
            for (const use of [{ public_template: publicIds[type] }, { public_template: 'f'.repeat(24) }, { user_template: 'f'.repeat(24) }]) {
                assert.strictEqual((await save(adventure, map('m1', section(use)))).status, 422, name)
            }
        }
    })

    await t.test('an inner graphic outside its template and a cycle through graphics are refused', async () => {
        const adventure = await createAdventure('ana')
        const definition = (name, value) => ({ template_name: name, template_value: value })
        for (const [name, , section] of places) {
            const outside = await save(adventure, map('m1', section({ inner_template: 'Coin' })))
            assert.strictEqual(outside.status, 422, name)
            assert.match(outside.body.message, /"Coin"/)
            const cycle = await save(adventure, map('m1', {
                define_templates: [definition('a', section({ template: 'b' })), definition('b', section({ template: 'a' }))]
            }))
            assert.strictEqual(cycle.status, 422, name)
            assert.match(cycle.body.message, /cycle/)
        }
    })

    // spec graphic-assignment, "Published with its graphic"
    await t.test('a Fruit template is published with its graphics, and another creator sees the same item', async () => {
        const coin = (await ana.post('/user-templates').send({ ...sample('graphic_item'), name: 'Coin' })).body
        const sparks = (await ana.post('/user-templates').send({ ...sample('graphic_effect'), name: 'Sparks' })).body
        const fruit = await createTemplate('ana', 'Golden', 'fruit_item', {
            graphic: { entity: { user_template: { template_name: coin._id, size: 60 } }, on_eat: { user_template: sparks._id } }
        })
        const response = await publish('ana', fruit._id)
        assert.strictEqual(response.status, 201, response.body.message)
        const { _id: id, inner_templates } = response.body.public_template
        assert.deepStrictEqual(inner_templates, [
            { template_name: 'Coin', kind: 'graphic_item' }, { template_name: 'Sparks', kind: 'graphic_effect' }
        ])
        const stored = await PublicTemplate.findById(id).lean()
        assert.deepStrictEqual(stored.template.graphic,
            { entity: { inner_template: { template_name: 'Coin', size: 60 } }, on_eat: { inner_template: 'Sparks' } })

        const adventure = await createAdventure('ben', { custom_maps: [map('m1', { fruit_list: [{ public_template: id }] })] })
        const { body } = await as('ben').get(`/adventures/${adventure}`)
        const definitions = body.configuration.general_configurations.general.define_templates
        const valueOf = name => definitions.find(definition => definition.template_name === name)?.template_value
        assert.deepStrictEqual(body.configuration.custom_maps[0].general.fruit_list, [{ template: `__pt_${id}` }])
        const { entity, on_eat } = valueOf(`__pt_${id}`).graphic
        assert.strictEqual(entity.template.size, 60)
        assert.deepStrictEqual(valueOf(entity.template.template_name), sample('graphic_item').template)
        assert.deepStrictEqual(valueOf(on_eat.template), sample('graphic_effect').template)
    })

    // spec graphic-assignment, "Duration as a parameter"
    await t.test("a Fruit template with the game's own effect and its duration as a parameter is saved, published and expanded", async () => {
        const graphic = { on_eat: { default_graphic: { duration: { template_parameter: 'turns', default_value: 20 }, reach: 2.5, movement: 'steady' } } }
        const fruit = await createTemplate('ana', 'Slow', 'fruit_item', { graphic })
        const version = await publish('ana', fruit._id)
        assert.strictEqual(version.status, 201, version.body.message)
        const { _id: id, parameters } = version.body.public_template
        assert.deepStrictEqual(parameters.map(({ name }) => name), ['turns'])
        const own = { appearance: { graphic_defaults: { walls: { on_player_crash: { default_graphic: {} } } } } }
        const adventure = await createAdventure('ben', { custom_maps: [map('m1', { ...own, fruit_list: [{ public_template: { template_name: id, turns: 40 } }] })] })
        const { body } = await as('ben').get(`/adventures/${adventure}`)
        assert.deepStrictEqual(body.configuration.custom_maps[0].general, { ...own, fruit_list: [{ template: { turns: 40, template_name: `__pt_${id}` } }] })
        assert.deepStrictEqual(body.configuration.general_configurations.general.define_templates[0].template_value, { graphic })
    })

    // spec graphic-assignment, "Colour as a parameter"
    await t.test("a Fruit template with the game's own fruit and a parameter in it is saved, published and expanded", async () => {
        const graphic = { entity: { default_graphic: {
            color: { template_parameter: 'colour', default_value: { red: 200, green: 200, blue: 0 } }, softness: 60, light_colors: []
        } } }
        const fruit = await createTemplate('ana', 'Lemon', 'fruit_item', { graphic })
        const version = await publish('ana', fruit._id)
        assert.strictEqual(version.status, 201, version.body.message)
        const { _id: id, parameters } = version.body.public_template
        assert.deepStrictEqual(parameters.map(({ name }) => name), ['colour'])
        assert.deepStrictEqual((await PublicTemplate.findById(id).lean()).template, { graphic })

        const green = { red: 0, green: 200, blue: 0 }
        for (const [user, key, reference, prefix] of [['ana', 'user_template', fruit._id, '__ut_'], ['ben', 'public_template', id, '__pt_']]) {
            const own = { appearance: { graphic_defaults: { snake: { head: { default_graphic: { color: green } } }, walls: { regions: [{ entity: { default_graphic: {} } }] } } } }
            const adventure = await createAdventure(user, { custom_maps: [map('m1', {
                ...own, fruit_list: [{ [key]: reference }, { [key]: { template_name: reference, colour: green } }]
            })] })
            const { body } = await as(user).get(`/adventures/${adventure}`)
            assert.deepStrictEqual(body.configuration.custom_maps[0].general,
                { ...own, fruit_list: [{ template: prefix + reference }, { template: { colour: green, template_name: prefix + reference } }] })
            const [definition] = body.configuration.general_configurations.general.define_templates
            assert.deepStrictEqual([definition.template_name, definition.template_value], [prefix + reference, { graphic }])
        }
    })
})
