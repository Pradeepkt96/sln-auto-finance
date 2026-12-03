const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const generateToken = require('../utils/generateToken');
const {
  createRefreshToken,
  getRefreshTokenFromRequest,
  hashRefreshToken,
} = require('../utils/authTokens');

const originalJwtSecret = process.env.JWT_SECRET;
const originalFindById = User.findById;
process.env.JWT_SECRET = 'auth-token-test-secret';

test.after(() => {
  User.findById = originalFindById;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

test('access tokens expire after 15 minutes', () => {
  const token = generateToken('test-user-id');
  const decoded = jwt.decode(token);

  assert.equal(decoded.id, 'test-user-id');
  assert.equal(decoded.exp - decoded.iat, 15 * 60);
});

test('access tokens with the previous 30-day lifetime are rejected', async () => {
  const legacyToken = jwt.sign({ id: 'legacy-user-id' }, process.env.JWT_SECRET, { expiresIn: '30d' });
  let userLookupCalled = false;
  User.findById = () => {
    userLookupCalled = true;
    return { select: async () => null };
  };
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await protect(
    { headers: { authorization: `Bearer ${legacyToken}` } },
    res,
    () => assert.fail('Legacy token must not pass authentication')
  );

  assert.equal(res.statusCode, 401);
  assert.equal(userLookupCalled, false);
});

test('refresh tokens are stored as hashes and sent in HttpOnly cookies', async () => {
  const originalCreate = RefreshToken.create;
  let storedToken;
  let cookie;
  RefreshToken.create = async (token) => { storedToken = token; };

  try {
    await createRefreshToken(
      { _id: 'test-user-id' },
      { cookie: (...args) => { cookie = args; } }
    );
  } finally {
    RefreshToken.create = originalCreate;
  }

  assert.equal(storedToken.user, 'test-user-id');
  assert.notEqual(storedToken.tokenHash, cookie[1]);
  assert.equal(storedToken.tokenHash, hashRefreshToken(cookie[1]));
  assert.equal(cookie[2].httpOnly, true);
  assert.equal(cookie[2].path, '/auth');
  assert.equal(storedToken.expiresAt.getTime() > Date.now(), true);
});

test('refresh token is read from the matching cookie only', () => {
  assert.equal(
    getRefreshTokenFromRequest({ headers: { cookie: 'other=value; refreshToken=secret-token' } }),
    'secret-token'
  );
  assert.equal(
    getRefreshTokenFromRequest({ headers: { cookie: 'refreshTokenExtra=not-a-match' } }),
    null
  );
});
