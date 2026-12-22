const test = require('node:test')
const assert = require('node:assert')
const { INNER, collectReferences } = require('../templates/references')
const { checkConfigurationInnerTemplates, checkUserTemplateInnerTemplates } = require('../templates/inner')
const { refuseConfigurationCycles, refuseUserTemplateCycles } = require('../templates/graph')
const { expandConfiguration } = require('../templates/expand')

const definition = (name, value, inner) => ({
    template_name: name, _editor: { kind: 'fruit_item' }, template_value: value, ...(inner && { inner_templates: inner })
})
const innerTemplate = (name, value, kind = 'action_list') => ({ template_name: name, _editor: { kind }, template_value: value })
const globalTemplates = (...definitions) => ({ general_configurations: { general: { define_templates: definitions } } })
const golden = (bodyUse, inner) => definition('golden', { on_eat: bodyUse }, inner)

test('inner template references', async t => {
    await t.test('are found in a body and in inner templates, with parameters', () => {
        const value = [{ on_eat: { inner_template: 'bonus' } }, { inner_template: { template_name: 'points', n: 5 } }]
        assert.deepStrictEqual(collectReferences(value, INNER), ['bonus', 'points'])
    })

    await t.test('inside the container\'s body and its inner templates are accepted', () => {
        checkConfigurationInnerTemplates(globalTemplates(golden({ inner_template: { template_name: 'bonus', points: 5 } }, [
            innerTemplate('bonus', [{ inner_template: 'points' }]),
            innerTemplate('points', 3, 'number')
        ])))
    })

    await t.test('outside any container are reported by name', () => {
        const configuration = {
            ...globalTemplates(golden({}, [innerTemplate('bonus', [])])),
            custom_maps: [{ general: { fruit_list: [{ inner_template: 'bonus' }] } }]
        }
        assert.throws(() => checkConfigurationInnerTemplates(configuration), { status: 422, message: /"bonus" is not available there/ })
    })

    await t.test('to a name the container does not hold are reported', () => {
        assert.throws(() => checkConfigurationInnerTemplates(globalTemplates(golden({ inner_template: 'missing' }, []))),
            { status: 422, message: /"missing" is not available in the template "golden"/ })
    })
})

test('what an inner template may use', async t => {
    await t.test('not its own container', () => {
        const configuration = globalTemplates(golden({}, [innerTemplate('bonus', [{ template: 'golden' }])]))
        assert.throws(() => checkConfigurationInnerTemplates(configuration), { message: /"bonus" cannot use its container/ })
    })

    await t.test('of a map template: map, user and public templates', () => {
        checkConfigurationInnerTemplates(globalTemplates(golden({}, [
            innerTemplate('bonus', [{ template: 'extra' }, { user_template: 'u1' }, { public_template: 'p1' }])
        ])))
    })

    await t.test('of a user template: no map template', () => {
        const template = { name: 'Gold', template: {}, inner_templates: [innerTemplate('bonus', [{ template: 'extra' }])] }
        assert.throws(() => checkUserTemplateInnerTemplates(template, 'u1'),
            { status: 422, message: /"bonus" of the user template "Gold" uses map templates, which are not available there/ })
        checkUserTemplateInnerTemplates({ ...template, inner_templates: [innerTemplate('bonus', [{ user_template: 'u2' }])] }, 'u1')
        assert.throws(() => checkUserTemplateInnerTemplates(
            { ...template, inner_templates: [innerTemplate('bonus', [{ user_template: 'u1' }])] }, 'u1'), { message: /cannot use its container/ })
    })

    await t.test('repeated, nested and reserved names are refused', () => {
        const check = inner => () => checkConfigurationInnerTemplates(globalTemplates(golden({}, inner)))
        assert.throws(check([innerTemplate('a', 1), innerTemplate('a', 2)]), { message: /two inner templates named "a"/ })
        assert.throws(check([{ ...innerTemplate('a', 1), inner_templates: [] }]), { message: /"a" .*cannot hold inner templates/ })
        assert.throws(check([innerTemplate('__it_a', 1)]), { message: /"__it_a" is a reserved/ })
        assert.throws(check([innerTemplate(' ', 1)]), { message: /has no name/ })
    })
})

