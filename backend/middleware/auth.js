const jwt = require('jsonwebtoken');
const { NotAuthorisedError } = require('@greeksquard/common');

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-key';

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        throw new NotAuthorisedError();
    }

    const user = jwt.verify(token, JWT_SECRET);

    req.user = user;
    next();
};

const requireManager = (req, res, next) => {
    if (req.user.role !== 'manager') {
        throw new NotAuthorisedError();
    }
    next();
};

module.exports = { authenticateToken, requireManager };