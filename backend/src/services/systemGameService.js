const { randomInt } = require('node:crypto');
const SystemGame = require('../models/SystemGame');
const User = require('../models/User');
const { BET_AMOUNT } = require('../config/game');
const { applyWalletTransaction, refillWallet } = require('./walletService');
const { emitWalletAndLeaderboard } = require('./gameService');

class SystemGameError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function userRoom(userId) {
  return `user:${userId}`;
}

async function toClientGame(game) {
  const populated = await SystemGame.populate(game, { path: 'player', select: 'username' });
  return {
    id: populated._id.toString(),
    player: {
      id: populated.player._id.toString(),
      username: populated.player.username,
    },
    opponent: 'System',
    playerSide: populated.playerSide,
    systemSide: populated.systemSide,
    bet: populated.bet,
    result: populated.result,
    playerWon: populated.playerWon,
    status: populated.status,
    playerBalanceAfter: populated.playerBalanceAfter,
    completedAt: populated.completedAt,
    createdAt: populated.createdAt,
  };
}

async function finishGame(game, io) {
  if (game.status === 'COMPLETED') return toClientGame(game);
  if (game.status !== 'SETTLING') {
    throw new SystemGameError('Game settlement is not ready.', 409);
  }

  if (game.playerWon) {
    await applyWalletTransaction({
      userId: game.player,
      gameId: game._id,
      transactionId: `${game._id}:system-payout`,
      type: 'WIN_PAYOUT',
      amount: BET_AMOUNT * 2,
    });
  }

  const user = await User.findById(game.player).select('balance +walletTransactions');
  const betTransaction = user?.walletTransactions.find(
    (entry) => entry.transactionId === `${game._id}:player-bet`,
  );
  const payoutTransaction = game.playerWon
    ? user?.walletTransactions.find((entry) => entry.transactionId === `${game._id}:system-payout`)
    : null;
  if (!betTransaction || (game.playerWon && !payoutTransaction)) {
    throw new SystemGameError('Wallet settlement is pending recovery.', 503);
  }

  const completed = await SystemGame.findOneAndUpdate(
    { _id: game._id, status: 'SETTLING' },
    {
      $set: {
        status: 'COMPLETED',
        playerBalanceAfter: payoutTransaction?.balanceAfter ?? betTransaction.balanceAfter,
        completedAt: new Date(),
      },
    },
    { new: true },
  );
  const finalGame = completed || (await SystemGame.findById(game._id));
  const response = await toClientGame(finalGame);
  if (io) io.to(userRoom(game.player)).emit('system:game:result', response);
  await emitWalletAndLeaderboard(io, game.player);
  return response;
}

async function startGame(game, io) {
  try {
    await applyWalletTransaction({
      userId: game.player,
      gameId: game._id,
      transactionId: `${game._id}:player-bet`,
      type: 'BET_LOCK',
      amount: -BET_AMOUNT,
    });
  } catch (error) {
    await SystemGame.updateOne(
      { _id: game._id, status: 'CREATING' },
      { $set: { status: 'CANCELLED' } },
    );
    throw error;
  }

  const settling = await SystemGame.findOneAndUpdate(
    { _id: game._id, status: 'CREATING' },
    { $set: { status: 'SETTLING' } },
    { new: true },
  );
  if (!settling) throw new SystemGameError('Game is being recovered; refresh shortly.', 409);
  return finishGame(settling, io);
}

async function playSystemGame(user, playerSide, io) {
  if (!['HEADS', 'TAILS'].includes(playerSide)) {
    throw new SystemGameError('Choose HEADS or TAILS.');
  }

  const result = randomInt(0, 2) === 0 ? 'HEADS' : 'TAILS';
  const systemSide = playerSide === 'HEADS' ? 'TAILS' : 'HEADS';
  const game = await SystemGame.create({
    player: user._id,
    playerSide,
    systemSide,
    bet: BET_AMOUNT,
    result,
    playerWon: result === playerSide,
    status: 'CREATING',
  });
  return startGame(game, io);
}

async function getMySystemGames(user) {
  const games = await SystemGame.find({ player: user._id, status: 'COMPLETED' })
    .sort({ completedAt: -1 })
    .limit(100);
  return Promise.all(games.map(toClientGame));
}

async function topUpWallet(userId, io) {
  const user = await refillWallet(userId);
  await emitWalletAndLeaderboard(io, userId);
  return { balance: user.balance };
}

async function recoverPendingSystemGames(io) {
  const games = await SystemGame.find({ status: { $in: ['CREATING', 'SETTLING'] } });
  for (const game of games) {
    try {
      if (game.status === 'CREATING') {
        await startGame(game, io);
      } else {
        await finishGame(game, io);
      }
    } catch (error) {
      if (error.message !== 'Insufficient wallet balance.') {
        console.error(`Could not recover system game ${game._id}:`, error.message);
      }
    }
  }
}

module.exports = {
  getMySystemGames,
  playSystemGame,
  recoverPendingSystemGames,
  topUpWallet,
};
