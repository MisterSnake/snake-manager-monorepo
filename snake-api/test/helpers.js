// The app on an in-memory MongoDB, with authentication replaced: the `x-user` header names the user.
const fs = require('node:fs')
const path = require('node:path')
const { MongoMemoryServer } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const request = require('supertest')

const authPath = require.resolve('../auth')
require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
        requireUser: [(req, res, next) => {
            const sub = req.get('x-user')
            if (!sub) return res.status(401).json({ message: 'No token' })
            req.auth = { sub }
            next()
        }]
    }
}

const app = require('../app')

async function startApi() {
    const server = await MongoMemoryServer.create()
    await mongoose.connect(server.getUri())
    await Promise.all(Object.values(mongoose.models).map(model => model.init()))
    return {
        stop: async () => {
            await mongoose.disconnect()
            await server.stop()
        },
        clear: () => Promise.all(Object.values(mongoose.models).map(model => model.deleteMany({})))
    }
}

// Requests as one user.
function as(user) {
    const call = method => url => request(app)[method](url).set('x-user', user)
    return { get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), delete: call('delete') }
}

async function createTemplate(user, name, template_type, template) {
    const response = await as(user).post('/user-templates').send({ name, template_type, template })
    if (response.status !== 201) throw new Error(`${response.status} ${response.body.message}`)
    return response.body
}

const imageFile = name => fs.readFileSync(path.join(__dirname, 'fixtures/images', name))

// Sends a preview image, as the editor does: another one, or in the place of `version`.
function sendPreviewImage(user, adventure, { file = imageFile('still.webp'), version, ...query } = {}) {
    const url = `/adventures/${adventure}/preview-images`
    return (version === undefined ? as(user).post(url) : as(user).put(`${url}/${version}`)).query({ fingerprint: 'a'.repeat(64), ...query })
        .set('Content-Type', 'application/octet-stream').send(file)
}

async function createAdventure(user, configuration, ready = false) {
    const { body } = await as(user).post('/adventures').send({ name: 'Adventure' })
    if (ready) await sendPreviewImage(user, body._id)
    if (configuration !== undefined) {
        const response = await as(user).patch(`/adventures/${body._id}`).send({ configuration, ready })
        if (response.status !== 200) throw new Error(`${response.status} ${response.body.message}`)
    }
    return body._id
}

module.exports = { startApi, as, createTemplate, createAdventure, imageFile, sendPreviewImage }
