// What the API says about a public template: never its body nor those of its inner templates (only their names and
// types), nor anything of the creator's account.
function toSummary(template, userId) {
    const { _id, user_id, user_template_id, template: body, inner_templates, nameKey, creatorKey, __v, ...rest } = template
    const mine = user_id === userId
    return {
        _id,
        ...rest,
        inner_templates: (inner_templates ?? []).map(inner => ({
            template_name: inner.template_name,
            kind: typeof inner._editor?.kind === 'string' ? inner._editor.kind : null
        })),
        mine,
        ...(mine && { user_template_id })
    }
}

module.exports = { toSummary }
