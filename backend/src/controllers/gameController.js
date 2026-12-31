const gameService = require('../services/gameService');
const systemGameService = require('../services/systemGameService');

async function handle(handler, req, res) {
  try {
    const result = await handler();
    return res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error('Game request failed:', error.message);
    return res.status(500).json({ message: 'Unable to process the game request.' });
  }
}

function playSystemGame(req, res) {
  return handle(
    () => systemGameService.playSystemGame(req.user, req.body.side, req.app.get('io')),
    req,
    res,
  );
}

function getMySystemGames(req, res) {
  return handle(() => systemGameService.getMySystemGames(req.user), req, res);
}

function getMyWallet(req, res) {
  return handle(() => gameService.getMyWallet(req.user._id), req, res);
}

function refillWallet(req, res) {
  return handle(
    () => systemGameService.topUpWallet(req.user._id, req.app.get('io')),
    req,
    res,
  );
}

module.exports = {
  getMySystemGames,
  getMyWallet,
  playSystemGame,
  refillWallet,
};
