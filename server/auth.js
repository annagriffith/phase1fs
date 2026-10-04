function requesterIdFromHeader(header) {
  if (typeof header !== 'string' || !/^\d+$/.test(header)) return null;
  const userId = Number(header);
  return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
}

function createIdentifyRequester({ getDatabase }) {
  const publicRoutes = new Set([
    'GET /test',
    'POST /login',
    'POST /register',
    'GET /groups',
  ]);

  return async function identifyRequester(req, res, next) {
    if (publicRoutes.has(`${req.method} ${req.path}`)) return next();

    const userId = requesterIdFromHeader(req.headers['x-user-id']);
    if (userId === null) return res.status(401).json({ message: 'A valid x-user-id is required.' });

    try {
      const user = await getDatabase().collection('users').findOne({ id: userId });
      if (!user) return res.status(401).json({ message: 'The requested user does not exist.' });
      if (user.banned) return res.status(403).json({ message: 'This account is banned.' });
      const { password, ...requester } = user;
      req.requester = requester;
      return next();
    } catch {
      return res.status(500).json({ message: 'Unable to identify the requested user.' });
    }
  };
}

module.exports = { createIdentifyRequester };
