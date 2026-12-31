const mongoose = require('mongoose');
const User = require('../models/User');
const { BET_AMOUNT, STARTING_BALANCE } = require('../config/game');

class WalletError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function applyWalletTransaction({ userId, gameId, transactionId, type, amount }) {
  const filter = {
    _id: userId,
    'walletTransactions.transactionId': { $ne: transactionId },
  };
  if (amount < 0) {
    filter.balance = { $gte: Math.abs(amount) };
  }

  const transaction = {
    transactionId,
    gameId: gameId.toString(),
    type,
    amount,
    createdAt: new Date(),
  };

  const user = await User.findOneAndUpdate(
    filter,
    [
      {
        $set: {
          balance: { $add: ['$balance', amount] },
          walletTransactions: {
            $concatArrays: [
              { $ifNull: ['$walletTransactions', []] },
              [
                {
                  $mergeObjects: [
                    { $literal: transaction },
                    { balanceAfter: { $add: ['$balance', amount] } },
                  ],
                },
              ],
            ],
          },
        },
      },
    ],
    { new: true, select: 'username balance' },
  );

  if (user) {
    return { user, alreadyApplied: false };
  }

  const existingUser = await User.findById(userId).select('+walletTransactions');
  if (!existingUser) {
    throw new WalletError('Player account was not found.', 404);
  }

  if (existingUser.walletTransactions.some((entry) => entry.transactionId === transactionId)) {
    return { user: existingUser, alreadyApplied: true };
  }

  if (amount < 0 && existingUser.balance < Math.abs(amount)) {
    throw new WalletError('Insufficient wallet balance.', 409);
  }

  throw new WalletError('Wallet transaction could not be applied.', 409);
}

async function refillWallet(userId) {
  const transactionId = `refill:${new mongoose.Types.ObjectId()}`;
  const transaction = {
    transactionId,
    gameId: transactionId,
    type: 'REFILL',
    createdAt: new Date(),
  };
  const user = await User.findOneAndUpdate(
    { _id: userId, balance: { $lt: BET_AMOUNT } },
    [
      {
        $set: {
          balance: { $literal: STARTING_BALANCE },
          walletTransactions: {
            $concatArrays: [
              { $ifNull: ['$walletTransactions', []] },
              [
                {
                  $mergeObjects: [
                    { $literal: transaction },
                    {
                      amount: { $subtract: [STARTING_BALANCE, { $ifNull: ['$balance', 0] }] },
                      balanceAfter: { $literal: STARTING_BALANCE },
                    },
                  ],
                },
              ],
            ],
          },
        },
      },
    ],
    { new: true, select: 'username balance' },
  );

  if (user) return user;

  const existingUser = await User.findById(userId).select('balance');
  if (!existingUser) throw new WalletError('Player account was not found.', 404);
  throw new WalletError('Free refill is available only when your balance is below the 10-point bet.', 409);
}

module.exports = { applyWalletTransaction, refillWallet, WalletError };
