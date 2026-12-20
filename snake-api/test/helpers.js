// The app on an in-memory MongoDB, with authentication replaced: the `x-user` header names the user.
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
    return { get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') }
}

async function createTemplate(user, name, template_type, template) {
    const response = await as(user).post('/user-templates').send({ name, template_type, template })
    if (response.status !== 201) throw new Error(`${response.status} ${response.body.message}`)
    return response.body
}

async function createAdventure(user, configuration, ready = false) {
    const { body } = await as(user).post('/adventures').send({ name: 'Adventure' })
    if (configuration !== undefined) {
        const response = await as(user).patch(`/adventures/${body._id}`).send({ configuration, ready })
        if (response.status !== 200) throw new Error(`${response.status} ${response.body.message}`)
    }
    return body._id
}

module.exports = { startApi, as, createTemplate, createAdventure }
