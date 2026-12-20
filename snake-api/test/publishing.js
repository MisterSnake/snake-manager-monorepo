// Steps shared by the public template tests.
const assert = require('node:assert')
const { as, createTemplate } = require('./helpers')

async function creator(user, creator_name) {
    const response = await as(user).post('/creator-profile').send({ creator_name })
    assert.strictEqual(response.status, 201, response.body.message)
}

// Publishes a user template with its saved body, or with `body` as the editor consolidated it.
async function publish(user, id, extra = {}) {
    const { body: template } = await as(user).get(`/user-templates/${id}`)
    return as(user).post(`/user-templates/${id}/publish`).send({
        body: template.template,
        source_hash: template.template_hash,
        ...(template.public_name === '' && { public_name: template.name }),
        ...extra
    })
}

async function published(user, name, type, body) {
    const template = await createTemplate(user, name, type, body)
    const response = await publish(user, template._id)
    assert.strictEqual(response.status, 201, response.body.message)
    return { userTemplateId: template._id, id: response.body.public_template._id }
}

async function saveBody(user, id, template) {
    const response = await as(user).patch(`/user-templates/${id}`).send({ template })
    assert.strictEqual(response.status, 200, response.body.message)
    return response.body
}

async function setState(user, id, state) {
    const response = await as(user).patch(`/public-templates/${id}/state`).send({ state })
    assert.strictEqual(response.status, 200, response.body.message)
}

module.exports = { creator, publish, published, saveBody, setState }
