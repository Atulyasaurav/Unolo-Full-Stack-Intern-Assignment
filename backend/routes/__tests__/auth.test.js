const request = require('supertest');
const app = require("../../app"); // Make sure you export app from app.js
const pool = require('../../config/database'); // Import the mocked pool
const bcrypt = require('bcrypt');

describe('Auth Routes 🛡️', () => {

    // --- LOGIN TESTS ---
    describe('POST /api/auth/login', () => {

        it('returns 200 and a token with valid credentials', async () => {
            // 1. Setup: Create a fake hashed password
            const password = 'password123';
            const hashedPassword = await bcrypt.hash(password, 10);

            // 2. Mock DB: Jab database se user maanga jaye, ye return karna
            pool.execute.mockResolvedValueOnce([
                [{ id: 1, email: 'test@test.com', password: hashedPassword, role: 'manager', name: 'Test User' }]
            ]);

            // 3. Execute Request
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@test.com',
                    password: 'password123'
                })
                .expect(200);

            // 4. Assertions
            expect(res.body.success).toEqual(true);
            expect(res.body.data.token).toBeDefined();
            expect(res.body.data.user.email).toEqual('test@test.com');
        });

        it('returns 400 Bad Request if email is invalid', async () => {
            await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'not-an-email', // ❌ Edge Case
                    password: 'password123'
                })
                .expect(400);

            // Note: DB mock karne ki zaroorat nahi kyunki validation pehle hi rok dega
        });

        it('returns 400 Bad Request if password is missing', async () => {
            await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@test.com'
                    // ❌ Missing Password
                })
                .expect(400);
        });

        it('returns 400 (Credential failed) if user does not exist', async () => {
            // Mock DB to return Empty Array (User not found)
            pool.execute.mockResolvedValueOnce([ [] ]);

            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'ghost@test.com',
                    password: 'password123'
                })
                .expect(400);

            expect(res.body.errors[0].message).toEqual('Credential failed');
        });

        it('returns 400 (Credential failed) if password is incorrect', async () => {
            // Setup: Real password hash
            const hashedPassword = await bcrypt.hash('realpassword', 10);

            // Mock DB: User mil gaya
            pool.execute.mockResolvedValueOnce([
                [{ id: 1, email: 'test@test.com', password: hashedPassword }]
            ]);

            // Request: Bhejo GALAT password
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@test.com',
                    password: 'wrongpassword' // ❌
                })
                .expect(400);

            expect(res.body.errors[0].message).toEqual('Credential failed');
        });
    });

    // --- CURRENT USER TESTS ---
    describe('GET /api/auth/me', () => {

        it('returns 200 and user details if authenticated', async () => {
            // 1. Get Fake Token using our Global Helper
            const token = global.signin(1);

            // 2. Mock DB Response for "SELECT ... WHERE id = ?"
            pool.execute.mockResolvedValueOnce([
                [{ id: 1, name: 'Test User', email: 'test@test.com', role: 'manager' }]
            ]);

            // 3. Execute
            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', token) // ✅ Attach Token
                .expect(200);

            expect(res.body.data.email).toEqual('test@test.com');
        });

        it('returns 401 Not Authorized if no token provided', async () => {
            await request(app)
                .get('/api/auth/me')
                // ❌ No Header attached
                .expect(401);
        });

        it('returns 401 Not Authorized if token is valid but user deleted from DB', async () => {
            // Valid Token
            const token = global.signin(999); // ID 999

            // Mock DB: Returns Empty Array (User deleted)
            pool.execute.mockResolvedValueOnce([ [] ]);

            await request(app)
                .get('/api/auth/me')
                .set('Authorization', token)
                .expect(401); // Should fail securely
        });

        it('returns 401 if token is tampered/invalid', async () => {
            await request(app)
                .get('/api/auth/me')
                .set('Authorization', 'Bearer invalid_token_string')
                .expect(401);
        });
    });
});