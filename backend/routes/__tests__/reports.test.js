const request = require('supertest');
const app = require('../../app');
const pool = require('../../config/database');

describe('Reports Routes 📊', () => {

    describe('GET /api/reports/daily-summary', () => {

        it('should return 400 if date query parameter is missing', async () => {
            const token = global.signin(1, 'manager');

            // No date provided
            await request(app)
                .get('/api/reports/daily-summary')
                .set('Authorization', token)
                .expect(400);
        });

        it('should return 401 if an Employee tries to access reports', async () => {
            const token = global.signin(2, 'employee');

            await request(app)
                .get('/api/reports/daily-summary?date=2026-01-27')
                .set('Authorization', token)
                .expect(401);
        });

        it('should correctly process data for Present and Absent employees', async () => {
            const token = global.signin(1, 'manager');

            // Mock DB Response:
            // 1. Employee 1 (Present with 1 checkin)
            // 2. Employee 2 (Absent - Checkin fields are null due to LEFT JOIN)
            pool.execute.mockResolvedValueOnce([
                [
                    {
                        user_id: 10,
                        employee_name: 'Rahul',
                        checkin_id: 1,
                        checkin_time: '2026-01-27 09:00:00',
                        checkout_time: '2026-01-27 11:00:00', // 2 hours
                        client_name: 'Tech Corp'
                    },
                    {
                        user_id: 11,
                        employee_name: 'Priya',
                        checkin_id: null, // Absent
                        checkin_time: null,
                        checkout_time: null,
                        client_name: null
                    }
                ]
            ]);

            const res = await request(app)
                .get('/api/reports/daily-summary?date=2026-01-27')
                .set('Authorization', token)
                .expect(200);

            // Assertions for Rahul (Present)
            const rahul = res.body.data.employee_reports.find(e => e.name === 'Rahul');
            expect(rahul.status).toBe('Present');
            expect(rahul.total_hours).toBe(2);

            // Assertions for Priya (Absent)
            const priya = res.body.data.employee_reports.find(e => e.name === 'Priya');
            expect(priya.status).toBe('Absent');
            expect(priya.total_checkins).toBe(0);

            // Team Stats
            expect(res.body.data.team_stats.total_present).toBe(1);
            expect(res.body.data.team_stats.total_absent).toBe(1);
        });

        // --- EDGE CASE: EMPLOYEE FILTER ---
// --- EDGE CASE: EMPLOYEE FILTER ---
        it('should apply employee_id filter in SQL if provided', async () => {
            const token = global.signin(1, 'manager');
            const spy = jest.spyOn(pool, 'execute').mockResolvedValueOnce([[]]);

            await request(app)
                .get('/api/reports/daily-summary?date=2026-01-27&employee_id=10')
                .set('Authorization', token);

            const lastCallArgs = spy.mock.calls[0];
            const sqlQuery = lastCallArgs[0];
            const params = lastCallArgs[1];

            expect(sqlQuery).toContain('AND user.id = ?');

            expect(params).toContain('10');
        });

        // --- EDGE CASE: MULTIPLE CHECKINS & UNIQUE CLIENTS ---
        it('should handle multiple checkins and count unique clients correctly', async () => {
            const token = global.signin(1, 'manager');

            pool.execute.mockResolvedValueOnce([
                [
                    {
                        user_id: 10,
                        employee_name: 'Rahul',
                        checkin_id: 1,
                        checkin_time: '2026-01-27 09:00:00',
                        checkout_time: '2026-01-27 10:00:00',
                        client_name: 'Client A'
                    },
                    {
                        user_id: 10,
                        employee_name: 'Rahul',
                        checkin_id: 2,
                        checkin_time: '2026-01-27 11:00:00',
                        checkout_time: '2026-01-27 12:00:00',
                        client_name: 'Client A' // Same client visited twice
                    }
                ]
            ]);

            const res = await request(app)
                .get('/api/reports/daily-summary?date=2026-01-27')
                .set('Authorization', token)
                .expect(200);

            const rahul = res.body.data.employee_reports[0];
            expect(rahul.total_checkins).toBe(2);
            // Client list should be unique
            expect(rahul.clients_visited).toEqual(['Client A']);
            expect(rahul.total_hours).toBe(2);
        });

        // --- EDGE CASE: MISSING CHECKOUT TIME ---
        it('should handle checkins without checkout_time gracefully', async () => {
            const token = global.signin(1, 'manager');

            pool.execute.mockResolvedValueOnce([
                [
                    {
                        user_id: 10,
                        employee_name: 'Rahul',
                        checkin_id: 1,
                        checkin_time: '2026-01-27 09:00:00',
                        checkout_time: null, // Still active
                        client_name: 'Tech Corp'
                    }
                ]
            ]);

            const res = await request(app)
                .get('/api/reports/daily-summary?date=2026-01-27')
                .set('Authorization', token)
                .expect(200);

            const rahul = res.body.data.employee_reports[0];
            expect(rahul.total_hours).toBe(0); // Duration calculation skips if null
            expect(rahul.status).toBe('Present');
        });
    });
});