const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const PREDEFINED_USERS = require('../config/predefinedUsers');
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function isLocalDevelopmentRequest(req) {
  return process.env.NODE_ENV !== 'production' && LOOPBACK_ADDRESSES.has(req.socket.remoteAddress);
}

function createSession(user, res) {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured.');
    return res.status(500).json({ message: 'Authentication is not configured.' });
  }

  const token = jwt.sign(
    { userId: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: '1d' },
  );
  return res.json({
    token,
    user: {
      id: user._id,
      username: user.username,
      balance: user.balance,
    },
  });
}

async function login(req, res) {
  const { username, password } = req.body;

  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const user = await User.findOne({ username: username.trim() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }
    return createSession(user, res);
  } catch (error) {
    console.error('Login request failed:', error.message);
    return res.status(500).json({ message: 'Unable to complete login.' });
  }
}

function getAuthOptions(req, res) {
  return res.json({ quickLogin: isLocalDevelopmentRequest(req) });
}

async function quickLogin(req, res) {
  if (!isLocalDevelopmentRequest(req)) {
    return res.status(404).json({ message: 'Quick login is available only in local development.' });
  }

  const { username } = req.body;
  if (typeof username !== 'string' || !PREDEFINED_USERS.includes(username)) {
    return res.status(400).json({ message: 'Choose one of the seeded player accounts.' });
  }

  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ message: 'Seed this player account before continuing.' });
    return createSession(user, res);
  } catch (error) {
    console.error('Quick login request failed:', error.message);
    return res.status(500).json({ message: 'Unable to complete local quick login.' });
  }
}

function getCurrentUser(req, res) {
  return res.json({
    user: {
      id: req.user._id,
      username: req.user.username,
      balance: req.user.balance,
    },
  });
}

module.exports = { getAuthOptions, getCurrentUser, login, quickLogin };
