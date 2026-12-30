const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { GRAPHIC_TYPES, checkGraphic } = require('../templates/graphics')
const samples = require('../scripts/sample-graphics.json')

const color = { red: 200, green: 0, blue: 0 }
const circle = (size = 80, extra = {}) => ({ animation: [{ circle: { size, color }, ...extra }] })
const check = (template, { type = 'graphic_item', inner = [], info = [] } = {}) =>
    checkGraphic({ template_type: type, template, inner_templates: inner, parameter_info: info })
const refused = (pattern, ...args) => assert.throws(() => check(...args), err => {
    assert.strictEqual(err.status, 422)
    assert.match(err.message, pattern)
    return true
})
const inner = (template_name, kind, template_value) => ({ template_name, _editor: { kind }, template_value })
const parameter = (name, default_value) => ({ template_parameter: name, default_value })

test('the copy of the schema is the editor\'s', () => {
    const read = file => JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'))
    assert.deepStrictEqual(read('../templates/snake-engine.schema.json'),
        read('../../snake-manager/src/app/engine/snake-engine.schema.json'))
})

test('there is a sample of each type, and all are accepted', () => {
    assert.deepStrictEqual(samples.map(sample => sample.template_type), GRAPHIC_TYPES)
    for (const sample of samples) assert.deepStrictEqual(checkGraphic(sample), sample.parameter_info)
})

test('self-contained graphics', async t => {
    await t.test('any other template is refused, also inside an inner template', () => {
        for (const use of ['template', 'base_template', 'user_template', 'public_template']) {
            refused(/only its own inner templates/, { animation: [{ [use]: 'x' }] })
        }
        refused(/only its own inner templates/, circle(), { inner: [inner('eye', 'graphic_frame', { user_template: 'x' })] })
        refused(/only its own inner templates/, { ...circle(), define_templates: [] })
        // hidden in the parameters of a use
        refused(/only its own inner templates/, { animation: [{ inner_template: { template_name: 'eye', a: { template: 'x' } } }] })
    })
    await t.test('its own inner templates are accepted, as parts of a graphic', () => {
        check({ animation: [{ inner_template: 'eye' }, { inner_template: { template_name: 'eye', x: 3 } }] },
            { inner: [inner('eye', 'graphic_frame', { circle: { size: 10 } })] })
        refused(/"eye".*must have one of these types/, circle(), { inner: [inner('eye', 'fruit_item', {})] })
        refused(/"eye".*must have one of these types/, circle(), { inner: [{ template_name: 'eye', template_value: {} }] })
    })
})

test('structure check', async t => {
    await t.test('an unknown shape or key and a value out of place are refused, saying where', () => {
        refused(/animation\/0 has "triangle"/, { animation: [{ triangle: { size: 10 } }] })
        refused(/has "colour"/, { animation: [{ circle: { size: 10, colour: color } }] })
        refused(/not a graphic/, { animation: [{ circle: { size: 'big' } }] })
        refused(/not a graphic/, { animation: 'circle' })
        refused(/has "images"/, { ...circle(), images: [] })
    })
    await t.test('beveled blocks and the light of a sphere, with parameters in them', () => {
        const light = { red: 0, green: parameter('green', 200), blue: 0, intensity: parameter('strength', 50) }
        check({ animation: [
            { beveled_block: { size: 100, color: parameter('tone', color), beveled_proportion: parameter('edge', 25), transparency: 10,
                bevel_composition: [{ direction: 'left', lighten: 10 }, { direction: 'up', color: parameter('tone', color), intensity: 40 }] } },
            { sphere: { size: 50, light_colors: [light, '{{map_base_color}}'], softness: 60, degradation_direction: 270, keep_graphic_defaults: true } }
        ] }, { type: 'graphic_wall', info: [{ name: 'tone', label: 'Tone', type: 'color' }, { name: 'edge', label: 'Edge', type: 'number', min: 0, max: 50 }] })
        refused(/has "softness"/, { animation: [{ circle: { size: 10, softness: 40 } }] })
        refused(/not something the game accepts/, { animation: [{ beveled_block: { beveled_proportion: 80 } }] })
        refused(/not something the game accepts/, { animation: [{ beveled_block: { bevel_composition: [{ direction: 'top', lighten: 10 }] } }] })
    })
    await t.test('an inner template is checked with its type', () => {
        refused(/"tone" is not valid/, circle(), { inner: [inner('tone', 'graphic_color', { shade: 3 })] })
        check(circle(), { inner: [inner('tone', 'graphic_color', color), inner('n', 'graphic_value', 4), inner('p', 'graphic_position', { x: 1 })] })
    })
    await t.test('parameters are accepted in any place', () => {
        check(circle(parameter('size', 80)))
        check({ duration: parameter('turns', 3), animation: [{ circle: { size: 10, color: parameter('c', color) }, repeat: parameter('n', 3) }] })
        check({ animation: parameter('frames', []) })
    })
    await t.test('more than 64 KB is refused', () => {
        const frames = count => ({ animation: Array.from({ length: count }, () => circle().animation[0]) })
        check(frames(500))
        refused(/at most 64 KB/, frames(2000))
        refused(/at most 64 KB/, circle(), { inner: [inner('big', 'graphic_frame', { frames: frames(2000).animation })] })
    })
})

