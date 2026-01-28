const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const {body} = require("express-validator");
const { BadRequestError, NotAuthorisedError, requestValidation } = require('@greeksquard/common'); // our custom npm package

const router = express.Router();

router.post('/login',
    [
        body('email').trim().isEmail().withMessage('Email must be valid'),
        body('password').trim().notEmpty().withMessage('You must supply a password')
    ],
    requestValidation,
    async (req, res) => {

        const { email, password } = req.body;

        const [users] = await pool.execute(
            'SELECT * FROM users WHERE LOWER(email) = LOWER(?)',
            [email]
        );

        if (users.length === 0) {
            throw new BadRequestError("Credential failed");
        }

        const user = users[0];
        const isValidPassword = await bcrypt.compare(password, user.password);
        
        if (!isValidPassword) {
            throw new BadRequestError("Credential failed");
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, name: user.name, password: user.password },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            }
        });
});

router.get('/me', async (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        throw new NotAuthorisedError();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [users] = await pool.execute(
        'SELECT id, name, email, role FROM users WHERE id = ?',
        [decoded.id]
    );


    if (users.length === 0) {
        throw new NotAuthorisedError();
    }

    res.json({ success: true, data: users[0] });

});

module.exports = router;
