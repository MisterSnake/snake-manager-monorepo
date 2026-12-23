// Turning the templates a template uses into inner templates of it (publication; the editor's conversion of a local
// template follows the same rule, `snake-manager/src/app/variables/flatten-templates.ts`, and both test suites run
// `test/fixtures/flatten-cases.json`).
//
// The container's own inner templates keep their names, and each template brought in keeps its name. An inner
// template of a template brought in that clashes becomes `<its template's name>__<its name>`. A name that still
// clashes gets the suffix " 2", " 3" and so on. Uses are rewritten as `inner_template` uses of the new names.
const { INNER, isRecord, referenceId } = require('./references')
const { innerTemplatesOf } = require('./inner')

/**
 * `container`: `{ template, inner_templates }`. `brought`: the templates it uses, directly or through each other, in
 * order: `{ key, name, kind, info, template, inner_templates }` (`info`, if any: the other keys of its `_editor`, such as a
 * graphic's description and parameters). `useKey`: how they are used, `user_template` (by `key`, their
 * id) or `template` (by `key`, their name).
 * Returns `{ template, inner_templates, renames }`, each rename `{ template, inner, name }`: the name of the template
 * brought in, the inner template's name (null for the template itself) and its new name.
 */
function flattenTemplates(container, brought, useKey) {
    const taken = new Set(innerTemplatesOf(container).map(inner => inner.template_name))
    const claim = name => {
        let candidate = name
        for (let suffix = 2; taken.has(candidate); suffix++) candidate = `${name} ${suffix}`
        taken.add(candidate)
        return candidate
    }
    const renames = []
    const names = new Map()
    for (const template of brought) {
        const name = claim(template.name)
        names.set(template.key, name)
        if (name !== template.name) renames.push({ template: template.name, inner: null, name })
    }
    const innerNames = new Map()
    for (const template of brought) {
        const own = new Map()
        for (const inner of innerTemplatesOf(template)) {
            const name = claim(taken.has(inner.template_name) ? `${template.name}__${inner.template_name}` : inner.template_name)
            own.set(inner.template_name, name)
            if (name !== inner.template_name) renames.push({ template: template.name, inner: inner.template_name, name })
        }
        innerNames.set(template.key, own)
    }

    const rewriteIn = (value, own) => rewriteUses(value, useKey, names, own)
    const innerList = (template, own) => innerTemplatesOf(template).map(inner =>
        ({ ...inner, template_name: own.get(inner.template_name), template_value: rewriteIn(inner.template_value, own) }))
    const sameNames = new Map(innerTemplatesOf(container).map(inner => [inner.template_name, inner.template_name]))
    return {
        template: rewriteIn(container.template, sameNames),
        inner_templates: [
            ...innerList(container, sameNames),
            ...brought.flatMap(template => {
                const own = innerNames.get(template.key)
                return [{
                    template_name: names.get(template.key),
                    ...(typeof template.kind === 'string' && { _editor: { kind: template.kind, ...template.info } }),
                    template_value: rewriteIn(template.template, own)
                }, ...innerList(template, own)]
            })
        ],
        renames
    }
}

// A copy of the value with each use of a template brought in (`useKey`) made an inner template use of its new name,
// and each inner template use renamed with `own`.
function rewriteUses(value, useKey, names, own) {
    if (Array.isArray(value)) return value.map(item => rewriteUses(item, useKey, names, own))
    if (!isRecord(value)) return value
    const result = {}
    for (const [key, item] of Object.entries(value)) {
        const id = key === useKey || key === INNER ? readName(item) : null
        const name = id === null ? undefined : key === INNER ? own.get(id) : names.get(id)
        if (name === undefined) {
            result[key] = rewriteUses(item, useKey, names, own)
        } else {
            result[INNER] = isRecord(item) ? { ...rewriteUses(item, useKey, names, own), template_name: name } : name
        }
    }
    return result
}

function readName(reference) {
    try {
        return referenceId(reference)
    } catch {
        return null
    }
}

module.exports = { flattenTemplates }
