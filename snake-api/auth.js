const { expressjwt: jwt } = require('express-jwt')
const jwksRsa = require('jwks-rsa')

// Auth0 configuration
const domain = process.env.OAUTH_DOMAIN
const audience = process.env.OAUTH_AUDIENCE

// Validates incoming bearer tokens with the tenant's JWKS. The decoded token is exposed as req.auth.
const checkJwt = jwt({
    secret: jwksRsa.expressJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 5,
        jwksUri: `https://${domain}/.well-known/jwks.json`
    }),
    audience,
    issuer: `https://${domain}/`,
    algorithms: ['RS256']
})

// Optional allow-list of Auth0 applications (token `azp` claim), e.g. the editor
// and the game selector. Unset means any client of the tenant is accepted.
const allowedClients = (process.env.OAUTH_ALLOWED_CLIENTS ?? '')
    .split(',').map(c => c.trim()).filter(Boolean)

function checkClient(req, res, next) {
    if (allowedClients.length > 0 && !allowedClients.includes(req.auth?.azp)) {
        const err = new Error('Client application not allowed')
        err.status = 403
        return next(err)
    }
    next()
}

// A valid token (verified signature, issuer, audience) from an allowed client.
const requireUser = [checkJwt, checkClient]

module.exports = { requireUser }
