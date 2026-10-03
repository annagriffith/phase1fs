const jwt = require('jsonwebtoken');

const TOKEN_ISSUER = 'better-chat';
const TOKEN_LIFETIME = '8h';

function assertJwtSecret(secret) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters before starting Better Chat.');
  }
}

function createAuthToken(userId, secret) {
  assertJwtSecret(secret);
  return jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    issuer: TOKEN_ISSUER,
    expiresIn: TOKEN_LIFETIME,
  });
}

function verifyAuthToken(token, secret) {
  assertJwtSecret(secret);
  const payload = jwt.verify(token, secret, {
    algorithms: ['HS256'],
    issuer: TOKEN_ISSUER,
  });
  const userId = Number(payload.sub);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Invalid token subject.');
  return userId;
}

function bearerTokenFromHeader(header) {
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(header);
  return match ? match[1] : null;
}

// Revalidate the token subject against MongoDB on each request so deleted or banned users lose access immediately.
function createAuthenticateRequest({ getDatabase, secret }) {
  const publicRoutes = new Set([
    'GET /test',
    'POST /login',
    'POST /register',
  ]);

  return async function authenticateRequest(req, res, next) {
    if (publicRoutes.has(`${req.method} ${req.path}`)) return next();

    const token = bearerTokenFromHeader(req.headers.authorization);
    if (!token) return res.status(401).json({ message: 'Authentication is required.' });

    try {
      const userId = verifyAuthToken(token, secret);
      const user = await getDatabase().collection('users').findOne({ id: userId });
      if (!user) return res.status(401).json({ message: 'Authentication is invalid or expired.' });
      if (user.banned) return res.status(403).json({ message: 'This account is banned.' });
      const { password, ...safeUser } = user;
      req.authUser = safeUser;
      return next();
    } catch {
      return res.status(401).json({ message: 'Authentication is invalid or expired.' });
    }
  };
}

module.exports = { assertJwtSecret, createAuthToken, verifyAuthToken, createAuthenticateRequest };