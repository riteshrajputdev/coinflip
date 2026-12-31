const mongoose = require('mongoose');
const { BET_AMOUNT } = require('../config/game');

const systemGameSchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    playerSide: { type: String, enum: ['HEADS', 'TAILS'], required: true },
    systemSide: { type: String, enum: ['HEADS', 'TAILS'], required: true },
    bet: { type: Number, required: true, enum: [BET_AMOUNT], default: BET_AMOUNT },
    result: { type: String, enum: ['HEADS', 'TAILS'], required: true },
    playerWon: { type: Boolean, required: true },
    status: {
      type: String,
      enum: ['CREATING', 'SETTLING', 'COMPLETED', 'CANCELLED'],
      required: true,
      default: 'CREATING',
    },
    playerBalanceAfter: { type: Number, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

systemGameSchema.index({ player: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('SystemGame', systemGameSchema);
