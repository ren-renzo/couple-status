const jwt = require('jsonwebtoken');

const issuer = 'couple-widget';
const audience = 'couple-widget-app';
const algorithm = 'HS256';

function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, { issuer, audience, algorithm, expiresIn: '1h' });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, { issuer, audience, algorithms: [algorithm] });
}

module.exports = { signToken, verifyToken };
