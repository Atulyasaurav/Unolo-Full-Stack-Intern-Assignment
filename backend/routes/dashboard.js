const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireManager } = require('../middleware/auth');

const router = express.Router();

// 1. Get dashboard stats for manager
router.get('/stats', authenticateToken, requireManager, async (req, res) => {
    // Renamed 'today' to 'todayDateString' for clarity (it's a string, not a Date object)
    const todayDateString = new Date().toISOString().split('T')[0];

    // Query 1: Get Team Members
    const [teamMembers] = await pool.execute(
        'SELECT id, name, email FROM users WHERE manager_id = ?',
        [req.user.id]
    );

    // Query 2: Get Today's Activity
    // Refactored SQL Aliases: checkin, user, client
    const [todayCheckins] = await pool.execute(
        `SELECT
             checkin.*,
             user.name as employee_name,
             client.name as client_name
         FROM checkins AS checkin
                  INNER JOIN users AS user ON checkin.employee_id = user.id
             INNER JOIN clients AS client ON checkin.client_id = client.id
         WHERE user.manager_id = ? AND DATE(checkin.checkin_time) = ?
         ORDER BY checkin.checkin_time DESC`,
        [req.user.id, todayDateString]
    );

    // Query 3: Active Status Count
    const [activeCountResult] = await pool.execute(
        `SELECT COUNT(*) as count
         FROM checkins AS checkin
             INNER JOIN users AS user ON checkin.employee_id = user.id
         WHERE user.manager_id = ? AND checkin.status = 'checked_in'`,
        [req.user.id]
    );

    res.json({
        success: true,
        data: {
            team_size: teamMembers.length,
            team_members: teamMembers,
            today_checkins: todayCheckins,
            active_checkins: activeCountResult[0].count
        }
    });
});

// 2. Get employee dashboard
router.get('/employee', authenticateToken, async (req, res) => {
    const todayDateString = new Date().toISOString().split('T')[0];

    // Calculate date 7 days ago
    const calculationDate = new Date();
    calculationDate.setDate(calculationDate.getDate() - 7);
    const sevenDaysAgoIsoString = calculationDate.toISOString();

    // Query 1: Today's Checkins
    const [todayCheckins] = await pool.execute(
        `SELECT 
            checkin.*, 
            client.name as client_name
        FROM checkins AS checkin
        INNER JOIN clients AS client ON checkin.client_id = client.id
        WHERE checkin.employee_id = ? AND DATE(checkin.checkin_time) = ?
        ORDER BY checkin.checkin_time DESC`,
        [req.user.id, todayDateString]
    );

    // Query 2: Assigned Clients
    // Refactored SQL Aliases: client, emp_client (employee_clients)
    const [assignedClients] = await pool.execute(
        `SELECT client.* FROM clients AS client
                                  INNER JOIN employee_clients AS emp_client ON client.id = emp_client.client_id
         WHERE emp_client.employee_id = ?`,
        [req.user.id]
    );

    // Query 3: Weekly Stats
    const [weeklyStatsResult] = await pool.execute(
        `SELECT
             COUNT(*) as total_checkins,
             COUNT(DISTINCT client_id) as unique_clients
         FROM checkins
         WHERE employee_id = ? AND checkin_time >= ?`,
        [req.user.id, sevenDaysAgoIsoString]
    );

    res.json({
        success: true,
        data: {
            today_checkins: todayCheckins,
            assigned_clients: assignedClients, // Renamed from 'clients' to be specific
            week_stats: weeklyStatsResult[0]
        }
    });
});

module.exports = router;