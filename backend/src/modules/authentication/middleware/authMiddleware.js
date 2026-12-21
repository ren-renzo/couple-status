const { verifyToken } = require('../auth.token');

const requireAuth = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) {
    return res.status(401).json({ message: 'No token provided.' });
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token has expired. Please log in again.' });
    }
    return res.status(401).json({ message: 'Invalid token.' });
  }
  if (!Number.isSafeInteger(decoded?.id) || decoded.id <= 0 || !Number.isSafeInteger(decoded.exp)) {
    return res.status(401).json({ message: 'Invalid token.' });
  }
  req.user = { id: decoded.id, exp: decoded.exp };
  next();
};

module.exports = requireAuth;
