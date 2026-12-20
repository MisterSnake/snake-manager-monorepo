// What the API says about a public template: never its body, nor anything of the creator's account.
function toSummary(template, userId) {
    const { _id, user_id, user_template_id, template: body, nameKey, creatorKey, __v, ...rest } = template
    const mine = user_id === userId
    return { _id, ...rest, mine, ...(mine && { user_template_id }) }
}

module.exports = { toSummary }
