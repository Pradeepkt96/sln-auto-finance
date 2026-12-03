const { createHash, randomBytes } = require('crypto');
const RefreshToken = require('../models/RefreshToken');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/auth',
  maxAge: REFRESH_TOKEN_TTL_MS,
});

const hashRefreshToken = (token) => createHash('sha256').update(token).digest('hex');

const createRefreshToken = async (user, res) => {
  const token = randomBytes(64).toString('base64url');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashRefreshToken(token),
    expiresAt,
  });
  res.cookie(REFRESH_COOKIE_NAME, token, getRefreshCookieOptions());
};

const getRefreshTokenFromRequest = (req) => {
  const cookie = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE_NAME}=`));

  return cookie ? cookie.slice(REFRESH_COOKIE_NAME.length + 1) : null;
};

const clearRefreshTokenCookie = (res) => {
  const { maxAge, ...options } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, options);
};

module.exports = {
  REFRESH_COOKIE_NAME,
  clearRefreshTokenCookie,
  createRefreshToken,
  getRefreshCookieOptions,
  getRefreshTokenFromRequest,
  hashRefreshToken,
};
