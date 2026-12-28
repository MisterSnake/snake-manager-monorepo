require('dotenv').config({ quiet: true })
const express = require('express');
const cors = require('cors')
const mongoose = require('mongoose');
const { replaceOldExpiry } = require('./generation/expiry')
const app = express();
// CORS_ORIGINS (comma-separated) restricts cross-origin callers; unset allows any origin.
const corsOrigins = process.env.CORS_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean)
app.use(cors(corsOrigins?.length ? { origin: corsOrigins } : {}))

const db = mongoose.connection;
app.use(express.json())

// Unauthenticated, for platform probes and smoke tests. Always 200 while the process is up.
app.get('/health', (req, res) => {
    const { connected, connecting } = mongoose.ConnectionStates;
    const state = db.readyState === connected ? 'connected'
        : db.readyState === connecting ? 'connecting'
        : 'disconnected';
    res.json({ status: 'ok', db: state });
});

const adventureRouter = require('./routes/adventures')

app.use('/adventures', adventureRouter);
app.use('/user-templates', require('./routes/userTemplates'));
app.use('/public-templates', require('./routes/publicTemplates'));
app.use('/creator-profile', require('./routes/creatorProfile'));
app.use('/graphic-generations', require('./routes/graphicGenerations'));
app.use('/library-news', require('./routes/libraryNews'));

// Central error handler: JSON responses, no internal details for 5xx, except those with a code for the client.
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500 && err.details?.code === undefined) {
        console.error(err);
        return res.status(500).json({ message: 'Internal server error' });
    }
    res.status(status).json({ message: err.message, ...err.details });
});

function start() {
    mongoose.connect(process.env.DATABASE_URL)
        .catch(err => {
            console.error('Database connection error', err);
            process.exit(1);
        });
    db.on('error', (error) => console.error(error));
    db.once('open', () => {
        console.log('Connected to database');
        replaceOldExpiry().catch(err => console.error('The old expiry of the generated graphics could not be replaced', err));
    });

    const port = process.env.PORT || 3000;
    app.listen(port, (err) => {
        if (err) {
            console.error('Server failed to start', err);
            process.exit(1);
        }
        console.log(`Server Started on port ${port}`);
    });
}

// Tests import the app without connecting or listening.
if (require.main === module) {
    start();
}

module.exports = app;
