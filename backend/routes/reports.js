const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireManager } = require('../middleware/auth');
const { BadRequestError } = require('@greeksquard/common');

const router = express.Router();

router.get('/daily-summary', authenticateToken, requireManager, async (req, res) => {

    const { date, employee_id } = req.query;

    if (!date) {
        throw new BadRequestError('Date is required (YYYY-MM-DD)');
    }

    // 1. Dynamic SQL Construction
    // Renamed table aliases (u -> user, ch -> checkin) for readability
    let sqlQuery = `
        SELECT
            user.id as user_id,
            user.name as employee_name,
            checkin.id as checkin_id,
            checkin.checkin_time,
            checkin.checkout_time,
            client.name as client_name
        FROM users AS user
        LEFT JOIN checkins AS checkin
        ON user.id = checkin.employee_id AND DATE(checkin.checkin_time) = ?
            LEFT JOIN clients AS client
            ON checkin.client_id = client.id
        WHERE user.manager_id = ?
    `;

    const queryParameters = [date, req.user.id];

    if (employee_id) {
        sqlQuery += ` AND user.id = ?`;
        queryParameters.push(employee_id);
    }

    sqlQuery += ` ORDER BY user.name, checkin.checkin_time`;

    const [databaseRows] = await pool.execute(sqlQuery, queryParameters);

    // 2. Process Data (Business Logic)
    // Renamed 'report' to 'employeeReportMap' to indicate it's a Hash Map keyed by ID
    const employeeReportMap = {};

    databaseRows.forEach((currentRow) => {
        // Initialize employee record if it doesn't exist in the map
        if (!employeeReportMap[currentRow.user_id]) {
            employeeReportMap[currentRow.user_id] = {
                user_id: currentRow.user_id,
                name: currentRow.employee_name,
                total_checkins: 0,
                total_hours: 0,
                clients_visited: [],
                status: 'Absent'
            };
        }

        // Process Check-in Data (if exists)
        if (currentRow.checkin_id) {
            const currentEmployeeReport = employeeReportMap[currentRow.user_id];

            currentEmployeeReport.status = 'Present';
            currentEmployeeReport.total_checkins += 1;

            if (currentRow.client_name) {
                currentEmployeeReport.clients_visited.push(currentRow.client_name);
            }

            // Calculate Duration in Hours
            if (currentRow.checkout_time) {
                const checkinDate = new Date(currentRow.checkin_time);
                const checkoutDate = new Date(currentRow.checkout_time);

                const millisecondsDiff = checkoutDate - checkinDate;
                const hoursDiff = millisecondsDiff / (1000 * 60 * 60);

                currentEmployeeReport.total_hours += hoursDiff;
            }
        }
    });

    // 3. Format Final Output
    const formattedEmployeeReports = Object.values(employeeReportMap).map((employeeRecord) => ({
        ...employeeRecord,
        total_hours: parseFloat(employeeRecord.total_hours.toFixed(2)),
        // Remove duplicate client names using Set
        clients_visited: [...new Set(employeeRecord.clients_visited)]
    }));

    // 4. Calculate Team Stats
    const teamStats = {
        total_present: formattedEmployeeReports.filter((reportItem) => reportItem.status === 'Present').length,
        total_absent: formattedEmployeeReports.filter((reportItem) => reportItem.status === 'Absent').length,

        total_hours: formattedEmployeeReports
            .reduce((accumulatedHours, currentReport) => accumulatedHours + currentReport.total_hours, 0)
            .toFixed(2)
    };

    res.json({
        success: true,
        data: {
            date,
            filter_employee_id: employee_id || null,
            team_stats: teamStats,
            employee_reports: formattedEmployeeReports
        }
    });
});

module.exports = router;