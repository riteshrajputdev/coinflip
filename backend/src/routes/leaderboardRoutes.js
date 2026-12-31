const express = require('express');
const requireAuth = require('../middleware/authMiddleware');
const { getLeaderboard } = require('../services/gameService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const leaderboard = await getLeaderboard();
    return res.json(leaderboard);
  } catch (error) {
    console.error('Leaderboard request failed:', error.message);
    return res.status(500).json({ message: 'Unable to load the leaderboard.' });
  }
});

module.exports = router;
