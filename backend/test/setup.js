const jwt = require('jsonwebtoken');

jest.mock('../config/database', () => ({
    execute: jest.fn()
}));

process.env.JWT_SECRET = 'test-secret-key';

beforeEach(() => {
    jest.clearAllMocks();
});

global.signin = (id = 1, role = 'manager') => {
    const payload = {
        id,
        email: 'test@test.com',
        role,
        name: 'Test User'
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET);

    return `Bearer ${token}`;
};