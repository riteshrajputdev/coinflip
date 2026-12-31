require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { STARTING_BALANCE } = require('../config/game');
const PREDEFINED_USERS = require('../config/predefinedUsers');
const User = require('../models/User');

async function seedUsers() {
  const seedPassword = process.env.SEED_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    throw new Error('Set SEED_PASSWORD to a password of at least 8 characters before seeding.');
  }

  await connectDB();

  try {
    const passwordHash = await bcrypt.hash(seedPassword, 12);
    let created = 0;
    let alreadyExisted = 0;

    for (const username of PREDEFINED_USERS) {
      const result = await User.updateOne(
        { username },
        {
          $setOnInsert: {
            username,
            passwordHash,
            balance: STARTING_BALANCE,
          },
        },
        { upsert: true },
      );

      if (result.upsertedCount === 1) {
        created += 1;
      } else {
        alreadyExisted += 1;
      }
    }

    console.log(`Seed complete: ${created} created, ${alreadyExisted} already existed.`);
  } finally {
    await mongoose.disconnect();
  }
}

seedUsers().catch((error) => {
  console.error('User seed failed:', error.message);
  process.exitCode = 1;
});
