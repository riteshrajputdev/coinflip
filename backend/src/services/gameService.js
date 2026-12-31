const { randomInt } = require('node:crypto');
const Game = require('../models/Game');
const User = require('../models/User');
const { BET_AMOUNT } = require('../config/game');
const { applyWalletTransaction } = require('./walletService');

class GameError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function isSide(side) {
  return side === 'HEADS' || side === 'TAILS';
}

function userRoom(userId) {
  return `user:${userId}`;
}

async function toClientGame(game) {
  const populated = await Game.populate(game, [
    { path: 'creator', select: 'username' },
    { path: 'invitedUser', select: 'username' },
    { path: 'joiner', select: 'username' },
    { path: 'winner', select: 'username' },
  ]);
  return {
    id: populated._id.toString(),
    creator: populated.creator ? { id: populated.creator._id.toString(), username: populated.creator.username } : null,
    invitedUser: populated.invitedUser ? { id: populated.invitedUser._id.toString(), username: populated.invitedUser.username } : null,
    creatorSide: populated.creatorSide,
    joiner: populated.joiner ? { id: populated.joiner._id.toString(), username: populated.joiner.username } : null,
    joinerSide: populated.joinerSide,
    bet: populated.bet,
    pot: populated.bet * 2,
    status: populated.status,
    creatorReady: populated.creatorReady,
    joinerReady: populated.joinerReady,
    result: populated.result,
    winner: populated.winner ? { id: populated.winner._id.toString(), username: populated.winner.username } : null,
    creatorBalanceAfter: populated.creatorBalanceAfter,
    joinerBalanceAfter: populated.joinerBalanceAfter,
    completedAt: populated.completedAt,
    createdAt: populated.createdAt,
  };
}

function emitGame(io, event, game) {
  if (!io || !game) return;
  const rooms = [game.creator, game.joiner]
    .filter(Boolean)
    .map((player) => userRoom(player._id || player.id || player));
  for (const room of rooms) {
    io.to(room).emit(event, game);
  }
}

async function getLeaderboard() {
  return User.find().select('username balance').sort({ balance: -1, username: 1 }).lean();
}

async function emitWalletAndLeaderboard(io, userId) {
  if (!io) return;
  const user = await User.findById(userId).select('balance').lean();
  if (user) {
    io.to(userRoom(userId)).emit('wallet:updated', { balance: user.balance });
  }
  const leaderboard = await getLeaderboard();
  io.to('lobby').emit('leaderboard:updated', leaderboard);
}

async function createGame(user, side, invitedUserId, io) {
  if (!isSide(side)) throw new GameError('Choose HEADS or TAILS.');
  if (!invitedUserId) throw new GameError('Choose a player to challenge.');
  const invitedUser = await User.findById(invitedUserId).select('username');
  if (!invitedUser) throw new GameError('The selected player was not found.', 404);
  if (invitedUser._id.equals(user._id)) throw new GameError('Choose another player, not yourself.');

  const game = await Game.create({
    creator: user._id,
    invitedUser: invitedUser._id,
    creatorSide: side,
    bet: BET_AMOUNT,
    status: 'CREATING',
  });
  const transactionId = `${game._id}:creator-bet`;

  try {
    await applyWalletTransaction({
      userId: user._id,
      gameId: game._id,
      transactionId,
      type: 'BET_LOCK',
      amount: -BET_AMOUNT,
    });
  } catch (error) {
    await Game.updateOne({ _id: game._id, status: 'CREATING' }, { $set: { status: 'CANCELLED' } });
    throw error;
  }

  let opened;
  try {
    opened = await Game.findOneAndUpdate(
      { _id: game._id, status: 'CREATING' },
      { $set: { status: 'OPEN' } },
      { new: true },
    );
    if (!opened) throw new GameError('Could not open this game. Try again.', 409);
  } catch (error) {
    await applyWalletTransaction({
      userId: user._id,
      gameId: game._id,
      transactionId: `${game._id}:creator-refund`,
      type: 'BET_REFUND',
      amount: BET_AMOUNT,
    });
    await Game.updateOne({ _id: game._id }, { $set: { status: 'CANCELLED' } });
    throw error;
  }

  const response = await toClientGame(opened);
  if (io) io.to(userRoom(invitedUser._id)).emit('game:new', response);
  await emitWalletAndLeaderboard(io, user._id);
  return response;
}

