const mongoose = require('mongoose');
const dns = require('node:dns');

async function ensureSrvDns(uri) {
  const match = uri.match(/^mongodb\+srv:\/\/(?:[^@]+@)?([^/?]+)/i);
  if (!match) return;

  const srvRecord = `_mongodb._tcp.${match[1]}`;
  try {
    await dns.promises.resolveSrv(srvRecord);
  } catch (error) {
    if (error.code !== 'ECONNREFUSED') throw error;
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await dns.promises.resolveSrv(srvRecord);
  }
}

const connectDB = async () => {
  try {
    await ensureSrvDns(process.env.MONGO_URI);
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
