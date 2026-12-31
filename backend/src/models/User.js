const mongoose = require('mongoose');
const PREDEFINED_USERS = require('../config/predefinedUsers');
const { STARTING_BALANCE } = require('../config/game');

const walletTransactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true },
    gameId: { type: String, required: true },
    type: { type: String, enum: ['BET_LOCK', 'WIN_PAYOUT', 'BET_REFUND', 'REFILL'], required: true },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      enum: PREDEFINED_USERS,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    balance: {
      type: Number,
      required: true,
      min: 0,
      default: STARTING_BALANCE,
    },
    walletTransactions: {
      type: [walletTransactionSchema],
      default: [],
      select: false,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('User', userSchema);
