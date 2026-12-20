// Checks by hand that an engine build still consolidates templates for publishing. Run it after each engine release.
// Not part of CI: the engine is not in this repository.
// Usage: node scripts/check-consolidation-with-engine.mjs <path to snake-engine.js>
import assert from 'node:assert'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const enginePath = process.argv[2]
if (!enginePath) {
    console.error('Usage: node scripts/check-consolidation-with-engine.mjs <path to snake-engine.js>')
    process.exit(1)
}
const bundle = await build({
    entryPoints: [fileURLToPath(new URL('../src/app/publish/consolidate.ts', import.meta.url))],
    bundle: true, format: 'esm', write: false
})
const { consolidate, loadUsedTemplates } = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`)
const { resolverConfiguracion, VERSION_API } = await import(pathToFileURL(resolve(enginePath)))

const own = (name, more = { default_value: 10 }) => ({ template_parameter: name, ...more })
const library = {
    safe: [{ retry: own('tries', { default_value: 3 }) }],
    base: { on_eat: { add_score: own('score', { default_value: 1 }) } },
    middle: { user_template: { template_name: 'base', score: own('inner', { default_value: 2 }) }, x: 4 },
    mixed: { t_repeat: 2, x: 1 }
}
const run = async (type, body) => {
    const used = await loadUsedTemplates(body, async ids => ids.map(id => ({ _id: id, template: library[id] })))
    return consolidate(type, body, used, resolverConfiguracion)
}

// an own parameter next to an inlined template
assert.deepStrictEqual(await run('fruit_item', { x: own('col'), fail: { user_template: 'safe' } }),
    { x: own('col'), fail: [{ retry: 3 }] })
// an own parameter passed into the inlined template
assert.deepStrictEqual(await run('fruit_item', { user_template: { template_name: 'base', score: own('points') } }),
    { on_eat: { add_score: own('points') } })
// an optional own parameter
assert.deepStrictEqual(await run('fruit_item', { x: own('col', { optional_parameter: true }), fail: { user_template: 'safe' } }),
    { x: own('col', { optional_parameter: true }), fail: [{ retry: 3 }] })
// a Fruit template using a user strategy list with one value set
assert.deepStrictEqual(await run('fruit_item',
    { on_eat: { add_score: own('points') }, fail: { user_template: { template_name: 'safe', tries: 7 } } }),
    { on_eat: { add_score: own('points') }, fail: [{ retry: 7 }] })
// a chain of two user templates, keeping the outer parameter
assert.deepStrictEqual(await run('fruit_item', { user_template: { template_name: 'middle' }, y: own('row') }),
    { on_eat: { add_score: 2 }, x: 4, y: own('row') })
// repetition, shuffling and public references are left as written
assert.deepStrictEqual(await run('fruit_item', { user_template: 'mixed', fail: { public_template: 'p1' } }),
    { t_repeat: 2, x: 1, fail: { public_template: 'p1' } })
assert.deepStrictEqual(await run('fail_strategy_list', { t_random_order: [{ user_template: 'safe' }, { retry: 1 }] }),
    { t_random_order: [[{ retry: 3 }], { retry: 1 }] })
assert.deepStrictEqual(await run('fail_strategy_list', { user_template: 'safe' }), [{ retry: 3 }])

console.log(`OK: the engine (API ${VERSION_API}) consolidates templates`)
