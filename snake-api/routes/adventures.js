require('dotenv').config({ quiet: true })
const express = require('express')
const router = express.Router()
const Campaign = require('../models/campaign')
const { expressjwt: jwt } = require("express-jwt");
const jwksRsa = require("jwks-rsa");
const util = require('util')
const { jwtDecode } = require('jwt-decode');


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


//Getting all
router.get('/',async (req,res) => {
    try{
        let query = {}
        if(req.query.own === 'true' &&  req.header('Authorization')){
            let authHeader = req.header('Authorization').replace('Bearer ','');
            let decode = jwtDecode(authHeader);
            query.userId = decode.sub;
        }else{
            query.ready = true;
        }
        console.log(util.inspect(query, false, null, true))
        const campaigns = await Campaign.find(query).select('name description date ready');
        res.json(campaigns);
    } catch (err){
        res.status(500).json({message: err.message})
    }
});




//Getting one
router.get('/:id', getCampaign, (req,res) => {

    res.json(res.campaign)
});


//Creating one
router.post('/',checkJwt, async (req,res) => {
    const body = req.body ?? {}
    const campaign = new Campaign(
        {
            name: body.name,
            userId: req.auth.sub
        })
    console.log(util.inspect(campaign, false, null, true))
    try {
        const newCampaign = await campaign.save()
        console.log('GETTING created campaign')
        console.log(util.inspect(newCampaign, false, null, true))
        res.status(201).json(newCampaign);

    }catch(err){
        console.log('ERROR CREATING ELEMENT')
        res.status(400).json({message: err.message})
    }


});

//deleting one
router.delete('/:id',checkJwt, getCampaign, async (req, res) => {
    if(res.campaign.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.campaign, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    try{
        await res.campaign.deleteOne()
        res.json({success: true})
    }catch(err){
        res.status(500).json({message: err.message})
    }
})

//update one
router.patch('/:id', checkJwt,getCampaign,async (req, res) => {
    if(res.campaign.userId !== req.auth.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.campaign, false, null, true))
        console.log(util.inspect(req.auth, false, null, true))
        return;
    }
    // Express 5 leaves req.body undefined when no body was parsed
    const body = req.body ?? {}
    if(body.name != null){
        res.campaign.name = body.name
    }
    if(body.configuration != null){
        res.campaign.configuration = body.configuration
    }
    if(body.description  != null){
        res.campaign.description = body.description
    }
    if(body.ready  != null){
        res.campaign.ready = body.ready
    }
    try{

        const updatedCampaign =  await res.campaign.save()
        res.json(updatedCampaign)
    }catch(err){
        res.status(400).json({message: err.message})
    }
})

async function  getCampaign(req, res,next){
    let campaign;
    try{
        campaign = await Campaign.findById(req.params.id)
        if(campaign == null){
            return res.status(404).json({message:'cannot find campaign'})
        }
    }catch(err){
        return res.status(500).json({message: err.message})
    }
    res.campaign = campaign
    next()
}


module.exports = router
