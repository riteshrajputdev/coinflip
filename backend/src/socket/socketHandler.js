const jwt = require('jsonwebtoken');
const User = require('../models/User');

function registerSocketHandlers(io) {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || !process.env.JWT_SECRET) {
      return next(new Error('Authentication required.'));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload || typeof payload === 'string' || typeof payload.userId !== 'string') {
        return next(new Error('Invalid authentication token.'));
      }

      const user = await User.findById(payload.userId).select('username');
      if (!user) return next(new Error('Player account was not found.'));
      socket.data.user = { id: user._id.toString(), username: user.username };
      return next();
    } catch (error) {
      return next(new Error('Invalid or expired authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('lobby');
    socket.join(`user:${socket.data.user.id}`);
  });
}

module.exports = registerSocketHandlers;
