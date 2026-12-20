const bcrypt = require('bcrypt');
const pool = require('../../../config/db');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const displayName = (req.body.display_name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    // Validation
    if (!displayName || !email || !password) {
      return res.status(400).json({ message: 'Complete input fields.' });
    }
    if (displayName.length > 250 || email.length > 250) {
      return res.status(400).json({ message: 'Too many characters.' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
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
      user: { id: result.insertId, display_name: displayName, email },
    });
  } catch (err) {
    // Duplicate email
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with that email already exists.' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};