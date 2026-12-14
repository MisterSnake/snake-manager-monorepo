require('dotenv').config({ quiet: true })
const express = require('express')
const router = express.Router()
const Adventure = require('../models/adventure')
const { expressjwt: jwt } = require("express-jwt");
const jwksRsa = require("jwks-rsa");
const util = require('util')


// Set up Auth0 configuration
const authConfig = {
    domain: process.env.OAUTH_DOMAIN,
    audience: process.env.OAUTH_AUDIENCE
  };


// Define middleware that validates incoming bearer tokens
// using JWKS from YOUR_DOMAIN. The decoded token is exposed as req.auth.
const checkJwt = jwt({
    secret: jwksRsa.expressJwtSecret({
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 5,
      jwksUri: `https://${authConfig.domain}/.well-known/jwks.json`
    }),

    audience: authConfig.audience,
    issuer: `https://${authConfig.domain}/`,
    algorithms: ["RS256"]
  });


const LIST_FIELDS = 'name description date ready'
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100
const SORT_FIELDS = ['date', 'name']

function badRequest(message) {
    const err = new Error(message)
    err.status = 400
    return err
}

// Parses an optional positive-integer query parameter; throws a 400 if invalid.
function parseIntParam(value, name, fallback, max) {
    if (value === undefined) return fallback
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        throw badRequest(`${name} must be a positive integer`)
    }
    const n = Number(value)
    if (n < 1 || n > max) {
        throw badRequest(`${name} must be between 1 and ${max}`)
    }
    return n
}

function parseDateParam(value, name) {
    if (value === undefined) return undefined
    const d = typeof value === 'string' ? new Date(value) : new Date(NaN)
    if (isNaN(d.getTime())) {
        throw badRequest(`${name} must be a valid ISO date`)
    }
    return d
}

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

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

//Getting the authenticated user's own adventures (published and drafts)
router.get('/mine', requireUser, async (req,res,next) => {
    try{
        const adventures = await Adventure.find({ userId: req.auth.sub })
            .select(LIST_FIELDS)
            .sort({ date: -1 });
        res.json(adventures);
    } catch (err){
        next(err)
    }
});

//Getting all published adventures: requires sign-in, paginated and filtered
router.get('/', requireUser, async (req,res,next) => {
    try{
        const q = req.query
        const page = parseIntParam(q.page, 'page', 1, Number.MAX_SAFE_INTEGER)
        const limit = parseIntParam(q.limit, 'limit', DEFAULT_LIMIT, MAX_LIMIT)

        const sortField = q.sort ?? 'date'
        if (!SORT_FIELDS.includes(sortField)) {
            throw badRequest(`sort must be one of: ${SORT_FIELDS.join(', ')}`)
        }
        const order = q.order ?? (sortField === 'date' ? 'desc' : 'asc')
        if (order !== 'asc' && order !== 'desc') {
            throw badRequest('order must be asc or desc')
        }

        const filter = { ready: true }
        if (q.q !== undefined) {
            if (typeof q.q !== 'string') throw badRequest('q must be a string')
            if (q.q.length > 100) throw badRequest('q is too long')
            if (q.q.trim() !== '') {
                filter.name = { $regex: escapeRegex(q.q.trim()), $options: 'i' }
            }
        }
        const from = parseDateParam(q.from, 'from')
        const to = parseDateParam(q.to, 'to')
        if (from || to) {
            filter.date = {}
            if (from) filter.date.$gte = from
            if (to) filter.date.$lte = to
        }

        const sort = { [sortField]: order === 'asc' ? 1 : -1, _id: 1 }
        const [items, total] = await Promise.all([
            Adventure.find(filter)
                .select(LIST_FIELDS)
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit),
            Adventure.countDocuments(filter)
        ])
        res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) })
    } catch (err){
        next(err)
    }
});




//Getting one
// Drafts are visible only to their owner; `userId` is only shown to the owner.
router.get('/:id', requireUser, getAdventure, (req,res) => {
    const isOwner = res.adventure.userId === req.auth.sub
    if(!res.adventure.ready && !isOwner){
        return res.status(404).json({message:'cannot find adventure'})
    }
    const body = res.adventure.toObject()
    if(!isOwner){
        delete body.userId
    }
    res.json(body)
});


//Creating one
router.post('/',requireUser, async (req,res) => {
    const body = req.body ?? {}
    const adventure = new Adventure(
        {
            name: body.name,
            userId: req.auth.sub
        })
    console.log(util.inspect(adventure, false, null, true))
    try {
        const newAdventure = await adventure.save()
        console.log('GETTING created adventure')
        console.log(util.inspect(newAdventure, false, null, true))
        res.status(201).json(newAdventure);

    }catch(err){
        console.log('ERROR CREATING ELEMENT')
        res.status(400).json({message: err.message})
    }


});

//deleting one
router.delete('/:id',requireUser, getAdventure, async (req, res) => {
    if(res.adventure.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.adventure, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    try{
        await res.adventure.deleteOne()
        res.json({success: true})
    }catch(err){
        res.status(500).json({message: err.message})
    }
})

//update one
router.patch('/:id', requireUser,getAdventure,async (req, res) => {
    if(res.adventure.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.adventure, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    // Express 5 leaves req.body undefined when no body was parsed
    const body = req.body ?? {}
    if(body.name != null){
        res.adventure.name = body.name
    }
    if(body.configuration != null){
        res.adventure.configuration = body.configuration
    }
    if(body.description  != null){
        res.adventure.description = body.description
    }
    if(body.ready  != null){
        res.adventure.ready = body.ready
    }
    try{

        const updatedAdventure =  await res.adventure.save()
        res.json(updatedAdventure)
    }catch(err){
        res.status(400).json({message: err.message})
    }
})

async function  getAdventure(req, res,next){
    let adventure;
    try{
        adventure = await Adventure.findById(req.params.id)
        if(adventure == null){
            return res.status(404).json({message:'cannot find adventure'})
        }
    }catch(err){
        return res.status(500).json({message: err.message})
    }
    res.adventure = adventure
    next()
}


module.exports = router
