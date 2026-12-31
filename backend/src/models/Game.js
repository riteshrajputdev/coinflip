const mongoose = require('mongoose');
const { BET_AMOUNT } = require('../config/game');

const gameSchema = new mongoose.Schema(
  {
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    invitedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    creatorSide: { type: String, enum: ['HEADS', 'TAILS'], required: true },
    joiner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    joinerSide: { type: String, enum: ['HEADS', 'TAILS'], default: null },
    bet: { type: Number, required: true, enum: [BET_AMOUNT], default: BET_AMOUNT },
    status: {
      type: String,
      enum: ['CREATING', 'OPEN', 'JOINING', 'ACTIVE', 'SETTLING', 'COMPLETED', 'CANCELLED'],
      required: true,
      default: 'CREATING',
    },
    creatorReady: { type: Boolean, default: false },
    joinerReady: { type: Boolean, default: false },
    result: { type: String, enum: ['HEADS', 'TAILS'], default: null },
    winner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    creatorBalanceAfter: { type: Number, default: null },
    joinerBalanceAfter: { type: Number, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

gameSchema.index({ status: 1, createdAt: -1 });
gameSchema.index({ creator: 1, status: 1 });
gameSchema.index({ joiner: 1, status: 1 });

module.exports = mongoose.model('Game', gameSchema);
