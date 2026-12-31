const express = require('express');
const requireAuth = require('../middleware/authMiddleware');
const {
  getMySystemGames,
  getMyWallet,
  playSystemGame,
  refillWallet,
} = require('../controllers/gameController');

const router = express.Router();

router.use(requireAuth);
router.post('/system', playSystemGame);
router.get('/mine', getMySystemGames);
router.get('/wallet', getMyWallet);
router.post('/wallet/refill', refillWallet);

module.exports = router;
