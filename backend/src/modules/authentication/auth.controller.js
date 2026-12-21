const bcrypt = require('bcrypt');
const pool = require('../../../config/db');
const { signToken } = require('./auth.token');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { displayName: rawDisplayName, email: rawEmail, password } = req.body ?? {};
    if (typeof rawDisplayName !== 'string' || typeof rawEmail !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Complete input fields.' });
    }
    const displayName = rawDisplayName.trim();
    const email = rawEmail.trim().toLowerCase();

    // Validation
    if (!displayName || !email || !password) {
      return res.status(400).json({ message: 'Complete input fields.' });
    }
    if (displayName.length > 250) {
      return res.status(400).json({ message: 'Display name must be at most 250 characters long.' });
    }
    if (email.length > 250) {
      return res.status(400).json({ message: 'Email must be at most 250 characters long.' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Password must be at most 72 UTF-8 bytes.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // Insert (created_at is set automatically via current_timestamp)
    const [result] = await pool.execute(
      'INSERT INTO userauth (display_name, email, hashed_password) VALUES (?, ?, ?)',
      [displayName, email, hashedPassword]
    );

    return res.status(201).json({
      message: 'Account created!',
      user: { id: String(result.insertId), displayName, email },
    });
  } catch (err) {
    // Duplicate email
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with that email already exists.' });
    }
    console.error('Register error:', { code: err.code });
    return res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email: rawEmail, password } = req.body ?? {};

    // 1. Check the input
    if (typeof rawEmail !== 'string' || typeof password !== 'string' || !rawEmail.trim() || !password) {
      return res.status(400).json({ message: 'Complete input fields.' });
    }
    const email = rawEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }

    // 2. Find the user by email
    const [rows] = await pool.execute(
      'SELECT id, display_name, email, hashed_password FROM userauth WHERE email = ?',
      [email]
    );
    const user = rows[0];

    // 3. Compare the password (same message for both cases, so emails are not revealed)
    const isMatch = user ? await bcrypt.compare(password, user.hashed_password) : false;
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user.id);

    // 5. Send the token and user (never the password hash)
    return res.set('Cache-Control', 'no-store').status(200).json({
      message: 'Login successful!',
      token,
      user: { id: String(user.id), displayName: user.display_name, email: user.email },
    });
  } catch (err) {
    console.error('Login error:', { code: err.code });
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/auth/me
exports.me = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT id, display_name, email FROM userauth WHERE id = ?',
      [req.user.id]
    );
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Sign in again to continue.' });
    }

    return res.json({
      user: { id: String(user.id), displayName: user.display_name, email: user.email },
      expiresAt: req.user.exp * 1000,
    });
  } catch (err) {
    console.error('Session lookup error:', { code: err.code });
    return res.status(500).json({ message: 'Server error.' });
  }
};
