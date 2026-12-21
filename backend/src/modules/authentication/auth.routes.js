const express = require('express');
const router = express.Router();

const authController = require('./auth.controller');
const requireAuth = require('./middleware/authMiddleware');

// Public routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', requireAuth, authController.me);

module.exports = router;