async function joinGame(gameId, user, side, io) {
  if (!isSide(side)) throw new GameError('Choose HEADS or TAILS.');

  const existing = await Game.findById(gameId);
  if (!existing) throw new GameError('Game not found.', 404);
  if (existing.creator.toString() === user._id.toString()) {
    throw new GameError('You cannot join your own game.');
  }
  if (existing.invitedUser.toString() !== user._id.toString()) {
    throw new GameError('This flip request was sent to another player.', 403);
  }
  let claimed;
  if (existing.status === 'JOINING' && existing.joiner?.toString() === user._id.toString()) {
    if (existing.joinerSide !== side) {
      throw new GameError('Retry with the side you originally selected.', 409);
    }
    claimed = existing;
  } else {
    if (existing.creatorSide === side) {
      throw new GameError('Choose the side opposite to the host.');
    }
    if (existing.status !== 'OPEN') {
      throw new GameError('This game is no longer available.', 409);
    }
    claimed = await Game.findOneAndUpdate(
      {
        _id: gameId,
        status: 'OPEN',
        creator: { $ne: user._id },
        creatorSide: { $ne: side },
      },
      {
        $set: {
          status: 'JOINING',
          joiner: user._id,
          joinerSide: side,
        },
      },
      { new: true },
    );
  }
  if (!claimed) throw new GameError('Another player joined this game first.', 409);

  try {
    await applyWalletTransaction({
      userId: user._id,
      gameId,
      transactionId: `${gameId}:joiner-bet`,
      type: 'BET_LOCK',
      amount: -BET_AMOUNT,
    });
  } catch (error) {
    if (error.statusCode === 409) {
      await Game.updateOne(
        { _id: gameId, status: 'JOINING', joiner: user._id },
        { $set: { status: 'OPEN', joiner: null, joinerSide: null } },
      );
    }
    throw error;
  }

  const active = await Game.findOneAndUpdate(
    { _id: gameId, status: 'JOINING', joiner: user._id },
    { $set: { status: 'ACTIVE' } },
    { new: true },
  );
  if (!active) throw new GameError('Game join is being recovered; refresh shortly.', 409);

  const response = await toClientGame(active);
  if (io) io.to(userRoom(user._id)).emit('game:removed', { id: gameId.toString() });
  emitGame(io, 'game:updated', response);
  await emitWalletAndLeaderboard(io, user._id);
  return response;
}

async function settleGame(gameId, io) {
  const current = await Game.findById(gameId);
  if (!current) throw new GameError('Game not found.', 404);
  let game = current;

  if (current.status === 'ACTIVE' && current.creatorReady && current.joinerReady) {
    const coinResult = randomInt(0, 2) === 0 ? 'HEADS' : 'TAILS';
    const winnerId = coinResult === current.creatorSide ? current.creator : current.joiner;
    game = await Game.findOneAndUpdate(
      {
        _id: gameId,
        status: 'ACTIVE',
        creatorReady: true,
        joinerReady: true,
      },
      {
        $set: {
          status: 'SETTLING',
          result: coinResult,
          winner: winnerId,
        },
      },
      { new: true },
    );
    if (!game) game = await Game.findById(gameId);
  }

  if (!game) throw new GameError('Game not found.', 404);
  if (game.status === 'COMPLETED') return toClientGame(game);
  if (game.status !== 'SETTLING') return toClientGame(game);

  await applyWalletTransaction({
    userId: game.winner,
    gameId: game._id,
    transactionId: `${game._id}:winner-payout`,
    type: 'WIN_PAYOUT',
    amount: BET_AMOUNT * 2,
  });

  const players = await User.find({ _id: { $in: [game.creator, game.joiner] } })
    .select('balance +walletTransactions');
  const creator = players.find((player) => player._id.equals(game.creator));
  const joiner = players.find((player) => player._id.equals(game.joiner));
  const creatorBet = creator?.walletTransactions.find((entry) => entry.transactionId === `${game._id}:creator-bet`);
  const joinerBet = joiner?.walletTransactions.find((entry) => entry.transactionId === `${game._id}:joiner-bet`);
  const winnerPayout = players
    .find((player) => player._id.equals(game.winner))
    ?.walletTransactions.find((entry) => entry.transactionId === `${game._id}:winner-payout`);

  if (!creatorBet || !joinerBet || !winnerPayout) {
    throw new GameError('Wallet settlement is pending recovery.', 503);
  }

  const completed = await Game.findOneAndUpdate(
    { _id: game._id, status: 'SETTLING' },
    {
      $set: {
        status: 'COMPLETED',
        creatorBalanceAfter: game.winner.equals(game.creator) ? winnerPayout.balanceAfter : creatorBet.balanceAfter,
        joinerBalanceAfter: game.winner.equals(game.joiner) ? winnerPayout.balanceAfter : joinerBet.balanceAfter,
        completedAt: new Date(),
      },
    },
    { new: true },
  );
  const response = await toClientGame(completed || (await Game.findById(game._id)));
  emitGame(io, 'game:result', response);
  await emitWalletAndLeaderboard(io, game.creator);
  await emitWalletAndLeaderboard(io, game.joiner);
  return response;
}

