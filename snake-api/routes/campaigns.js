require('dotenv').config()
const express = require('express')
const router = express.Router()
const Campaign = require('../models/campaign')
const jwt = require("express-jwt");
const jwksRsa = require("jwks-rsa");
const util = require('util')
const jwtDecode = require('jwt-decode');


// Set up Auth0 configuration
const authConfig = {
    domain: process.env.OAUTH_DOMAIN,
    audience: process.env.OAUTH_AUDIENCE
  };


// Define middleware that validates incoming bearer tokens
// using JWKS from YOUR_DOMAIN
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
       /* Campaign.updateMany({}, {"$set":{"userId": process.env.PUBLIC_USR}}, {"multi": true}, (err, writeResult) => {
            console.log(util.inspect(writeResult, false, null, true))
        });*/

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
   const campaign = new Campaign(
        {
            name: req.body.name,
            userId: req.user.sub
        })
    console.log(util.inspect(campaign, false, null, true))
    try {
        const newCampaign = await campaign.save({}/*,(err,resp) => {
            console.log(err)
            console.log(resp)
        }*/)//be careful, if you reactivate this code, then you cannot awat the response.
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
    if(res.campaign.userId !== req.user.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.campaign, false, null, true))
        console.log(util.inspect(req.user, false, null, true))
        return;
    }
    try{
        await res.campaign.remove()
        res.json({success: true})
    }catch(err){
        res.status(500).json({message: err.message})
    }
})

//update one
router.patch('/:id', checkJwt,getCampaign,async (req, res) => {
    if(res.campaign.userId !== req.user.sub){
        res.status(403).json({message: 'Forbiden'})
        console.log(util.inspect(res.campaign, false, null, true))
        console.log(util.inspect(req.user, false, null, true))
        return;
    }
    if(req.body.name != null){
        res.campaign.name = req.body.name
    }
    if(req.body.configuration != null){
        res.campaign.configuration = req.body.configuration
    }
    if(req.body.description  != null){
        res.campaign.description = req.body.description
    }
    if(req.body.ready  != null){
        res.campaign.ready = req.body.ready
    }
    try{

        const updatedCampaign =  await res.campaign.save()
        res.json(updatedCampaign)
    }catch(err){
        res.status(400).json({message: err.message})
    }
})

async function  getCampaign(req, res,next){
    //console.log(util.inspect(req.headers, false, null, true /* enable colors */))
    //console.log(util.inspect(req.body, false, null, true /* enable colors */))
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
    if(req.user){
        res.user = req.user;
    }
    next()
}


module.exports = router
