const { Server } = require('socket.io');

const MAX_MESSAGE_LENGTH = 1000;
const HISTORY_LIMIT = 100;

function toId(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : NaN;
}

function roomName(groupId, channelId) {
  return `channel:${groupId}:${channelId}`;
}

function sendSocketError(socket, callback, message, code = 'BAD_REQUEST') {
  const error = { code, message };
  if (typeof callback === 'function') {
    callback({ ok: false, error });
  }
  socket.emit('socket-error', error);
}

async function runSocketHandler(socket, callback, handler) {
  try {
    await handler();
  } catch (error) {
    console.error(`[socket] ${error.message}`);
    sendSocketError(socket, callback, 'A chat operation failed. Please try again.', 'SERVER_ERROR');
  }
}

function createChatSocketServer(httpServer, { getDatabase }) {
  const io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
  });
  const activeChannels = new Map();
  const sendChannelMembers = (groupId, channelId) => {
    const userIds = [...new Set([...activeChannels.values()]
      .filter((active) => active.groupId === groupId && active.channelId === channelId)
      .map((active) => active.userId))];
    io.to(roomName(groupId, channelId)).emit('channel-members', { groupId, channelId, userIds });
  };

  io.use(async (socket, next) => {
    try {
      const userId = toId(socket.handshake.auth?.userId);
      if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Missing user ID.');
      const user = await getDatabase().collection('users').findOne({ id: userId });
      if (!user || user.banned) throw new Error('Invalid user ID.');
      socket.userId = user.id;
      next();
    } catch {
      next(new Error('A valid user ID is required for chat.'));
    }
  });

  io.on('connection', (socket) => {
    let activeChannel = null;

    // A socket has one active room; event handlers recheck membership and derive sender identity from socket.userId.
    const leaveActiveChannel = (broadcastEvent) => {
      if (!activeChannel) return null;
      const previous = activeChannel;
      socket.leave(previous.room);
      activeChannel = null;
      activeChannels.delete(socket.id);
      const userStillPresent = [...activeChannels.values()].some((active) =>
        active.userId === socket.userId && active.groupId === previous.groupId && active.channelId === previous.channelId,
      );
      if (broadcastEvent && !userStillPresent) {
        socket.to(previous.room).emit('user-typing', {
          userId: socket.userId,
          userName: previous.userName,
          groupId: previous.groupId,
          channelId: previous.channelId,
          isTyping: false,
        });
        socket.to(previous.room).emit('user-left', {
          userId: socket.userId,
          userName: previous.userName,
          groupId: previous.groupId,
          channelId: previous.channelId,
        });
      }
      if (broadcastEvent) sendChannelMembers(previous.groupId, previous.channelId);
      return previous;
    };

    socket.on('join-channel', (payload = {}, callback) => runSocketHandler(socket, callback, async () => {
      const groupId = toId(payload.groupId);
      const channelId = toId(payload.channelId);
      const database = getDatabase();
      const [user, group, channel] = await Promise.all([
        database.collection('users').findOne({ id: socket.userId }),
        database.collection('groups').findOne({ id: groupId }),
        database.collection('channels').findOne({ id: channelId, groupId }),
      ]);

      if (Number.isNaN(groupId) || Number.isNaN(channelId)) {
        return sendSocketError(socket, callback, 'Invalid group or channel.', 'INVALID_ID');
      }
      if (!user) {
        return sendSocketError(socket, callback, 'User no longer exists.', 'UNAUTHORIZED');
      }
      if (!group || !channel) {
        return sendSocketError(socket, callback, 'Channel not found.', 'NOT_FOUND');
      }
      if (user.banned || (group.bannedUserIds || []).includes(user.id)) {
        return sendSocketError(socket, callback, 'You are not allowed to join this channel.', 'FORBIDDEN');
      }
      if (!(group.memberIds || []).includes(user.id) || !(channel.memberIds || []).includes(user.id)) {
        return sendSocketError(socket, callback, 'You must be a channel member to join.', 'FORBIDDEN');
      }

      const nextRoom = roomName(groupId, channelId);
      if (activeChannel?.room === nextRoom) {
        if (typeof callback === 'function') callback({ ok: true, alreadyJoined: true });
        return;
      }

      leaveActiveChannel(true);
      socket.join(nextRoom);
      activeChannel = {
        userId: user.id,
        room: nextRoom,
        groupId,
        channelId,
        userName: `${user.firstName} ${user.lastName}`.trim(),
      };
      activeChannels.set(socket.id, {
        userId: user.id,
        groupId,
        channelId,
        leave: (broadcastEvent = true) => leaveActiveChannel(broadcastEvent),
      });
      sendChannelMembers(groupId, channelId);

      const messages = await getDatabase()
        .collection('chatMessages')
        .find({ groupId, channelId }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(HISTORY_LIMIT)
        .toArray();
      messages.reverse();

      socket.emit('channel-history', messages);
      socket.to(nextRoom).emit('user-joined', {
        userId: user.id,
        userName: activeChannel.userName,
        groupId,
        channelId,
      });
      if (typeof callback === 'function') callback({ ok: true, groupId, channelId });
    }));

    socket.on('typing', (payload = {}, callback) => runSocketHandler(socket, callback, async () => {
      if (!activeChannel) {
        return sendSocketError(socket, callback, 'Join a channel before sending typing status.', 'NOT_IN_CHANNEL');
      }
      if (typeof payload.isTyping !== 'boolean') {
        return sendSocketError(socket, callback, 'Typing status must be true or false.', 'INVALID_TYPING_STATUS');
      }

      const database = getDatabase();
      const [user, group, channel] = await Promise.all([
        database.collection('users').findOne({ id: socket.userId }),
        database.collection('groups').findOne({ id: activeChannel.groupId }),
        database.collection('channels').findOne({ id: activeChannel.channelId, groupId: activeChannel.groupId }),
      ]);
      if (!user || !group || !channel || user.banned || (group.bannedUserIds || []).includes(user.id) || !(group.memberIds || []).includes(user.id) || !(channel.memberIds || []).includes(user.id)) {
        return sendSocketError(socket, callback, 'You are no longer authorized for this channel.', 'FORBIDDEN');
      }

      socket.to(activeChannel.room).emit('user-typing', {
        userId: user.id,
        userName: `${user.firstName} ${user.lastName}`.trim(),
        groupId: activeChannel.groupId,
        channelId: activeChannel.channelId,
        isTyping: payload.isTyping,
      });
      if (typeof callback === 'function') callback({ ok: true });
    }));

    socket.on('send-message', (payload = {}, callback) => runSocketHandler(socket, callback, async () => {
      if (!activeChannel) {
        return sendSocketError(socket, callback, 'Join a channel before sending messages.', 'NOT_IN_CHANNEL');
      }

      const content = typeof payload.content === 'string' ? payload.content.trim() : '';
      const type = payload.type || 'text';
      if (type !== 'text') {
        return sendSocketError(socket, callback, 'Only text messages are supported in this step.', 'UNSUPPORTED_TYPE');
      }
      if (!content || content.length > MAX_MESSAGE_LENGTH) {
        return sendSocketError(socket, callback, 'Message must be between 1 and 1000 characters.', 'INVALID_MESSAGE');
      }

      const database = getDatabase();
      const [user, group, channel] = await Promise.all([
        database.collection('users').findOne({ id: socket.userId }),
        database.collection('groups').findOne({ id: activeChannel.groupId }),
        database.collection('channels').findOne({ id: activeChannel.channelId, groupId: activeChannel.groupId }),
      ]);
      if (!user || !group || !channel || user.banned || (group.bannedUserIds || []).includes(user.id) || !(group.memberIds || []).includes(user.id) || !(channel.memberIds || []).includes(user.id)) {
        return sendSocketError(socket, callback, 'You are no longer authorized for this channel.', 'FORBIDDEN');
      }

      const collection = getDatabase().collection('chatMessages');
      const latest = await collection.findOne({}, { sort: { id: -1 }, projection: { id: 1 } });
      const message = {
        id: Number(latest?.id || 0) + 1,
        groupId: activeChannel.groupId,
        channelId: activeChannel.channelId,
        senderId: user.id,
        senderName: `${user.firstName} ${user.lastName}`.trim(),
        senderProfileImageData: user.profileImageData,
        type: 'text',
        content,
        createdAt: new Date().toISOString(),
      };

      await collection.insertOne(message);
      const publicMessage = { ...message };
      delete publicMessage._id;
      io.to(activeChannel.room).emit('chat-message', publicMessage);
      if (typeof callback === 'function') callback({ ok: true, message: publicMessage });
    }));

    socket.on('leave-channel', (callback) => {
      leaveActiveChannel(true);
      if (typeof callback === 'function') callback({ ok: true });
    });

    socket.on('disconnect', () => {
      leaveActiveChannel(true);
    });
  });

  io.revokeUserFromChannel = (userId, groupId, channelId) => {
    const matchingSockets = [...activeChannels.values()].filter((active) =>
      active.userId === userId && active.groupId === groupId && active.channelId === channelId,
    );
    const previous = matchingSockets[0]?.leave(false);
    for (const active of matchingSockets.slice(1)) active.leave(false);

    if (previous) {
      io.to(previous.room).emit('user-typing', {
        userId,
        userName: previous.userName,
        groupId,
        channelId,
        isTyping: false,
      });
      io.to(previous.room).emit('user-left', {
        userId,
        userName: previous.userName,
        groupId,
        channelId,
      });
      sendChannelMembers(groupId, channelId);
    }
    return matchingSockets.length;
  };

  return io;
}

async function initializeChatMessages(database) {
  await Promise.all([
    database.collection('chatMessages').createIndex({ id: 1 }, { unique: true }),
    database.collection('chatMessages').createIndex({ groupId: 1, channelId: 1, createdAt: 1 }),
  ]);
}

module.exports = {
  createChatSocketServer,
  initializeChatMessages,
  roomName,
};