test('template cycles', async t => {
    const refused = (configuration, path) => assert.throws(() => refuseConfigurationCycles(configuration),
        { status: 422, message: new RegExp(`cycle: ${path.map(name => `"${name}"`).join(' → ')}$`) })

    await t.test('through an inner template, named in order', () => {
        refused(globalTemplates(
            golden({ inner_template: 'bonus' }, [innerTemplate('bonus', [{ template: 'extra' }])]),
            definition('extra', { template: 'golden' })
        ), ['golden', 'bonus', 'extra', 'golden'])
    })

    await t.test('between map templates', () => {
        refused(globalTemplates(definition('a', { template: 'b' }), definition('b', { t_complement: [{ template: 'a' }] })), ['a', 'b', 'a'])
    })

    await t.test('between sibling inner templates', () => {
        refused(globalTemplates(golden({}, [innerTemplate('x', { inner_template: 'y' }), innerTemplate('y', { inner_template: 'x' })])), ['x', 'y', 'x'])
    })

    await t.test('the container reached without a cycle is accepted', () => {
        refuseConfigurationCycles(globalTemplates(
            golden({}, [innerTemplate('bonus', [{ template: 'extra' }])]),
            definition('extra', { template: 'golden' })
        ))
    })

    await t.test('a name is resolved as each map and device sees it', () => {
        // the map's own "b" ends the chain on desktop, but the global section sees only the global "b"
        const configuration = {
            general_configurations: { general: { define_templates: [definition('a', { template: 'b' }), definition('b', { template: 'a' })] } },
            custom_maps: [{ desktop: { define_templates: definition('b', {}) } }]
        }
        refused(configuration, ['a', 'b', 'a'])
        // "c" is defined only for mobile and "b" only for desktop: no device sees the whole chain
        const safe = {
            general_configurations: { general: { define_templates: [definition('a', { template: 'b' })] } },
            custom_maps: [{ desktop: { define_templates: definition('b', { template: 'c' }) }, mobile: { define_templates: definition('c', { template: 'a' }) } }]
        }
        refuseConfigurationCycles(safe)
        safe.custom_maps[0].desktop.define_templates.template_value = { template: 'a' }
        assert.throws(() => refuseConfigurationCycles(safe), { message: /cycle/ })
    })

    await t.test('through an inner template of a user template', () => {
        const templates = new Map([
            ['u1', { name: 'u1', template: { fail: { inner_template: 'bonus' } }, inner_templates: [innerTemplate('bonus', { user_template: 'u2' })] }],
            ['u2', { name: 'u2', template: { user_template: 'u1' } }]
        ])
        assert.throws(() => refuseUserTemplateCycles(['u1'], templates), { message: /"u1" → "bonus" → "u2" → "u1"/ })
    })
})

test('expansion of inner templates', async t => {
    const noTemplates = async () => new Map()

    await t.test('a map template\'s inner templates are defined next to it, and its uses keep their parameters', async () => {
        const configuration = globalTemplates(golden({ inner_template: { template_name: 'bonus', points: 5 }, x: 1 }, [
            innerTemplate('bonus', [{ add_score: { template_parameter: 'points' } }, { inner_template: 'points' }]),
            innerTemplate('points', 3, 'number')
        ]))
        const before = structuredClone(configuration)
        const expanded = await expandConfiguration(configuration, 'ana', noTemplates)
        assert.deepStrictEqual(configuration, before)
        assert.deepStrictEqual(expanded.general_configurations.general.define_templates, [
            { template_name: 'golden', _editor: { kind: 'fruit_item' }, template_value: { on_eat: { template: { template_name: '__it_1_bonus', points: 5 }, x: 1 } } },
            { template_name: '__it_1_bonus', template_value: [{ add_score: { template_parameter: 'points' } }, { template: '__it_2_points' }] },
            { template_name: '__it_2_points', template_value: 3 }
        ])
        assert.doesNotMatch(JSON.stringify(expanded), /inner_template/)
    })

    await t.test('device-specific containers each use their own inner templates', async () => {
        const zone = edge => ({ define_templates: [definition('zone', { inner_template: 'edge' }, [innerTemplate('edge', edge)])] })
        const expanded = await expandConfiguration({ custom_maps: [{ desktop: zone(1), mobile: zone(2) }] }, 'ana', noTemplates)
        const [map] = expanded.custom_maps
        assert.deepStrictEqual(map.desktop.define_templates.map(d => [d.template_name, d.template_value]),
            [['zone', { template: '__it_1_edge' }], ['__it_1_edge', 1]])
        assert.deepStrictEqual(map.mobile.define_templates.map(d => [d.template_name, d.template_value]),
            [['zone', { template: '__it_2_edge' }], ['__it_2_edge', 2]])
    })

    await t.test('a user template used twice defines its inner templates once', async () => {
        const loader = async ids => new Map(ids.map(id => [id, {
            name: 'Gold', template: { fail: { inner_template: 'safe' } }, inner_templates: [innerTemplate('safe', [{ retry: 1 }], 'fail_strategy_list')]
        }]))
        const expanded = await expandConfiguration({ custom_maps: [
            { general: { fruit_list: [{ user_template: 'u1' }] } },
            { general: { fruit_list: [{ user_template: 'u1', x: 2 }] } }
        ] }, 'ana', loader)
        assert.deepStrictEqual(expanded.general_configurations.general.define_templates, [
            { template_name: '__ut_u1', template_value: { fail: { template: '__it_1_safe' } } },
            { template_name: '__it_1_safe', template_value: [{ retry: 1 }] }
        ])
    })

    await t.test('an inner template used outside its container fails', async () => {
        await assert.rejects(expandConfiguration({ custom_maps: [{ general: { fruit_list: [{ inner_template: 'bonus' }] } }] }, 'ana', noTemplates),
            { status: 422, message: /"bonus" is not available there/ })
    })
})
