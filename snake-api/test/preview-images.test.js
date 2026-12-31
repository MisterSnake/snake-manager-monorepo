const test = require('node:test')
const assert = require('node:assert')
const request = require('supertest')
const { startApi, as, createAdventure, createTemplate, imageFile, sendPreviewImage } = require('./helpers')
const app = require('../app')
const Adventure = require('../models/adventure')
const AdventurePreview = require('../models/adventurePreview')

test('preview images', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(api.clear)
    const ana = as('ana')
    const ben = as('ben')
    const url = (id, version, action) => ['/adventures', id, 'preview-images', version, action].filter(Boolean).join('/')
    const stored = async id => (await ana.get(`/adventures/${id}?view=stored`)).body
    const versions = async id => ((await stored(id)).previews ?? []).map(({ version }) => version)
    /** Adds one and gives its version. */
    const add = async (id, options) => {
        const response = await sendPreviewImage('ana', id, options)
        assert.strictEqual(response.status, 200, response.body.message)
        return response.body.previews.at(-1).version
    }
    const addSome = async (id, count) => {
        for (let i = 0; i < count; i++) await add(id)
        return versions(id)
    }
    /** The images stored are the ones in the lists, no more. */
    const noneLost = async () => {
        const listed = (await Adventure.find()).flatMap(({ previews }) => (previews ?? []).map(({ version }) => version))
        assert.deepStrictEqual((await AdventurePreview.find()).map(({ _id }) => _id).sort(), listed.sort())
    }

    await t.test('adds images at the end and gives them back as they were (spec: Adding images)', async () => {
        const id = await createAdventure('ana')
        const added = [await add(id), await add(id, { file: imageFile('still.jpg') }), await add(id)]
        assert.deepStrictEqual(await versions(id), added)
        for (const [version, name, type] of [[added[0], 'still.webp', 'image/webp'], [added[1], 'still.jpg', 'image/jpeg']]) {
            const image = await ana.get(url(id, version))
            assert.deepStrictEqual([image.headers['content-type'], image.headers['x-content-type-options'], image.headers['cache-control']],
                [type, 'nosniff', 'private, max-age=31536000, immutable'])
            assert.ok(image.body.equals(imageFile(name)))
        }
    })

    await t.test('has at most 5, also with requests at the same time (spec: Limit)', async () => {
        const id = await createAdventure('ana')
        const before = await addSome(id, 3)
        const responses = await Promise.all(Array.from({ length: 6 }, () => sendPreviewImage('ana', id)))
        assert.deepStrictEqual(responses.map(({ status }) => status).sort(), [200, 200, 409, 409, 409, 409])
        assert.strictEqual(responses.find(({ status }) => status === 409).body.code, 'preview_images_full')
        const after = await versions(id)
        assert.deepStrictEqual([after.length, after.slice(0, 3)], [5, before])
        await noneLost()
        // a full one can still be renewed
        assert.strictEqual((await sendPreviewImage('ana', id, { version: after[4] })).status, 200)
    })

    await t.test('replaces one in its place (spec: Generating one again)', async () => {
        const id = await createAdventure('ana')
        const [first, second, third] = await addSome(id, 3)
        const { previews } = (await sendPreviewImage('ana', id, { version: second, file: imageFile('still.jpg'), map_id: 'm1' })).body
        assert.deepStrictEqual([previews[0].version, previews[2].version, previews[1].map_id], [first, third, 'm1'])
        assert.notStrictEqual(previews[1].version, second)
        assert.strictEqual((await ana.get(url(id, second))).status, 404)
        assert.strictEqual((await ana.get(url(id, previews[1].version))).headers['content-type'], 'image/jpeg')
        assert.strictEqual((await sendPreviewImage('ana', id, { version: second })).status, 404)
        await noneLost()
    })

    await t.test('uses another one as the cover (spec: Another cover)', async () => {
        const id = await createAdventure('ana')
        const [first, second, third] = await addSome(id, 3)
        const { body } = await ana.post(url(id, third, 'cover'))
        assert.deepStrictEqual(body.previews.map(({ version }) => version), [third, first, second])
        assert.deepStrictEqual((await stored(id)).previews, body.previews)
        assert.deepStrictEqual((await ana.get('/adventures/mine')).body[0].preview_versions, [third, first, second])
        assert.strictEqual((await ana.post(url(id, '$previews', 'cover'))).status, 404)
    })

    await t.test('deletes one; the next is the cover (spec: Deleting one)', async () => {
        const id = await createAdventure('ana')
        const [first, second] = await addSome(id, 2)
        assert.deepStrictEqual((await ana.delete(url(id, first))).body.previews.map(({ version }) => version), [second])
        assert.strictEqual((await ana.delete(url(id, first))).status, 404)
        assert.deepStrictEqual((await ana.delete(url(id, second))).body, { previews: [] })
        await noneLost()
        assert.strictEqual((await ana.patch(`/adventures/${id}`).send({ ready: true })).body.code, 'preview_image_required')
    })

    await t.test('a published adventure keeps one (spec: Only image of a published adventure)', async () => {
        const id = await createAdventure('ana', {}, true)
        await add(id)
        const responses = await Promise.all((await versions(id)).map(version => ana.delete(url(id, version))))
        assert.deepStrictEqual(responses.map(({ status }) => status).sort(), [200, 409])
        const [last] = await versions(id)
        assert.strictEqual((await ana.delete(url(id, last))).body.code, 'preview_image_required')
        assert.strictEqual((await ben.get(url(id, last))).status, 200)
        assert.strictEqual((await sendPreviewImage('ana', id, { version: last })).status, 200)
        await noneLost()
    })

    await t.test('refuses another file, whatever its declared type, and stores nothing (spec: Accepted files)', async () => {
        const id = await createAdventure('ana')
        const version = await add(id)
        const files = [...['still.png', 'small.webp', 'animated.webp'].map(name => [imageFile(name), 422]),
            [Buffer.from('some text'), 422], [Buffer.alloc(100 * 1024 + 1), 413]]
        for (const [file, status] of files) {
            assert.strictEqual((await sendPreviewImage('ana', id, { file }).set('Content-Type', 'image/webp')).status, status)
            assert.strictEqual((await sendPreviewImage('ana', id, { file, version }).set('Content-Type', 'image/webp')).status, status)
        }
        assert.strictEqual((await ana.post(url(id)).query({ fingerprint: 'a'.repeat(64) })).status, 422)
        assert.deepStrictEqual(await versions(id), [version])
        await noneLost()
    })

    await t.test('accepts one of exactly 100 KB', async () => {
        const id = await createAdventure('ana')
        // comment segments fill a JPEG up to the limit
        const file = imageFile('still.jpg')
        const segment = length => {
            const bytes = Buffer.alloc(length)
            bytes.writeUInt16BE(0xfffe, 0)
            bytes.writeUInt16BE(length - 2, 2)
            return bytes
        }
        const full = Buffer.concat([file.subarray(0, 2), segment(50000), segment(100 * 1024 - file.length - 50000), file.subarray(2)])
        assert.strictEqual(full.length, 100 * 1024)
        await add(id, { file: full })
    })

    await t.test('keeps which map each is of, and checks the query', async () => {
        const id = await createAdventure('ana')
        const fingerprint = 'b'.repeat(64)
        for (const map of [{ map_id: 'm1' }, { map_index: 2 }, {}]) await add(id, { ...map, fingerprint })
        assert.deepStrictEqual((await stored(id)).previews.map(({ version, ...rest }) => rest),
            [{ map_id: 'm1', fingerprint }, { map_index: 2, fingerprint }, { fingerprint }])
        for (const query of [{ map_id: 'm1', map_index: 1 }, { map_index: -1 }, { map_index: 'x' }, { map_id: '' }, { fingerprint: 'x' }]) {
            assert.strictEqual((await sendPreviewImage('ana', id, query)).status, 400, JSON.stringify(query))
        }
    })

    await t.test('only the author changes them (spec: Replacing another author\'s image)', async () => {
        const id = await createAdventure('ana', {}, true)
        const [version] = await versions(id)
        const refused = [sendPreviewImage('ben', id), sendPreviewImage('ben', id, { version }), ben.post(url(id, version, 'cover')), ben.delete(url(id, version))]
        assert.deepStrictEqual((await Promise.all(refused)).map(({ status }) => status), [403, 403, 403, 403])
        assert.strictEqual((await request(app).post(url(id)).send('x')).status, 401)
        assert.deepStrictEqual(await versions(id), [version])
    })

    await t.test('one adventure does not reach the images of another', async () => {
        const [one, other] = [await createAdventure('ana'), await createAdventure('ana')]
        const version = await add(one)
        const responses = await Promise.all([ana.get(url(other, version)), ana.delete(url(other, version)), sendPreviewImage('ana', other, { version })])
        assert.deepStrictEqual(responses.map(({ status }) => status), [404, 404, 404])
        assert.strictEqual((await ana.get(url(one, version))).status, 200)
    })

    await t.test('a save of the configuration at the same time loses nothing', async () => {
        for (let i = 0; i < 10; i++) {
            // the first image too, when the adventure has no list yet
            const id = await createAdventure('ana', { custom_maps: [] })
            const configuration = { custom_maps: [{ name: `Map ${i}` }] }
            const [version, save] = await Promise.all([add(id), ana.patch(`/adventures/${id}`).send({ configuration, description: `Text ${i}` })])
            assert.strictEqual(save.status, 200)
            const adventure = await stored(id)
            assert.deepStrictEqual([adventure.previews[0].version, adventure.configuration, adventure.description], [version, configuration, `Text ${i}`])
        }
    })

    await t.test('a save of an adventure read before its first image keeps the image', async () => {
        const id = await createAdventure('ana')
        const read = await Adventure.findById(id)
        const version = await add(id)
        read.description = 'New'
        await read.save()
        assert.deepStrictEqual(await versions(id), [version])
    })

    await t.test('an adventure deleted meanwhile leaves no image', async () => {
        const id = await createAdventure('ana')
        const create = AdventurePreview.create
        t.mock.method(AdventurePreview, 'create', async function (...args) {
            await Adventure.deleteOne({ _id: id })
            return create.apply(this, args)
        }, { times: 1 })
        assert.strictEqual((await sendPreviewImage('ana', id)).status, 404)
        assert.strictEqual(await AdventurePreview.countDocuments(), 0)
    })

    await t.test('who can see them (spec: Who can see an image)', async () => {
        const id = await createAdventure('ana', {})
        const [, version] = await addSome(id, 2)
        assert.strictEqual((await ana.get(url(id, version))).status, 200)
        const draft = await ben.get(url(id, version))
        const unknown = await ben.get(url('0123456789abcdef01234567', version))
        assert.deepStrictEqual([draft.status, draft.body], [404, unknown.body])
        assert.deepStrictEqual([(await ana.get(url('nothing', version))).status, (await ana.get(url(id, 'nothing'))).status], [404, 404])
        await ana.patch(`/adventures/${id}`).send({ ready: true })
        assert.strictEqual((await ben.get(url(id, version))).status, 200)
        assert.strictEqual((await request(app).get(url(id, version))).status, 401)
    })

    await t.test('the lists have the versions and nothing else, and `previews` is only the owner\'s', async () => {
        const id = await createAdventure('ana', {}, true)
        await add(id)
        const expected = await versions(id)
        for (const [item] of [(await ana.get('/adventures/mine')).body, (await ben.get('/adventures')).body.items]) {
            assert.deepStrictEqual(Object.keys(item).sort(), ['_id', 'date', 'name', 'preview_versions', 'ready'])
            assert.deepStrictEqual(item.preview_versions, expected)
        }
        assert.strictEqual((await ben.get(`/adventures/${id}`)).body.previews, undefined)
        assert.strictEqual((await ana.get(`/adventures/${id}`)).body.previews.length, 2)
        await createAdventure('carl')
        assert.deepStrictEqual((await as('carl').get('/adventures/mine')).body[0].preview_versions, [])
    })

    await t.test('they are deleted with their adventure', async () => {
        const [id, other] = [await createAdventure('ana', {}, true), await createAdventure('ana', {}, true)]
        await add(id)
        assert.strictEqual((await ben.delete(`/adventures/${id}`)).status, 403)
        assert.strictEqual(await AdventurePreview.countDocuments(), 3)
        assert.strictEqual((await ana.delete(`/adventures/${id}`)).status, 200)
        assert.deepStrictEqual((await AdventurePreview.find()).map(({ adventure_id }) => String(adventure_id)), [other])
    })

    await t.test('a draft without an image is not published, and nothing of the request is saved (spec: Image required to publish)', async () => {
        const id = await createAdventure('ana', { custom_maps: [] })
        const { _id: template } = await createTemplate('ana', 'Gold', 'fruit_item', {})
        const change = { name: 'New', description: 'New', ready: true, configuration: { custom_maps: [{ general: { fruit_list: [{ user_template: template }] } }] } }
        const before = await stored(id)
        const refused = await ana.patch(`/adventures/${id}`).send(change)
        assert.deepStrictEqual([refused.status, refused.body.code], [409, 'preview_image_required'])
        assert.deepStrictEqual(await stored(id), before)
        assert.strictEqual((await ana.patch(`/adventures/${id}`).send({ ready: 'true' })).status, 409)
        await add(id)
        const accepted = await ana.patch(`/adventures/${id}`).send(change)
        assert.deepStrictEqual([accepted.status, accepted.body.ready, accepted.body.name], [200, true, 'New'])
    })

    await t.test('one published before images existed is saved, but not published again without one', async () => {
        const { _id: id } = await Adventure.create({ name: 'Old', userId: 'ana', ready: true })
        const saved = await ana.patch(`/adventures/${id}`).send({ description: 'New', ready: true })
        assert.deepStrictEqual([saved.status, saved.body.description, saved.body.ready], [200, 'New', true])
        assert.strictEqual((await ana.patch(`/adventures/${id}`).send({ ready: false })).status, 200)
        assert.strictEqual((await ana.patch(`/adventures/${id}`).send({ ready: true })).body.code, 'preview_image_required')
    })
})
