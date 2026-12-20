const test = require('node:test')
const assert = require('node:assert')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const mongoose = require('mongoose')
const { startApi, as } = require('./helpers')
const { creator, publish, published, saveBody, setState } = require('./publishing')

test('public templates', async t => {
    const api = await startApi()
    t.after(api.stop)
    t.beforeEach(async () => {
        await api.clear()
        await creator('ana', 'Ana')
        await creator('ben', 'Ben')
    })
    const ana = as('ana')
    const names = response => response.body.items.map(item => `${item.template_name} ${item.template_version}`)

    async function golden() {
        const first = await published('ana', 'Golden fruit', 'fruit_item', { x: 1 })
        await saveBody('ana', first.userTemplateId, { x: 2 })
        const second = (await publish('ana', first.userTemplateId)).body.public_template._id
        return { first: first.id, second, userTemplateId: first.userTemplateId }
    }

    await t.test('the list filters by creator, type, name, version, mine and latest', async () => {
        await golden()
        await published('ben', 'Safe', 'fail_strategy_list', [])
        const list = async query => names(await ana.get(`/public-templates${query}`))
        assert.deepStrictEqual(await list(''), ['Golden fruit 2', 'Golden fruit 1', 'Safe 1'])
        assert.deepStrictEqual(await list('?latest=true'), ['Golden fruit 2', 'Safe 1'])
        assert.deepStrictEqual(await list('?mine=true'), ['Golden fruit 2', 'Golden fruit 1'])
        assert.deepStrictEqual(await list('?creator=be'), ['Safe 1'])
        assert.deepStrictEqual(await list('?type=fruit_item&version=1'), ['Golden fruit 1'])
        assert.deepStrictEqual(await list('?q=SAF'), ['Safe 1'])
        const page = (await ana.get('/public-templates?limit=2&page=2')).body
        assert.deepStrictEqual([page.total, page.totalPages, page.items.length], [3, 2, 1])
        assert.strictEqual((await ana.get('/public-templates?type=nope')).status, 400)
    })

    await t.test('no response holds a body or anything of the account', async () => {
        const { first, userTemplateId } = await golden()
        const ben = as('ben')
        const responses = [
            await ben.get('/public-templates'),
            await ben.get('/public-templates?latest=true'),
            await ben.get(`/public-templates/${first}`),
            await ben.get(`/public-templates/${first}/alternatives`)
        ]
        for (const response of responses) {
            assert.strictEqual(response.status, 200)
            const text = JSON.stringify(response.body)
            assert.doesNotMatch(text, /"template":|user_id|userId|user_template_id|"ana"|email/)
            assert.match(text, /"creator_name":"Ana"/)
        }
        assert.strictEqual(responses[2].body.mine, false)
        assert.strictEqual((await ana.get(`/public-templates/${first}`)).body.user_template_id, userTemplateId)
    })

    await t.test('only the creator disables a version, which the list then hides', async () => {
        const { first, second, userTemplateId } = await golden()
        const other = await as('ben').patch(`/public-templates/${second}/state`).send({ state: 'disabled' })
        assert.strictEqual(other.status, 403)
        assert.strictEqual((await ana.patch(`/public-templates/${second}/state`).send({ state: 'removed' })).status, 400)
        await setState('ana', second, 'disabled')
        assert.deepStrictEqual(names(await ana.get('/public-templates?latest=true')), ['Golden fruit 1'])
        assert.strictEqual((await ana.get(`/public-templates/${second}`)).body.state, 'disabled')
        assert.deepStrictEqual((await ana.get(`/public-templates/${first}/alternatives`)).body, [])
        const versions = (await ana.get(`/user-templates/${userTemplateId}/versions`)).body
        assert.deepStrictEqual(versions.map(v => v.state), ['disabled', 'available'])
        assert.deepStrictEqual(names(await ana.get('/public-templates?mine=true&latest=true&disabled=true')), ['Golden fruit 2'])
        // nobody else's disabled ones are listed, with or without asking
        assert.deepStrictEqual(names(await ana.get('/public-templates?latest=true&disabled=true')), ['Golden fruit 1'])
        assert.deepStrictEqual(names(await as('ben').get('/public-templates?mine=true&disabled=true')), [])
        await setState('ana', second, 'available')
    })

    await t.test('moderation: the script removes a template, which the creator cannot restore', async () => {
        const { second } = await golden()
        const { host, port, name } = mongoose.connection
        const script = args => execFileSync(process.execPath,
            [path.join(__dirname, '../scripts/set-public-template-state.js'), second, ...args],
            { env: { ...process.env, DATABASE_URL: `mongodb://${host}:${port}/${name}` }, encoding: 'utf8' })

        assert.match(script(['removed', '--dry-run']), /dry run/)
        assert.strictEqual((await ana.get(`/public-templates/${second}`)).status, 200)
        script(['removed'])
        const gone = await ana.get(`/public-templates/${second}`)
        assert.strictEqual(gone.status, 410)
        assert.strictEqual(gone.body.template_name, 'Golden fruit')
        assert.strictEqual((await ana.patch(`/public-templates/${second}/state`).send({ state: 'available' })).status, 409)
        assert.deepStrictEqual(names(await ana.get('/public-templates')), ['Golden fruit 1'])
    })
})
