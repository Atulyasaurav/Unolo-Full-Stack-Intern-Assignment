const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('express-async-errors');
const { errorHandler, NotFoundError, NotAuthorisedError, DatabaseConnectionError } = require("@greeksquard/common");

const authRoutes = require('./routes/auth');
const checkinRoutes = require('./routes/checkin');
const dashboardRoutes = require('./routes/dashboard');
const reportsRoutes = require('./routes/reports');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/checkin', checkinRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportsRoutes);

app.get('/api/health', (req, res) => {
    res.json({ status: 200, timestamp: new Date().toISOString() });
});

app.use((err, req, res, next) => {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') return next(new NotAuthorisedError());
    if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR') return next(new DatabaseConnectionError());
    next(err);
});

app.all("*", () => { throw new NotFoundError(); });
app.use(errorHandler);

module.exports = app;