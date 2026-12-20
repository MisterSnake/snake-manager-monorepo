const test = require('node:test')
const assert = require('node:assert')
const { expandConfiguration } = require('../templates/expand')

const stored = {
    u1: { name: 'Gold', template: { x: 1, fail: { user_template: 'u2' } } },
    u2: { name: 'Safe', template: [{ retry: 1 }] },
    a: { name: 'A', template: { fail: { user_template: 'b' } } },
    b: { name: 'B', template: { fail: { user_template: 'a' } } }
}
const owners = []
const loader = async (ids, ownerId) => {
    owners.push(ownerId)
    return new Map(ids.filter(id => ownerId === 'ana' && stored[id]).map(id => [id, stored[id]]))
}
const local = { template_name: 'local', template_value: { x: 9 }, _editor: { kind: 'fruit_item' } }
const map = list => ({
    name: 'One',
    _editor: { id: 'm1' },
    template_dependency_list: [{ kind: 'user', id: 'u1', name: 'Gold' }],
    general: { define_templates: [local], fruit_list: list }
})

test('references become uses of local definitions in the global general section', async () => {
    const configuration = {
        general_configurations: { _editor: { id: 'g' }, template_dependency_list: [], general: { define_templates: local } },
        custom_maps: [map([{ user_template: 'u1', x: 4 }, { user_template: { template_name: 'u1', n: 2 }, t_repeat: 3 }, { template: 'local' }])]
    }
    const before = structuredClone(configuration)
    const expanded = await expandConfiguration(configuration, 'ana', loader)
    assert.deepStrictEqual(configuration, before)
    assert.deepStrictEqual(expanded.custom_maps[0], {
        name: 'One',
        general: {
            define_templates: [local],
            fruit_list: [{ template: '__ut_u1', x: 4 }, { template: { template_name: '__ut_u1', n: 2 }, t_repeat: 3 }, { template: 'local' }]
        }
    })
    assert.deepStrictEqual(expanded.general_configurations, {
        general: {
            define_templates: [local,
                { template_name: '__ut_u1', template_value: { x: 1, fail: { template: '__ut_u2' } } },
                { template_name: '__ut_u2', template_value: [{ retry: 1 }] }]
        }
    })
    assert.doesNotMatch(JSON.stringify(expanded), /user_template|template_dependency_list/)
})

test('a shuffled list stays unresolved', async () => {
    const expanded = await expandConfiguration(
        { custom_maps: [map({ t_random_order: [{ user_template: 'u2' }, { x: 1 }] })] }, 'ana', loader)
    assert.deepStrictEqual(expanded.custom_maps[0].general.fruit_list, { t_random_order: [{ template: '__ut_u2' }, { x: 1 }] })
    assert.strictEqual(expanded.general_configurations.general.define_templates.length, 1)
})

test('without references nothing is added', async () => {
    assert.deepStrictEqual(await expandConfiguration({ custom_maps: [{ name: 'a' }] }, 'ana', loader), { custom_maps: [{ name: 'a' }] })
    assert.strictEqual(await expandConfiguration('{ "a": 1, // old\n }', 'ana', loader), '{ "a": 1, // old\n }')
})

test('only the author\'s templates are used, and a missing one is named', async () => {
    const configuration = { custom_maps: [{ general: { fruit_list: [{ user_template: 'u2' }] } }] }
    await expandConfiguration(configuration, 'ana', loader)
    assert.strictEqual(owners.at(-1), 'ana')
    await assert.rejects(expandConfiguration(configuration, 'ben', loader), { status: 422, message: /"u2"/ })
    await assert.rejects(expandConfiguration({ a: { user_template: 'zz' } }, 'ana', loader), { status: 422, message: /"zz"/ })
})

test('templates that refer to each other in a cycle fail', async () => {
    await assert.rejects(expandConfiguration({ a: { user_template: 'a' } }, 'ana', loader), { status: 422, message: /cycle/ })
})
