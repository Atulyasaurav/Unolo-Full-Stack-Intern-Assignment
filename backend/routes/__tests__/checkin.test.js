const request = require('supertest');
const app = require('../../app');
const pool = require('../../config/database');

describe('Check-in Routes 📍', () => {

    // Helper: Token generate karne ke liye
    const token = global.signin(1, 'employee');

    describe('GET /api/checkin/clients', () => {
        it('should return 200 and assigned clients', async () => {
            pool.execute.mockResolvedValueOnce([
                [{ id: 1, name: 'Tech Solutions' }]
            ]);

            const res = await request(app)
                .get('/api/checkin/clients')
                .set('Authorization', token)
                .expect(200);

            expect(res.body.data.length).toBeGreaterThan(0);
        });
    });

    describe('POST /api/checkin (The Big One)', () => {

        // --- EDGE CASES ---
        it('should return 404 if client does not exist', async () => {
            pool.execute.mockResolvedValueOnce([[]]); // Client not found

            await request(app)
                .post('/api/checkin')
                .set('Authorization', token)
                .send({ client_id: 99, latitude: 28.6, longitude: 77.2 })
                .expect(404);
        });

        it('should return 400 if employee is not assigned to the client', async () => {
            pool.execute.mockResolvedValueOnce([[{ id: 1 }]]); // Client exists
            pool.execute.mockResolvedValueOnce([[]]); // Assignment not found

            const res = await request(app)
                .post('/api/checkin')
                .set('Authorization', token)
                .send({ client_id: 1, latitude: 28.6, longitude: 77.2 })
                .expect(400);

            expect(res.body.errors[0].message).toContain('not assigned');
        });

        it('should return 400 if user already has an active check-in', async () => {
            pool.execute.mockResolvedValueOnce([[{ id: 1 }]]); // Client
            pool.execute.mockResolvedValueOnce([[{ id: 1 }]]); // Assignment
            pool.execute.mockResolvedValueOnce([[{ id: 101 }]]); // Already checked in!

            const res = await request(app)
                .post('/api/checkin')
                .set('Authorization', token)
                .send({ client_id: 1, latitude: 28.6, longitude: 77.2 })
                .expect(400);

            expect(res.body.errors[0].message).toContain('active check-in');
        });

        // --- CRITICAL LOGIC: DISTANCE CHECKING ---
        it('should add a warning if distance is > 0.5km', async () => {
            // Mock Client coordinates (New Delhi)
            pool.execute.mockResolvedValueOnce([[{ id: 1, latitude: 28.6139, longitude: 77.2090 }]]);
            pool.execute.mockResolvedValueOnce([[{ id: 1 }]]); // Assigned
            pool.execute.mockResolvedValueOnce([[]]); // No active session
            pool.execute.mockResolvedValueOnce([{ insertId: 1 }]); // Insert success

            // Request coordinates far away (e.g., Gurgaon ~30km away)
            const res = await request(app)
                .post('/api/checkin')
                .set('Authorization', token)
                .send({ client_id: 1, latitude: 28.4595, longitude: 77.0266 })
                .expect(201);

            expect(res.body.data.warning).not.toBeNull();
            expect(res.body.data.distance).toBeGreaterThan(0.5);
        });
    });

    describe('PUT /api/checkin/checkout', () => {
        it('should return 404 if no active session found', async () => {
            pool.execute.mockResolvedValueOnce([[]]); // No session

            await request(app)
                .put('/api/checkin/checkout')
                .set('Authorization', token)
                .expect(404);
        });

        it('should return 400 if session is already checked_out', async () => {
            // Mocking a session that is already closed
            pool.execute.mockResolvedValueOnce([[{ id: 1, status: 'checked_out' }]]);

            const res = await request(app)
                .put('/api/checkin/checkout')
                .set('Authorization', token)
                .expect(400);

            expect(res.body.errors[0].message).toContain('already checked out');
        });
    });

    describe('GET /api/checkin/history', () => {
        it('should correctly filter by date parameters', async () => {
            // ❌ Remove jest.spyOn (pool.execute is ALREADY a mock from setup.js)
            // const spy = jest.spyOn(pool, 'execute');

            // ✅ ADD THIS: Mock the DB response to prevent crash
            pool.execute.mockResolvedValueOnce([
                [] // Return empty array (rows), second arg (fields) ignored
            ]);

            await request(app)
                .get('/api/checkin/history?start_date=2026-01-01&end_date=2026-01-31')
                .set('Authorization', token)
                .expect(200); // Now it won't crash!

            // Verify the arguments passed to the mock
            // We access pool.execute.mock.calls directly
            const lastCallArgs = pool.execute.mock.calls[pool.execute.mock.calls.length - 1];

            expect(lastCallArgs[1]).toContain('2026-01-01');
            expect(lastCallArgs[1]).toContain('2026-01-31');
        });
    });
});