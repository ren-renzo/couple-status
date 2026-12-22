const express = require('express');
const requireAuth = require('../authentication/middleware/authMiddleware');
const controller = require('./pairing.controller');

const router = express.Router();

// Fixed windows are specific to this process. Check both authenticated account and request address.
function limit(accountLimit, addressLimit, windowMs) {
  const counts = new Map();
  let resetAt = 0;
  return (req, res, next) => {
    const now = Date.now();
    if (now >= resetAt) { counts.clear(); resetAt = now + windowMs; }
    const user = `user:${req.user.id}`;
    const address = `ip:${req.ip}`;
    if ((counts.get(user) ?? 0) >= accountLimit || (counts.get(address) ?? 0) >= addressLimit || counts.size >= 20_000) {
      return res.set('Retry-After', String(Math.ceil((resetAt - now) / 1000)))
        .status(429).json({ message: 'Too many attempts. Wait a few minutes and try again.' });
    }
    counts.set(user, (counts.get(user) ?? 0) + 1);
    counts.set(address, (counts.get(address) ?? 0) + 1);
    next();
  };
}

router.use(requireAuth);
router.post('/code', limit(5, 30, 10 * 60_000), controller.generate);
router.get('/code', controller.getCode);
router.post('/connect', limit(8, 48, 10 * 60_000), controller.connect);
router.get('/me', controller.getStatus);

module.exports = router;
