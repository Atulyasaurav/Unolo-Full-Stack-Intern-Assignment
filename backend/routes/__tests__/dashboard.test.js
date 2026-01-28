const request = require('supertest');
const app = require('../../app');
const pool = require('../../config/database');

describe('Dashboard Routes 📊', () => {

    describe('GET /api/dashboard/stats (Manager Only)', () => {

        it('should return 200 and full stats for a manager', async () => {
            const token = global.signin(1, 'manager');

            // We need to mock 3 Sequential DB Calls:

            // 1. Team Members Query
            pool.execute.mockResolvedValueOnce([
                [{ id: 2, name: 'Rahul', email: 'rahul@test.com' }, { id: 3, name: 'Priya', email: 'priya@test.com' }]
            ]);

            // 2. Today's Check-ins Query
            pool.execute.mockResolvedValueOnce([
                [{ id: 101, employee_name: 'Rahul', client_name: 'Tech Corp', status: 'checked_in' }]
            ]);

            // 3. Active Check-ins Count Query (COUNT(*) always returns 1 row)
            pool.execute.mockResolvedValueOnce([
                [{ count: 1 }]
            ]);

            const res = await request(app)
                .get('/api/dashboard/stats')
                .set('Authorization', token)
                .expect(200);

            // Assertions
            expect(res.body.success).toBe(true);
            expect(res.body.data.team_size).toBe(2);
            expect(res.body.data.active_checkins).toBe(1);
            expect(res.body.data.today_checkins.length).toBe(1);
        });

        // --- EDGE CASES ---

        it('should return 401 if an Employee tries to access manager stats', async () => {
            const token = global.signin(2, 'employee'); // Role is employee

            // No DB mocks needed because middleware blocks it first
            await request(app)
                .get('/api/dashboard/stats')
                .set('Authorization', token)
                .expect(401); // requireManager throws NotAuthorisedError
        });

        it('should handle empty data gracefully (New Manager)', async () => {
            const token = global.signin(1, 'manager');

            // Mock Empty Results
            pool.execute.mockResolvedValueOnce([[]]); // No team members
            pool.execute.mockResolvedValueOnce([[]]); // No activity
            pool.execute.mockResolvedValueOnce([[{ count: 0 }]]); // 0 active

            const res = await request(app)
                .get('/api/dashboard/stats')
                .set('Authorization', token)
                .expect(200);

            expect(res.body.data.team_size).toBe(0);
            expect(res.body.data.today_checkins).toEqual([]);
        });
    });

    describe('GET /api/dashboard/employee', () => {

        it('should return 200 and employee specific data', async () => {
            const token = global.signin(2, 'employee');

            // 1. Today's Checkins
            pool.execute.mockResolvedValueOnce([
                [{ id: 201, client_name: 'Client A', checkin_time: '2026-01-27 09:00:00' }]
            ]);

            // 2. Assigned Clients
            pool.execute.mockResolvedValueOnce([
                [{ id: 1, name: 'Client A' }, { id: 2, name: 'Client B' }]
            ]);

            // 3. Weekly Stats
            pool.execute.mockResolvedValueOnce([
                [{ total_checkins: 5, unique_clients: 2 }]
            ]);

            const res = await request(app)
                .get('/api/dashboard/employee')
                .set('Authorization', token)
                .expect(200);

            expect(res.body.data.assigned_clients.length).toBe(2);
            expect(res.body.data.week_stats.total_checkins).toBe(5);
        });

        // --- EDGE CASES & LOGIC CHECKS ---

        it('should correctly calculate the 7-day filter for SQL', async () => {
            const token = global.signin(2, 'employee');

            // Standard Mocks to prevent crash
            pool.execute.mockResolvedValueOnce([[]]);
            pool.execute.mockResolvedValueOnce([[]]);
            pool.execute.mockResolvedValueOnce([[{ total_checkins: 0 }]]);

            await request(app)
                .get('/api/dashboard/employee')
                .set('Authorization', token)
                .expect(200);

            // Verify the 3rd Query arguments (Week Stats)
            // pool.execute.mock.calls returns an array of calls.
            // We want the 3rd call (Index 2).
            // The arguments are [SQL_String, Params_Array].
            const weekStatsCall = pool.execute.mock.calls[2];
            const sqlParams = weekStatsCall[1]; // The array of params passed to SQL

            // Params should be [employee_id, sevenDaysAgoDateString]
            expect(sqlParams[0]).toBe(2); // Employee ID

            // Verify the date string exists and is in ISO format (roughly)
            const dateParam = sqlParams[1];
            expect(typeof dateParam).toBe('string');
            expect(dateParam).toContain('T'); // ISO string contains 'T'

            // Optional: Verify it is actually in the past
            const sentDate = new Date(dateParam);
            const now = new Date();
            expect(sentDate < now).toBe(true);
        });

        it('should return 401 if unauthenticated', async () => {
            await request(app)
                .get('/api/dashboard/employee')
                .expect(401);
        });
    });
});