test('parameter information', async t => {
    const body = { animation: [{ circle: { size: parameter('size', 80), color: parameter('tone', color) } }] }
    const size = { name: 'size', label: 'Size', type: 'number', min: 20, max: 120, step: 5 }
    const tone = { name: 'tone', label: 'Body color', type: 'color' }
    const wrong = (pattern, entry, of = body) => refused(pattern, of, { info: [entry] })

    await t.test('what matches the graphic is kept, and it can be left out', () => {
        assert.deepStrictEqual(check(body, { info: [size, { ...tone, label: ' Body color ' }] }), [size, tone])
        assert.deepStrictEqual(check(body), [])
    })
    await t.test('a parameter the graphic does not declare is refused', () => {
        wrong(/"width".*no such parameter/, { ...size, name: 'width' })
    })
    await t.test('a default of another type, missing or out of range is refused, wherever it is given', () => {
        wrong(/not a color/, { ...tone, name: 'size' })
        wrong(/not a number/, { name: 'tone', label: 'Tone', type: 'number' })
        wrong(/out of range/, { ...size, max: 60 })
        wrong(/not a number/, size, circle({ template_parameter: 'size' }))
        wrong(/out of range/, size, { animation: [circle(parameter('size', 80)).animation[0], circle(parameter('size', 500)).animation[0]] })
        wrong(/not a color/, tone, { animation: [{ circle: { color: parameter('tone', { red: 300 }) } }] })
    })
    await t.test('the default of a color can be a variable or a formula (spec: Formula as the default of a colour parameter)', () => {
        const starting = value => ({ animation: [{ circle: { color: parameter('tone', value) } }] })
        const map = '{{map_base_color}}'
        const cell = '{{cell_generated_color}}'
        const nested = color => ({ rotate_hue: { color: { darken: { color, quantity: { multiply: ['{{map_current_level}}', 10] } } }, degrees: 30 } })
        for (const value of [map, '{{map_background_base_color}}', nested(map), { bring_closer: { color1: map, color2: { red: 5 } } }]) {
            assert.deepStrictEqual(check(starting(value), { info: [tone] }), [tone])
        }
        for (const value of [cell, nested(cell)]) {
            assert.deepStrictEqual(check(starting(value), { type: 'graphic_wall', info: [tone] }), [tone])
            for (const type of GRAPHIC_TYPES.filter(type => type !== 'graphic_wall')) {
                refused(/Only the graphic of a wall/, starting(value), { type, info: [tone] })
            }
        }
        for (const value of ['red', '{{map_current_level}}', { gradient: [map, map] }, { options: [map] }, { darken: 5 }, { darken: { color: map, quantity: 150 } },
            { darken: { color: map, quantity: { sen: 5 } } }, { darken: { color: { random_similar_color: { color: map } } } }]) {
            refused(/not a color/, starting(value), { type: 'graphic_wall', info: [tone] })
        }
    })
    await t.test('the generated colour is refused outside a wall wherever it is', () => {
        const colored = color => ({ animation: [{ circle: { size: 5, color } }] })
        const part = inner('part', 'graphic_color', '{{ cell_generated_color }}')
        refused(/Only the graphic of a wall/, colored('{{cell_generated_color}}'))
        refused(/Only the graphic of a wall/, colored({ inner_template: 'part' }), { inner: [part] })
        assert.deepStrictEqual(check(colored({ inner_template: 'part' }), { type: 'graphic_wall', inner: [part] }), [])
    })
    await t.test('unreadable information is refused', () => {
        refused(/must be a list/, body, { info: {} })
        refused(/needs its name/, body, { info: [{ label: 'x' }] })
        refused(/given twice/, body, { info: [size, size] })
        wrong(/label/, { ...size, label: ' ' })
        wrong(/type must be/, { ...size, type: 'text' })
        wrong(/"min" does not apply/, { ...tone, min: 1 })
        wrong(/"hint" does not apply/, { ...size, hint: 'x' })
        wrong(/must be numbers/, { ...size, min: '20' })
        wrong(/min is greater/, { ...size, min: 200 })
        wrong(/step/, { ...size, step: 0 })
    })
})
