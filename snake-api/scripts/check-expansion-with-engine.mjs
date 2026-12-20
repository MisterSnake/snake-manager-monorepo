// Checks by hand that an engine build resolves an expanded configuration as it resolves local templates.
// Not part of CI: the engine is not in this repository.
// Usage: node scripts/check-expansion-with-engine.mjs <path to snake-engine.js>
import assert from 'node:assert'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const { expandConfiguration } = createRequire(import.meta.url)('../templates/expand')

const enginePath = process.argv[2]
if (!enginePath) {
    console.error('Usage: node scripts/check-expansion-with-engine.mjs <path to snake-engine.js>')
    process.exit(1)
}
const { resolverConfiguracion, VERSION_API } = await import(pathToFileURL(resolve(enginePath)))

const item = { x: 1, y: 2, on_eat: { add_score: { template_parameter: 'score', default_value: 10 } } }
const safe = [{ retry: 3 }]
const templates = {
    gold: { name: 'Gold', template: { ...item, fail: { user_template: 'safe' } } },
    safe: { name: 'Safe', template: safe }
}
const loader = async ids => new Map(ids.filter(id => templates[id]).map(id => [id, templates[id]]))

const list = use => [
    use({ x: 4 }, { score: 25 }),
    use({}, {}),
    { x: 7, y: 7 }
]
const user = {
    custom_maps: [{
        name: 'One',
        _editor: { id: 'm1' },
        general: { fruit_list: list((overrides, parameters) =>
            ({ user_template: { template_name: 'gold', ...parameters }, ...overrides })) }
    }]
}
const local = {
    general_configurations: { general: { define_templates: [
        { template_name: 'gold', template_value: { ...item, fail: { template: 'safe' } } },
        { template_name: 'safe', template_value: safe }
    ] } },
    custom_maps: [{
        name: 'One',
        general: { fruit_list: list((overrides, parameters) =>
            ({ template: { template_name: 'gold', ...parameters }, ...overrides })) }
    }]
}

const expanded = await expandConfiguration(user, 'owner', loader)
for (const dispositivo of ['desktop', 'mobile']) {
    const options = { mapa: 1, dispositivo }
    assert.deepStrictEqual(resolverConfiguracion(expanded, options), resolverConfiguracion(local, options))
}
const [first, second] = resolverConfiguracion(expanded, { mapa: 1 }).custom_map.general.fruit_list
assert.strictEqual(first.x, 4)
assert.strictEqual(first.on_eat.add_score, 25)
assert.strictEqual(second.on_eat.add_score, 10)
assert.deepStrictEqual(first.fail, safe)

const shuffled = await expandConfiguration(
    { custom_maps: [{ general: { fruit_list: { t_random_order: [{ user_template: 'safe' }, { x: 1 }] } } }] }, 'owner', loader)
assert.ok(shuffled.custom_maps[0].general.fruit_list.t_random_order, 't_random_order is left for the engine')

console.log(`OK: the engine (API ${VERSION_API}) resolves the expansion as it resolves local templates`)
