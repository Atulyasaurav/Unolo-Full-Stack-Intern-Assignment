const request = require('supertest');
const app = require('../app');

describe('Sanity Check', () => {
    it('should return 200 OK on health check route', async () => {
        const res = await request(app).get('/api/health');

        expect(res.statusCode).toEqual(200);
        expect(res.body.status).toEqual(200);
    });
});