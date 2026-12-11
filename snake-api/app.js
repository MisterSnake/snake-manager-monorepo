require('dotenv').config()
var express = require('express');
var cors = require('cors')
const mongoose = require('mongoose');
var app = express();
app.use(cors())

mongoose.connect(process.env.DATABASE_URL, { useNewUrlParser: true, /*useCreateIndex: true,*/ useUnifiedTopology: true })
/*.then(() => console.log( 'Database Connected' ))
.catch(err => {
    console.log('Connection error')
    console.log( err );
});*/




var server = app.listen(3000, listening);
const db = mongoose.connection;
db.on('error', (error) => console.error(error));
db.once('open', () => console.log('Connnected to database'));
app.use(express.json())

const campaignRouter = require('./routes/campaigns')

app.use('/campaigns',campaignRouter);


function listening(){

    console.log('Server Started');
}

/*app.use(express.static('website'));

app.get('/campaignList/:userId',sendcampaignList);

function sendcampaignList(request, response){
    let data = request.params;
    response.send(`this is the list fro he user ${data.userId}`);
}*/
