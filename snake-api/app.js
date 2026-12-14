require('dotenv').config({ quiet: true })
const express = require('express');
const cors = require('cors')
const mongoose = require('mongoose');
const app = express();
app.use(cors())

mongoose.connect(process.env.DATABASE_URL)
    .catch(err => {
        console.error('Database connection error', err);
        process.exit(1);
    });

const db = mongoose.connection;
db.on('error', (error) => console.error(error));
db.once('open', () => console.log('Connnected to database'));
app.use(express.json())

const adventureRouter = require('./routes/adventures')

app.use('/adventures', adventureRouter);

// Central error handler: JSON responses, no internal details for 5xx.
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500) {
        console.error(err);
        return res.status(500).json({ message: 'Internal server error' });
    }
    res.status(status).json({ message: err.message });
});

const port = process.env.PORT || 3000;
app.listen(port, (err) => {
    if (err) {
        console.error('Server failed to start', err);
        process.exit(1);
    }
    console.log(`Server Started on port ${port}`);
});
