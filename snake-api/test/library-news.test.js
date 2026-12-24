const test = require('node:test')
const assert = require('node:assert')
const { startApi, as } = require('./helpers')
const GraphicGeneration = require('../models/graphicGeneration')
const samples = require('../scripts/sample-graphics.json')

const [HEAD, BODY, ITEM] = samples
const ana = as('ana')
const news = async (user = ana) => (await user.get('/library-news')).body
const read = (list, until) => ana.post(`/library-news/${list}/read`).send({ until })
const later = () => new Promise(resolve => setTimeout(resolve, 3))
const template = async (name, user = ana) => { await later(); return (await user.post('/user-templates').send({ ...ITEM, name })).body }
let ids = 0
async function ready(...graphics) {
    await later()
    const now = new Date()
    return GraphicGeneration.create({
        userId: 'ana', request_ids: [`r${++ids}`], types: graphics.map(graphic => graphic.template_type), animated: true, status: 'ready',
        graphics, started_at: now, ready_at: now
    })
}

test('library news', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)

    await t.test('nothing the user already had is new', async () => {
        await template('A')
        await ready(ITEM)
        assert.deepStrictEqual(await news(), { unused_graphics: 0, user_templates: 0 })
        // also when a list is read before asking
        await api.clear()
        await template('A')
        assert.deepStrictEqual((await read('user_templates', '2020-01-01T00:00:00Z')).body, { unused_graphics: 0, user_templates: 0 })
    })

    await t.test('the first requests of a user can arrive together', async () => {
        const all = await Promise.all(Array.from({ length: 6 }, () => ana.get('/library-news')))
        assert.deepStrictEqual(all.map(response => response.status), Array(6).fill(200))
    })

    await t.test('new graphics count until the list is opened, a snake as two', async () => {
        await news()
        await ready(ITEM)
        const { ready_at } = await ready(HEAD, BODY)
        await GraphicGeneration.create({ userId: 'ana', request_ids: ['x'], types: ['graphic_item'], animated: true, status: 'failed', started_at: new Date() })
        assert.deepStrictEqual(await news(), { unused_graphics: 3, user_templates: 0 })
        assert.deepStrictEqual(await news(as('ben')), { unused_graphics: 0, user_templates: 0 })
        assert.strictEqual((await read('unused_graphics', ready_at.toISOString())).body.unused_graphics, 0)
        assert.strictEqual((await news()).unused_graphics, 0)
    })

    await t.test('a new graphic that is discarded no longer counts', async () => {
        await news()
        await ready(ITEM)
        const { _id } = await ready(ITEM)
        await ana.delete(`/graphic-generations/${_id}`)
        assert.strictEqual((await news()).unused_graphics, 1)
    })

    await t.test('what arrives while a list is being read is still new, and the date never goes back', async () => {
        await news()
        const listed = await ready(ITEM)
        await ready(ITEM)
        assert.strictEqual((await read('unused_graphics', listed.ready_at.toISOString())).body.unused_graphics, 1)
        assert.strictEqual((await read('unused_graphics', '2020-01-01T00:00:00Z')).body.unused_graphics, 1)
        // nor can it hide what is still to come
        assert.strictEqual((await read('unused_graphics', '2100-01-01T00:00:00Z')).body.unused_graphics, 0)
        await ready(ITEM)
        assert.strictEqual((await news()).unused_graphics, 1)
    })

    await t.test('new templates count, and editing one does not', async () => {
        const old = await template('Old')
        await news()
        await ana.patch(`/user-templates/${old._id}`).send({ description: 'x' })
        assert.strictEqual((await news()).user_templates, 0)
        const { creation_date } = await template('New')
        assert.strictEqual((await news()).user_templates, 1)
        assert.strictEqual((await read('user_templates', creation_date)).body.user_templates, 0)
    })

    await t.test('requests that are not valid are refused', async () => {
        assert.strictEqual((await read('other', new Date().toISOString())).status, 404)
        assert.strictEqual((await read('toString', new Date().toISOString())).status, 404)
        for (const until of [undefined, 5, 'yesterday']) assert.strictEqual((await read('user_templates', until)).status, 400)
    })
})
