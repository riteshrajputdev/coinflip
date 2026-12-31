const express = require('express');
const { getAuthOptions, getCurrentUser, login, quickLogin } = require('../controllers/authController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/options', getAuthOptions);
router.post('/login', login);
router.post('/quick-login', quickLogin);
router.get('/me', requireAuth, getCurrentUser);

module.exports = router;
