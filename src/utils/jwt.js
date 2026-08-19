const jwt = require('jsonwebtoken');

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
}

/**
 * Signs a payload into a JWT. Always embeds tenantId and userId so every
 * downstream check can verify tenant isolation from the token alone.
 */
function signToken(payload, options = {}) {
  if (!payload || !payload.tenantId || !payload.userId) {
    throw new Error('Token payload must include tenantId and userId');
  }

  const expiresIn = options.expiresIn || process.env.JWT_EXPIRES_IN || '1h';
  return jwt.sign(payload, getSecret(), { expiresIn });
}

/**
 * Verifies a JWT and returns its decoded payload.
 * Throws if the token is invalid, malformed, or expired.
 */
function verifyToken(token) {
  return jwt.verify(token, getSecret());
}

module.exports = { signToken, verifyToken };
