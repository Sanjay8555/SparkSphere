/**
 * Socket.io server configuration for real-time idea discussions and notifications.
 * Authenticates socket connections via JWT token and verifies user status in Supabase.
 */
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./env');
const { getSupabase } = require('./supabase');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((u) => u.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  const onlineUsers = new Map();

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, env.jwtSecret);
      const sb = getSupabase();
      const { data: user, error } = await sb
        .from('users')
        .select('id, name, email, role, is_blocked')
        .eq('id', decoded.id)
        .maybeSingle();

      if (error || !user || user.is_blocked) {
        return next(new Error('Invalid or blocked user'));
      }

      socket.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      next();
    } catch (_err) {
      next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { id, name, role } = socket.user;
    console.log(`[Socket] User connected: ${name} (${role}) [${socket.id}]`);

    socket.join(`user:${id}`);
    onlineUsers.set(id, (onlineUsers.get(id) || 0) + 1);

    socket.on('idea:join', (ideaId) => {
      if (ideaId && typeof ideaId === 'string') socket.join(`idea:${ideaId}`);
    });

    socket.on('idea:leave', (ideaId) => {
      if (ideaId && typeof ideaId === 'string') socket.leave(`idea:${ideaId}`);
    });

    socket.on('idea:typing', ({ ideaId, isTyping }) => {
      if (ideaId) {
        socket.to(`idea:${ideaId}`).emit('idea:typing', {
          userId: id,
          userName: name,
          isTyping: Boolean(isTyping),
        });
      }
    });

    socket.on('disconnect', () => {
      const current = onlineUsers.get(id) || 1;
      if (current <= 1) onlineUsers.delete(id);
      else onlineUsers.set(id, current - 1);
      console.log(`[Socket] User disconnected: ${name} [${socket.id}]`);
    });
  });

  ioInstance.getOnlineUserCount = () => onlineUsers.size;
  ioInstance.getOnlineUserIds = () => [...onlineUsers.keys()];
  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) ioInstance.to(`user:${userId}`).emit(event, payload);
}

function emitToIdea(ideaId, event, payload) {
  if (ioInstance && ideaId) ioInstance.to(`idea:${ideaId}`).emit(event, payload);
}

module.exports = { initSocket, getIO, emitToUser, emitToIdea };
