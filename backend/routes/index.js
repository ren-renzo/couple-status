const express = require('express');
const router = express.Router();

const authRoutes = require('../src/modules/authentication/auth.routes');
const characterRoutes = require('../src/modules/character/character.routes');
const pairingRoutes = require('../src/modules/pairing/pairing.routes');

router.use('/auth', authRoutes);
router.use('/characters', characterRoutes);
router.use('/pairing', pairingRoutes);

module.exports = router;