async function markReady(gameId, user, io) {
  let game = await Game.findById(gameId);
  if (!game) throw new GameError('Game not found.', 404);

  const userId = user._id.toString();
  const isCreator = game.creator.toString() === userId;
  const isJoiner = game.joiner?.toString() === userId;
  if (!isCreator && !isJoiner) throw new GameError('You are not a player in this game.', 403);

  if (game.status === 'COMPLETED') return toClientGame(game);
  if (game.status === 'SETTLING') return settleGame(game._id, io);
  if (game.status !== 'ACTIVE') throw new GameError('Waiting for another player to join.', 409);

  const readyField = isCreator ? 'creatorReady' : 'joinerReady';
  game = await Game.findOneAndUpdate(
    { _id: gameId, status: 'ACTIVE' },
    { $set: { [readyField]: true } },
    { new: true },
  );

  if (!game) {
    game = await Game.findById(gameId);
    if (game?.status === 'SETTLING') return settleGame(gameId, io);
    if (game?.status === 'COMPLETED') return toClientGame(game);
    if (!game) throw new GameError('Game not found.', 404);
  }

  const response = await toClientGame(game);
  emitGame(io, 'game:updated', response);
  if (game.creatorReady && game.joinerReady) return settleGame(game._id, io);
  return response;
}

async function getOpenGames(user) {
  const games = await Game.find({ status: 'OPEN', invitedUser: user._id })
    .populate('creator', 'username')
    .sort({ createdAt: -1 });
  return Promise.all(games.map(toClientGame));
}

async function getGameForPlayer(gameId, user) {
  const game = await Game.findById(gameId);
  if (!game) throw new GameError('Game not found.', 404);
  const userId = user._id.toString();
  if (game.creator.toString() !== userId && game.joiner?.toString() !== userId) {
    throw new GameError('You are not a player in this game.', 403);
  }
  return toClientGame(game);
}

async function getMyGames(user) {
  const games = await Game.find({
    $or: [{ creator: user._id }, { joiner: user._id }],
    status: { $in: ['ACTIVE', 'SETTLING', 'COMPLETED'] },
  }).sort({ updatedAt: -1 });
  return Promise.all(games.map(toClientGame));
}

async function getMyWallet(userId) {
  const user = await User.findById(userId).select('username balance +walletTransactions');
  if (!user) throw new GameError('Player account was not found.', 404);
  return {
    balance: user.balance,
    transactions: [...user.walletTransactions].sort((a, b) => b.createdAt - a.createdAt),
  };
}

async function recoverPendingGames(io) {
  const creatingGames = await Game.find({ status: 'CREATING' });
  for (const game of creatingGames) {
    try {
      await applyWalletTransaction({
        userId: game.creator,
        gameId: game._id,
        transactionId: `${game._id}:creator-bet`,
        type: 'BET_LOCK',
        amount: -BET_AMOUNT,
      });
      await Game.updateOne({ _id: game._id, status: 'CREATING' }, { $set: { status: 'OPEN' } });
      const opened = await Game.findById(game._id);
      if (opened && io) io.to(userRoom(game.invitedUser)).emit('game:new', await toClientGame(opened));
    } catch (error) {
      if (error.statusCode === 409 || error.statusCode === 404) {
        await Game.updateOne({ _id: game._id, status: 'CREATING' }, { $set: { status: 'CANCELLED' } });
      } else {
        console.error(`Could not recover game ${game._id}:`, error.message);
      }
    }
  }

  const joiningGames = await Game.find({ status: 'JOINING' });
  for (const game of joiningGames) {
    try {
      await applyWalletTransaction({
        userId: game.joiner,
        gameId: game._id,
        transactionId: `${game._id}:joiner-bet`,
        type: 'BET_LOCK',
        amount: -BET_AMOUNT,
      });
      await Game.updateOne({ _id: game._id, status: 'JOINING' }, { $set: { status: 'ACTIVE' } });
      const active = await Game.findById(game._id);
      if (active) emitGame(io, 'game:updated', await toClientGame(active));
    } catch (error) {
      if (error.statusCode === 409 || error.statusCode === 404) {
        await Game.updateOne(
          { _id: game._id, status: 'JOINING' },
          { $set: { status: 'OPEN', joiner: null, joinerSide: null } },
        );
      } else {
        console.error(`Could not recover game ${game._id}:`, error.message);
      }
    }
  }

  const settlingGames = await Game.find({ status: 'SETTLING' }).select('_id');
  for (const game of settlingGames) {
    try {
      await settleGame(game._id, io);
    } catch (error) {
      console.error(`Could not settle game ${game._id}:`, error.message);
    }
  }
}

module.exports = {
  createGame,
  emitWalletAndLeaderboard,
  getGameForPlayer,
  getLeaderboard,
  getMyGames,
  getMyWallet,
  getOpenGames,
  joinGame,
  markReady,
  recoverPendingGames,
};
