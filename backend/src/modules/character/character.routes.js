const express = require('express');
const router = express.Router();

const characterController = require('./character.controller');
const requireAuth = require('../authentication/middleware/authMiddleware');

router.get('/me', requireAuth, characterController.getMine);
router.put('/me', requireAuth, characterController.putMine);

module.exports = router;
