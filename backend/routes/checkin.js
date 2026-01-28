const express = require('express');
const { body } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const {
    requestValidation,
    BadRequestError,
    NotFoundError
} = require('@greeksquard/common');

const router = express.Router();

/**
 * Helper: Calculates distance between two coordinates using Haversine formula
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const toRadians = (value) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;

    const latitudeDifference = toRadians(lat2 - lat1);
    const longitudeDifference = toRadians(lon2 - lon1);

    const squareHalfChord = Math.sin(latitudeDifference / 2) * Math.sin(latitudeDifference / 2) +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(longitudeDifference / 2) * Math.sin(longitudeDifference / 2);

    const angularDistance = 2 * Math.atan2(Math.sqrt(squareHalfChord), Math.sqrt(1 - squareHalfChord));

    return earthRadiusKm * angularDistance;
};

// 1. Get Assigned Clients
router.get('/clients', authenticateToken, async (req, res) => {
    // Refactored Aliases: client, emp_client
    const [assignedClients] = await pool.execute(
        `SELECT client.* FROM clients AS client
                                  INNER JOIN employee_clients AS emp_client ON client.id = emp_client.client_id
         WHERE emp_client.employee_id = ?`,
        [req.user.id]
    );

    res.json({ success: true, data: assignedClients });
});

// 2. Create New Check-in
router.post('/',
    authenticateToken,
    [
        body('client_id').isInt().withMessage('Valid Client ID is required'),
        body('latitude').isFloat().withMessage('Invalid Latitude'),
        body('longitude').isFloat().withMessage('Invalid Longitude'),
        body('notes').optional().trim().escape()
    ],
    requestValidation,
    async (req, res) => {
        const { client_id, latitude, longitude, notes } = req.body;

        // Step 1: Check Client Existence
        const [clientResult] = await pool.execute(
            'SELECT * FROM clients WHERE id = ?',
            [client_id]
        );

        if (clientResult.length === 0) {
            throw new NotFoundError();
        }

        const clientData = clientResult[0];

        // Step 2: Check Assignment
        const [assignmentResult] = await pool.execute(
            'SELECT * FROM employee_clients WHERE employee_id = ? AND client_id = ?',
            [req.user.id, client_id]
        );

        if (assignmentResult.length === 0) {
            throw new BadRequestError('You are not assigned to this client');
        }

        // Step 3: Check Active Session
        const [activeSessionResult] = await pool.execute(
            "SELECT * FROM checkins WHERE employee_id = ? AND status = 'checked_in'",
            [req.user.id]
        );

        if (activeSessionResult.length > 0) {
            throw new BadRequestError('You already have an active check-in. Please checkout first.');
        }

        // Step 4: Distance Logic
        let distanceFromClient = 0;
        let isFarLocation = false;

        if (clientData.latitude && clientData.longitude) {
            distanceFromClient = calculateDistance(
                parseFloat(latitude),
                parseFloat(longitude),
                parseFloat(clientData.latitude),
                parseFloat(clientData.longitude)
            );

            // Round to 2 decimal places
            distanceFromClient = parseFloat(distanceFromClient.toFixed(2));

            // Threshold: 0.5 km (500 meters)
            if (distanceFromClient > 0.5) {
                isFarLocation = true;
            }
        }

        // Step 5: Insert Record
        const [insertResult] = await pool.execute(
            `INSERT INTO checkins
             (employee_id, client_id, latitude, longitude, distance_from_client, notes, status)
             VALUES (?, ?, ?, ?, ?, ?, 'checked_in')`,
            [req.user.id, client_id, latitude, longitude, distanceFromClient, notes || null]
        );

        res.status(201).json({
            success: true,
            data: {
                id: insertResult.insertId,
                distance: distanceFromClient,
                warning: isFarLocation ? "You are far from the client location" : null,
                message: 'Checked in successfully'
            }
        });
    }
);

// 3. Checkout
router.put('/checkout', authenticateToken, async (req, res) => {
    const [activeCheckins] = await pool.execute(
        'SELECT * FROM checkins WHERE employee_id = ? ORDER BY checkin_time DESC LIMIT 1',
        [req.user.id]
    );

    if (activeCheckins.length === 0) {
        throw new NotFoundError();
    }

    const currentSession = activeCheckins[0];

    // Safety Check: Ensure we don't checkout a closed session
    if (currentSession.status === 'checked_out') {
        throw new BadRequestError("You are already checked out");
    }

    await pool.execute(
        "UPDATE checkins SET checkout_time = CURRENT_TIMESTAMP, status = 'checked_out' WHERE id = ?",
        [currentSession.id]
    );

    res.json({ success: true, message: 'Checked out successfully' });
});

// 4. Get History
router.get('/history', authenticateToken, async (req, res) => {
    const { start_date, end_date } = req.query;

    // Refactored Aliases: checkin, client
    let sqlQuery = `
        SELECT
            checkin.*,
            client.name as client_name,
            client.address as client_address
        FROM checkins AS checkin
                 INNER JOIN clients AS client ON checkin.client_id = client.id
        WHERE checkin.employee_id = ?
    `;

    const queryParams = [req.user.id];

    if (start_date) {
        sqlQuery += ` AND DATE(checkin.checkin_time) >= ?`;
        queryParams.push(start_date);
    }
    if (end_date) {
        sqlQuery += ` AND DATE(checkin.checkin_time) <= ?`;
        queryParams.push(end_date);
    }

    sqlQuery += ' ORDER BY checkin.checkin_time DESC';

    const [historyResults] = await pool.execute(sqlQuery, queryParams);

    res.json({ success: true, data: historyResults });
});

// 5. Get Active Check-in
router.get('/active', authenticateToken, async (req, res) => {
    // Refactored Aliases: checkin, client
    const [activeCheckins] = await pool.execute(
        `SELECT
             checkin.*,
             client.name as client_name
         FROM checkins AS checkin
                  INNER JOIN clients AS client ON checkin.client_id = client.id
         WHERE checkin.employee_id = ? AND checkin.status = 'checked_in'
         ORDER BY checkin.checkin_time DESC LIMIT 1`,
        [req.user.id]
    );

    res.json({
        success: true,
        data: activeCheckins.length > 0 ? activeCheckins[0] : null
    });
});

module.exports = router;