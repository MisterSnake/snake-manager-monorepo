// The naming rule for turning templates into inner templates. The editor's spec runs the same cases.
const test = require('node:test')
const assert = require('node:assert')
const { flattenTemplates } = require('../templates/flatten')
const cases = require('./fixtures/flatten-cases.json')

for (const { description, use, container, brought, expected } of cases) {
    test(description, () => {
        const before = structuredClone({ container, brought })
        assert.deepStrictEqual(flattenTemplates(container, brought, use), expected)
        assert.deepStrictEqual({ container, brought }, before)
    })
}
