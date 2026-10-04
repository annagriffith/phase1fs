const express = require('express');
const cors = require('cors');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { connectToMongoDB, getMongoDatabase } = require('./mongodb');
const { assertJwtSecret, createAuthToken, createAuthenticateRequest } = require('./auth');
const { hashPassword, verifyPassword } = require('./passwords');
const { createChatSocketServer, initializeChatMessages, roomName } = require('./chat-socket');
const {
  initializeMongoStore,
  readDataStore,
  saveDataStore,
  saveUsers: persistUsers,
  saveGroups: persistGroups,
  saveChannels: persistChannels,
  saveRequests: persistRequests,
  saveAuditLogs: persistAuditLogs,
  flushMongoWrites,
} = require('./mongo-store');

const app = express();
const httpServer = http.createServer(app);
const PORT = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET;
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
let chatIo;

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOADS_DIR),
    filename: (_req, _file, callback) => callback(null, `${crypto.randomUUID()}.upload`),
  }),
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: (_req, file, callback) => {
    callback(null, ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.mimetype));
  },
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false }));
app.use('/api', createAuthenticateRequest({ getDatabase: getMongoDatabase, secret: jwtSecret }));

function loadUsers() {
  return readDataStore().users.map(ensureDateOfBirth);
}

function ensureDateOfBirth(user) {
  if (!user.dateOfBirth && Number.isFinite(Number(user.age))) {
    const birthYear = new Date().getFullYear() - Number(user.age);
    user.dateOfBirth = `${birthYear}-01-01`;
  }
  return user;
}

function saveUsers(users) {
  return persistUsers(getMongoDatabase(), users);
}

function loadGroups() {
  return readDataStore().groups;
}

function saveGroups(groups) {
  return persistGroups(getMongoDatabase(), groups);
}

function loadChannels() {
  return readDataStore().channels;
}

function saveChannels(channels) {
  return persistChannels(getMongoDatabase(), channels);
}

function loadRequests() {
  return readDataStore().requests;
}

function saveRequests(requests) {
  return persistRequests(getMongoDatabase(), requests);
}

function loadAuditLogs() {
  return readDataStore().auditLogs;
}

function saveAuditLogs(auditLogs) {
  return persistAuditLogs(getMongoDatabase(), auditLogs);
}

function writeDataStore(data) {
  return saveDataStore(getMongoDatabase(), data);
}

function nextId(items) {
  return items.length ? Math.max(...items.map((item) => Number(item.id) || 0)) + 1 : 1;
}

function toId(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : NaN;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function isValidText(value, minimumLength, maximumLength) {
  return typeof value === 'string' && value.length >= minimumLength && value.length <= maximumLength;
}

function getUserAge(user) {
  if (user.dateOfBirth) {
    const birthDate = new Date(`${user.dateOfBirth}T00:00:00`);
    const today = new Date();
    return today.getFullYear() - birthDate.getFullYear() - ((today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) ? 1 : 0);
  }
  return Number(user.age);
}

function isValidDateOfBirth(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  const today = new Date();
  const age = getUserAge({ dateOfBirth: value });
  return !Number.isNaN(date.getTime()) && date <= today && age >= 1 && age <= 120;
}

function isValidMinimumAge(age) {
  return Number.isInteger(age) && age >= 1 && age <= 120;
}

function isValidThemeColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function getUserById(users, userId) {
  return users.find((user) => user.id === userId);
}

function getRequester(req, users) {
  return req.authUser || null;
}

function isGroupAdmin(group, userId) {
  return Array.isArray(group.adminIds) && group.adminIds.includes(userId);
}

function canManageGroup(group, requester) {
  return isGroupAdmin(group, requester.id);
}

function requireRequester(req, users) {
  return getRequester(req, users);
}

function addAuditLog(action, actorUserId, targetType, targetId, details) {
  const auditLogs = loadAuditLogs();
  auditLogs.push({
    id: nextId(auditLogs),
    action,
    actorUserId,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });
  saveAuditLogs(auditLogs);
}

// Trust the file signature rather than the client-supplied MIME type or extension.
function detectImageType(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { extension: 'jpg', mimeType: 'image/jpeg' };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { extension: 'png', mimeType: 'image/png' };
  if (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a') return { extension: 'gif', mimeType: 'image/gif' };
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return { extension: 'webp', mimeType: 'image/webp' };
  return null;
}

function parseImageUpload(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (!error) return next();
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => undefined);
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Image must be smaller than 5 MB.' });
    }
    return res.status(400).json({ message: 'Only JPEG, PNG, GIF and WebP images are supported.' });
  });
}

app.post('/api/chat/images', parseImageUpload, async (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.body.groupId);
  const channelId = toId(req.body.channelId);
  const caption = String(req.body.caption || '').trim();

  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (Number.isNaN(groupId) || Number.isNaN(channelId)) {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(400).json({ message: 'Invalid group or channel.' });
  }
  if (!req.file) return res.status(400).json({ message: 'Please select a JPEG, PNG, GIF or WebP image.' });
  if (caption.length > 500) {
    await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(400).json({ message: 'Image captions must be 500 characters or fewer.' });
  }

  const group = loadGroups().find((item) => item.id === groupId);
  const channel = loadChannels().find((item) => item.id === channelId && item.groupId === groupId);
  const authorized = group && channel && !requester.banned && !(group.bannedUserIds || []).includes(requester.id)
    && (group.memberIds || []).includes(requester.id) && (channel.memberIds || []).includes(requester.id);
  if (!authorized) {
    await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(403).json({ message: 'You are not allowed to upload to this channel.' });
  }

  const fileBuffer = await fs.promises.readFile(req.file.path);
  const imageType = detectImageType(fileBuffer);
  if (!imageType) {
    await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(400).json({ message: 'The uploaded file is not a valid supported image.' });
  }

  const filename = `${crypto.randomUUID()}.${imageType.extension}`;
  const finalPath = path.join(UPLOADS_DIR, filename);
  await fs.promises.rename(req.file.path, finalPath);

  try {
    const collection = getMongoDatabase().collection('chatMessages');
    const latest = await collection.findOne({}, { sort: { id: -1 }, projection: { id: 1 } });
    const message = {
      id: Number(latest?.id || 0) + 1,
      groupId,
      channelId,
      senderId: requester.id,
      senderName: `${requester.firstName} ${requester.lastName}`.trim(),
      senderProfileImageUrl: requester.profileImageUrl,
      type: 'image',
      content: `/uploads/${filename}`,
      imageUrl: `/uploads/${filename}`,
      caption,
      mimeType: imageType.mimeType,
      createdAt: new Date().toISOString(),
    };
    await collection.insertOne(message);
    const publicMessage = { ...message };
    delete publicMessage._id;
    chatIo.to(roomName(groupId, channelId)).emit('chat-message', publicMessage);
    return res.status(201).json(publicMessage);
  } catch (error) {
    await fs.promises.unlink(finalPath).catch(() => undefined);
    throw error;
  }
});

app.post('/api/users/:userId/profile-image', parseImageUpload, async (req, res) => {
  const requester = getRequester(req, loadUsers());
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(403).json({ message: 'Private profile image access required.' });
  }
  if (!req.file) return res.status(400).json({ message: 'Please select a JPEG, PNG, GIF or WebP image.' });

  const fileBuffer = await fs.promises.readFile(req.file.path);
  const imageType = detectImageType(fileBuffer);
  if (!imageType) {
    await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(400).json({ message: 'The uploaded file is not a valid supported image.' });
  }

  const filename = `${crypto.randomUUID()}.${imageType.extension}`;
  const finalPath = path.join(UPLOADS_DIR, filename);
  await fs.promises.rename(req.file.path, finalPath);
  const users = loadUsers();
  const user = users.find((item) => item.id === userId);
  if (!user) {
    await fs.promises.unlink(finalPath).catch(() => undefined);
    return res.status(404).json({ message: 'User not found.' });
  }

  const previousUrl = user.profileImageUrl;
  user.profileImageUrl = `/uploads/${filename}`;
  try {
    saveUsers(users);
    await flushMongoWrites();
    if (previousUrl?.startsWith('/uploads/')) {
      await fs.promises.unlink(path.join(UPLOADS_DIR, path.basename(previousUrl))).catch(() => undefined);
    }
    return res.status(201).json({ profileImageUrl: user.profileImageUrl });
  } catch (error) {
    await fs.promises.unlink(finalPath).catch(() => undefined);
    throw error;
  }
});

app.use((req, res, next) => {
  const sendJson = res.json.bind(res);
  res.json = (body) => {
    flushMongoWrites()
      .then(() => sendJson(body))
      .catch((error) => {
        console.error(`[database] ${error.message}`);
        if (!res.headersSent) {
          res.status(500);
          sendJson({ message: 'Database operation failed.' });
        }
      });
    return res;
  };
  next();
});

app.get('/api/test', (req, res) => {
  res.json({
    message: 'Better Chat server is working',
  });
});

app.post('/api/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }

  const user = loadUsers().find((candidate) => candidate.email.toLowerCase() === email);

  if (!user || user.banned || !(await verifyPassword(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const { password: omittedPassword, ...safeUser } = user;
  return res.json({ user: safeUser, token: createAuthToken(user.id, jwtSecret) });
});

app.post('/api/register', async (req, res) => {
  const firstName = String(req.body.firstName || '').trim();
  const lastName = String(req.body.lastName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const dateOfBirth = String(req.body.dateOfBirth || '').trim();
  const password = String(req.body.password || '');

  if (!isValidText(firstName, 1, 80) || !isValidText(lastName, 1, 80) || !isValidEmail(email) || !dateOfBirth || !password) {
    return res.status(400).json({ message: 'Enter valid registration details.' });
  }

  if (!isValidDateOfBirth(dateOfBirth)) {
    return res.status(400).json({ message: 'Date of birth must describe an age between 1 and 120.' });
  }

  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
  }

  const data = readDataStore();
  if (data.users.some((user) => user.email.toLowerCase() === email) || data.bannedEmails.includes(email)) {
    return res.status(409).json({ message: 'Email is already registered.' });
  }

  if (String(req.body.role || '').trim() === 'superAdmin') {
    // New accounts are always regular users; the seeded account is the only Super Admin.
    if (req.body.role) return res.status(400).json({ message: 'New accounts cannot choose an administrator role.' });
  }

  const user = {
    id: nextId(data.users),
    email,
    password: await hashPassword(password),
    firstName,
    lastName,
    dateOfBirth,
    role: 'user',
    banned: false,
  };

  data.users.push(user);
  writeDataStore(data);

  const { password: omittedPassword, ...safeUser } = user;
  return res.status(201).json(safeUser);
});

app.get('/api/users/:userId/profile', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) return res.status(403).json({ message: 'Private profile access required.' });
  const user = loadUsers().find((item) => item.id === userId);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const { password, ...safeUser } = user;
  return res.json(safeUser);
});

app.put('/api/users/:userId/profile', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) return res.status(403).json({ message: 'Private profile access required.' });
  const user = users.find((item) => item.id === userId);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const firstName = String(req.body.firstName ?? user.firstName).trim();
  const lastName = String(req.body.lastName ?? user.lastName).trim();
  const dateOfBirth = req.body.dateOfBirth !== undefined ? String(req.body.dateOfBirth).trim() : user.dateOfBirth;
  const password = req.body.password !== undefined ? String(req.body.password) : user.password;
  if (!isValidText(firstName, 1, 80) || !isValidText(lastName, 1, 80) || !isValidDateOfBirth(dateOfBirth) || !password) return res.status(400).json({ message: 'Enter valid profile details.' });
  if (req.body.password !== undefined && (password.length < 8 || password.length > 128)) return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
  user.firstName = firstName; user.lastName = lastName; user.dateOfBirth = dateOfBirth; delete user.age;
  if (req.body.password !== undefined) user.password = await hashPassword(password);
  saveUsers(users);
  addAuditLog('profile_updated', requester.id, 'user', user.id, {});
  const { password: omittedPassword, ...safeUser } = user;
  return res.json(safeUser);
});

app.get('/api/groups', (req, res) => {
  const groups = loadGroups();
  res.json(groups);
});

app.post('/api/groups', (req, res) => {
  return res.status(405).json({ message: 'Groups must be created by approving a group request.' });
});

app.delete('/api/groups/:groupId/members/:userId', async (req, res) => {
  const requester = requireRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const userId = toId(req.params.userId);
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!canManageGroup(group, requester)) return res.status(403).json({ message: 'Not allowed to manage this group.' });
  if ((group.adminIds || []).includes(userId) && group.adminIds.length <= 1) return res.status(400).json({ message: 'The final group admin cannot be removed.' });
  if (!(group.memberIds || []).includes(userId)) return res.status(404).json({ message: 'User is not a group member.' });
  const revokedChannelIds = loadChannels().filter((channel) => channel.groupId === groupId && (channel.memberIds || []).includes(userId)).map((channel) => channel.id);
  group.memberIds = group.memberIds.filter((id) => id !== userId);
  group.adminIds = (group.adminIds || []).filter((id) => id !== userId);
  saveGroups(groups);
  saveChannels(loadChannels().map((channel) => channel.groupId === groupId ? { ...channel, memberIds: (channel.memberIds || []).filter((id) => id !== userId) } : channel));
  for (const channelId of revokedChannelIds) chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  addAuditLog('group_member_removed_by_admin', requester.id, 'group', groupId, { userId });
  return res.json(group);
});

app.get('/api/groups/my/:userId', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) {
    return res.status(403).json({ message: 'Private group membership access required.' });
  }
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const groups = loadGroups().filter(
    (group) => Array.isArray(group.memberIds) && group.memberIds.includes(userId)
  );

  return res.json(groups);
});

app.get('/api/groups/:groupId', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  const isMember = (group.memberIds || []).includes(requester.id);
  if (!canManage && !isMember) {
    return res.status(403).json({ message: 'Group membership is required.' });
  }

  const channels = loadChannels().filter((channel) => channel.groupId === group.id);
  const response = { ...group, channels, isGroupAdmin: isGroupAdmin(group, requester.id) };

  if (canManage || isMember) {
    response.members = (group.memberIds || [])
      .map((memberId) => {
        const user = getUserById(users, memberId);
        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
          dateOfBirth: user.dateOfBirth,
          role: user.role,
          banned: user.banned,
          isGroupAdmin: (group.adminIds || []).includes(user.id),
        };
      })
      .filter(Boolean);
  }

  if (canManage) {
    response.bannedUsers = (group.bannedUserIds || []).map((id) => getUserById(users, id)).filter(Boolean).map(({ password, ...user }) => user);
  }

  return res.json(response);
});

app.post('/api/groups/:groupId/join-request', (req, res) => {
  const users = loadUsers();
  const groups = loadGroups();
  const requests = loadRequests();
  const groupId = toId(req.params.groupId);
  const userId = req.authUser.id;

  if (Number.isNaN(userId) || Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid userId or groupId.' });
  }

  const user = getUserById(users, userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if ((group.bannedUserIds || []).includes(userId)) {
    return res.status(403).json({ message: 'User is banned from this group.' });
  }

  if ((group.memberIds || []).includes(userId)) {
    return res.status(409).json({ message: 'User is already a group member.' });
  }

  const duplicatePending = requests.find(
    (item) =>
      item.type === 'joinGroup' &&
      item.groupId === groupId &&
      item.requesterId === userId &&
      item.status === 'pending'
  );

  if (duplicatePending) {
    return res.status(409).json({ message: 'A pending join request already exists.' });
  }

  if (getUserAge(user) < Number(group.minimumAge || 0)) {
    const rejectedRequest = {
      id: nextId(requests),
      type: 'joinGroup',
      requesterId: userId,
      groupId,
      status: 'rejected',
      rejectionReason: 'User does not meet the minimum age requirement for this group.',
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };

    requests.push(rejectedRequest);
    saveRequests(requests);
    addAuditLog('join_request_rejected_age', userId, 'group', groupId, {
      minimumAge: group.minimumAge,
      userAge: getUserAge(user),
    });

    return res.status(403).json({
      message: 'User is below the minimum age for this group.',
      request: rejectedRequest,
    });
  }

  const joinRequest = {
    id: nextId(requests),
    type: 'joinGroup',
    requesterId: userId,
    groupId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  requests.push(joinRequest);
  saveRequests(requests);
  addAuditLog('join_request_created', userId, 'group', groupId, {});

  return res.status(201).json(joinRequest);
});

app.get('/api/requests/user/:userId', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) {
    return res.status(403).json({ message: 'Private request history access required.' });
  }
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const requests = loadRequests()
    .filter((item) => item.requesterId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return res.json(requests);
});

app.get('/api/groups/:groupId/join-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  return res.json(loadRequests().filter((item) => item.type === 'joinGroup' && item.groupId === groupId && item.status === 'pending'));
});

app.post('/api/groups/:groupId/join-requests/:requestId/approve', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = loadRequests();
  const joinRequest = requests.find((item) => item.id === requestId && item.type === 'joinGroup' && item.groupId === groupId && item.status === 'pending');
  if (!joinRequest) return res.status(404).json({ message: 'Pending join request not found.' });
  if ((group.bannedUserIds || []).includes(joinRequest.requesterId)) return res.status(403).json({ message: 'User is permanently banned from this group.' });
  const user = loadUsers().find((item) => item.id === joinRequest.requesterId);
  if (!user || getUserAge(user) < Number(group.minimumAge || 0)) return res.status(403).json({ message: 'User does not meet the group age requirement.' });
  group.memberIds = [...new Set([...(group.memberIds || []), user.id])];
  joinRequest.status = 'approved'; joinRequest.reviewedBy = requester.id; joinRequest.reviewedAt = new Date().toISOString();
  saveGroups(groups); saveRequests(requests); addAuditLog('join_request_approved', requester.id, 'group', groupId, { userId: user.id, requestId });
  return res.json({ message: 'Join request approved.' });
});

app.post('/api/groups/:groupId/join-requests/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = loadRequests();
  const joinRequest = requests.find((item) => item.id === requestId && item.type === 'joinGroup' && item.groupId === groupId && item.status === 'pending');
  if (!joinRequest) return res.status(404).json({ message: 'Pending join request not found.' });
  joinRequest.status = 'rejected'; joinRequest.rejectionReason = reason; joinRequest.reviewedBy = requester.id; joinRequest.reviewedAt = new Date().toISOString();
  saveRequests(requests); addAuditLog('join_request_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Join request rejected.' });
});

app.post('/api/requests/group', (req, res) => {
  const users = loadUsers();
  const requests = loadRequests();
  const requesterId = req.authUser.id;
  const requester = getUserById(users, requesterId);

  if (!requester) {
    return res.status(404).json({ message: 'Requesting user not found.' });
  }

  const proposedName = String(req.body.proposedName || '').trim();
  const description = String(req.body.description || '').trim();
  const minimumAge = toId(req.body.minimumAge);
  const themeColor = String(req.body.themeColor || '').trim();
  const message = String(req.body.message || '').trim();

  if (!proposedName || !description || Number.isNaN(minimumAge) || !themeColor) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  if (!isValidText(proposedName, 1, 100) || !isValidText(description, 1, 500) || !isValidMinimumAge(minimumAge) || !isValidThemeColor(themeColor) || message.length > 500) {
    return res.status(400).json({ message: 'Enter a valid group name, description, age and theme colour.' });
  }

  const duplicatePending = requests.find(
    (item) =>
      item.type === 'createGroup' &&
      item.requesterId === requesterId &&
      item.status === 'pending' &&
      item.proposedName?.toLowerCase() === proposedName.toLowerCase()
  );

  if (duplicatePending) {
    return res.status(409).json({ message: 'A similar pending group request already exists.' });
  }

  const groupRequest = {
    id: nextId(requests),
    type: 'createGroup',
    requesterId,
    proposedName,
    description,
    minimumAge,
    themeColor,
    message,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  requests.push(groupRequest);
  saveRequests(requests);
  addAuditLog('group_request_created', requesterId, 'request', groupRequest.id, {
    proposedName,
  });

  return res.status(201).json(groupRequest);
});

app.get('/api/admin/group-requests', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  const pendingRequests = loadRequests().filter(
    (item) => item.type === 'createGroup' && item.status === 'pending'
  );

  return res.json(pendingRequests.map((request) => {
    const user = getUserById(users, request.requesterId);
    return { ...request, requesterName: user ? `${user.firstName} ${user.lastName}` : 'Unknown user', requesterEmail: user?.email || '' };
  }));
});

app.post('/api/admin/group-requests/:requestId/approve', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const requestId = toId(req.params.requestId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  if (Number.isNaN(requestId)) {
    return res.status(400).json({ message: 'Invalid requestId.' });
  }

  const requests = loadRequests();
  const groups = loadGroups();
  const groupRequest = requests.find((item) => item.id === requestId);

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be approved.' });
  }

  const targetUser = getUserById(users, groupRequest.requesterId);
  if (!targetUser) {
    return res.status(400).json({ message: 'Requesting user no longer exists.' });
  }

  const duplicateGroup = groups.find(
    (group) => group.name.toLowerCase() === String(groupRequest.proposedName).toLowerCase()
  );
  if (duplicateGroup) {
    return res.status(409).json({ message: 'A group with this name already exists.' });
  }

  const newGroup = {
    id: nextId(groups),
    name: groupRequest.proposedName,
    description: groupRequest.description,
    minimumAge: Number(groupRequest.minimumAge),
    themeColor: groupRequest.themeColor,
    memberIds: [groupRequest.requesterId],
    adminIds: [groupRequest.requesterId],
    channelIds: [],
    bannedUserIds: [],
  };

  groups.push(newGroup);
  groupRequest.status = 'approved';
  groupRequest.reviewedBy = requester.id;
  groupRequest.reviewedAt = new Date().toISOString();

  saveGroups(groups);
  saveRequests(requests);
  addAuditLog('group_request_approved', requester.id, 'group', newGroup.id, {
    requestId,
    requesterId: groupRequest.requesterId,
  });

  return res.json({
    message: 'Group request approved.',
    group: newGroup,
  });
});

app.post('/api/admin/group-requests/:requestId/reject', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const requestId = toId(req.params.requestId);
  const rejectionReason = String(req.body.rejectionReason || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  if (Number.isNaN(requestId)) {
    return res.status(400).json({ message: 'Invalid requestId.' });
  }

  if (!isValidText(rejectionReason, 1, 500)) {
    return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  }

  const requests = loadRequests();
  const groupRequest = requests.find((item) => item.id === requestId);

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be rejected.' });
  }

  groupRequest.status = 'rejected';
  groupRequest.rejectionReason = rejectionReason;
  groupRequest.reviewedBy = requester.id;
  groupRequest.reviewedAt = new Date().toISOString();

  saveRequests(requests);
  addAuditLog('group_request_rejected', requester.id, 'request', requestId, {
    rejectionReason,
  });

  return res.json({ message: 'Group request rejected.' });
});

app.put('/api/groups/:groupId', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const updatedName = req.body.name !== undefined ? String(req.body.name).trim() : group.name;
  const updatedDescription =
    req.body.description !== undefined ? String(req.body.description).trim() : group.description;
  const updatedThemeColor =
    req.body.themeColor !== undefined ? String(req.body.themeColor).trim() : group.themeColor;
  const updatedMinimumAge =
    req.body.minimumAge !== undefined ? toId(req.body.minimumAge) : Number(group.minimumAge);

  if (!isValidText(updatedName, 1, 100) || !isValidText(updatedDescription, 1, 500) || !isValidThemeColor(updatedThemeColor) || !isValidMinimumAge(updatedMinimumAge)) {
    return res.status(400).json({ message: 'Enter a valid group name, description, age and theme colour.' });
  }

  const previousMinimumAge = Number(group.minimumAge);
  const removedMemberIds = updatedMinimumAge > previousMinimumAge
    ? (group.memberIds || []).filter((memberId) => {
        const member = getUserById(users, memberId);
        return member && getUserAge(member) < updatedMinimumAge;
      })
    : [];

  const remainingAdminIds = (group.adminIds || []).filter((adminId) => !removedMemberIds.includes(adminId));
  if (updatedMinimumAge > previousMinimumAge && remainingAdminIds.length === 0) {
    return res.status(400).json({
      message:
        'This minimum age change would remove all group admins. Assign another eligible admin first.',
    });
  }

  group.name = updatedName;
  group.description = updatedDescription;
  group.themeColor = updatedThemeColor;
  group.minimumAge = updatedMinimumAge;

  if (removedMemberIds.length > 0) {
    group.memberIds = group.memberIds.filter((memberId) => !removedMemberIds.includes(memberId));
    group.adminIds = remainingAdminIds;
  }

  const channels = loadChannels();
  channels.forEach((channel) => {
    if (channel.groupId === group.id && removedMemberIds.length > 0) {
      channel.memberIds = (channel.memberIds || []).filter((memberId) => !removedMemberIds.includes(memberId));
    }
  });

  saveGroups(groups);
  saveChannels(channels);
  for (const userId of removedMemberIds) {
    for (const channel of channels.filter((item) => item.groupId === group.id && !(item.memberIds || []).includes(userId))) {
      chatIo?.revokeUserFromChannel(userId, group.id, channel.id);
    }
  }
  addAuditLog('group_updated', requester.id, 'group', group.id, {
    previousMinimumAge,
    updatedMinimumAge,
    removedMemberIds,
  });

  return res.json({
    message: 'Group updated successfully.',
    group,
    removedMemberIds,
  });
});

app.post('/api/groups/:groupId/admins/:userId/promote', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = isGroupAdmin(group, requester.id);
  if (!canManage) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  if (!(group.memberIds || []).includes(targetUserId)) {
    return res.status(400).json({ message: 'Target user is not a group member.' });
  }

  if ((group.adminIds || []).includes(targetUserId)) {
    return res.status(409).json({ message: 'Target user is already a group admin.' });
  }

  group.adminIds = [...(group.adminIds || []), targetUserId];
  saveGroups(groups);
  addAuditLog('group_admin_promoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'User promoted to group admin.' });
});

app.post('/api/groups/:groupId/admins/:userId/demote', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = isGroupAdmin(group, requester.id);
  if (!canManage) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  if (!(group.adminIds || []).includes(targetUserId)) {
    return res.status(404).json({ message: 'Target user is not a group admin.' });
  }

  if ((group.adminIds || []).length <= 1) {
    return res.status(400).json({ message: 'The final group admin cannot be demoted.' });
  }

  group.adminIds = group.adminIds.filter((adminId) => adminId !== targetUserId);
  saveGroups(groups);
  addAuditLog('group_admin_demoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'Group admin demoted.' });
});

app.get('/api/groups/:groupId/channels', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const group = loadGroups().find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if (!requester || !(group.memberIds || []).includes(requester.id) || (group.bannedUserIds || []).includes(requester.id)) {
    return res.status(403).json({ message: 'Group membership is required.' });
  }

  return res.json(loadChannels().filter((channel) => channel.groupId === groupId));
});

app.get('/api/groups/:groupId/channels/:channelId', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const group = loadGroups().find((item) => item.id === groupId);
  const channel = loadChannels().find((item) => item.id === channelId && item.groupId === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !channel) return res.status(404).json({ message: 'Channel not found.' });
  if (!(group.memberIds || []).includes(requester.id) || (group.bannedUserIds || []).includes(requester.id)) return res.status(403).json({ message: 'Group membership is required.' });
  const users = loadUsers().filter((user) => (channel.memberIds || []).includes(user.id)).map(({ password, ...user }) => ({ ...user, isGroupAdmin: (group.adminIds || []).includes(user.id) }));
  return res.json({ ...channel, groupName: group.name, themeColor: group.themeColor, users });
});

app.post('/api/groups/:groupId/channel-requests', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }
  if (!(group.memberIds || []).includes(requester.id)) {
    return res.status(403).json({ message: 'Only group members can propose channels.' });
  }
  if (!isValidText(name, 1, 80) || !isValidText(description, 1, 500)) {
    return res.status(400).json({ message: 'Channel name and description are required and must be valid.' });
  }

  const requests = loadRequests();
  const channels = loadChannels();
  if (channels.some((channel) => channel.groupId === groupId && channel.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ message: 'A channel with this name already exists.' });
  if (requests.some((item) => item.type === 'createChannel' && item.groupId === groupId && item.proposedName.toLowerCase() === name.toLowerCase() && item.status === 'pending')) return res.status(409).json({ message: 'A pending channel request already exists.' });
  const channelRequest = { id: nextId(requests), type: 'createChannel', requesterId: requester.id, groupId, proposedName: name, description, status: 'pending', createdAt: new Date().toISOString() };
  requests.push(channelRequest);
  saveRequests(requests);
  addAuditLog('channel_request_created', requester.id, 'group', groupId, { proposedName: name });
  return res.status(201).json(channelRequest);
});

app.get('/api/groups/:groupId/channel-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const pendingRequests = loadRequests().filter((item) => item.type === 'createChannel' && item.groupId === groupId && item.status === 'pending');
  return res.json(pendingRequests.map((request) => {
    const user = getUserById(loadUsers(), request.requesterId);
    return { ...request, requesterName: user ? `${user.firstName} ${user.lastName}` : 'Unknown user', requesterEmail: user?.email || '' };
  }));
});

app.post('/api/groups/:groupId/channel-requests/:requestId/approve', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = loadRequests();
  const channelRequest = requests.find((item) => item.id === requestId && item.type === 'createChannel' && item.groupId === groupId);
  if (!channelRequest || channelRequest.status !== 'pending') return res.status(404).json({ message: 'Pending channel request not found.' });
  if (channelRequest.requesterId === requester.id) return res.status(403).json({ message: 'The requester cannot approve their own request.' });
  const channels = loadChannels();
  const channel = { id: nextId(channels), groupId, name: channelRequest.proposedName, description: channelRequest.description, memberIds: group.memberIds || [] };
  channels.push(channel);
  group.channelIds = [...new Set([...(group.channelIds || []), channel.id])];
  channelRequest.status = 'approved';
  channelRequest.reviewedBy = requester.id;
  channelRequest.reviewedAt = new Date().toISOString();
  saveChannels(channels); saveGroups(groups); saveRequests(requests);
  addAuditLog('channel_request_approved', requester.id, 'channel', channel.id, { requestId });
  return res.json(channel);
});

app.post('/api/groups/:groupId/channel-requests/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const group = loadGroups().find((item) => item.id === groupId);
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = loadRequests();
  const channelRequest = requests.find((item) => item.id === requestId && item.type === 'createChannel' && item.groupId === groupId && item.status === 'pending');
  if (!channelRequest) return res.status(404).json({ message: 'Pending channel request not found.' });
  channelRequest.status = 'rejected'; channelRequest.rejectionReason = reason; channelRequest.reviewedBy = requester.id; channelRequest.reviewedAt = new Date().toISOString();
  saveRequests(requests); addAuditLog('channel_request_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Channel request rejected.' });
});

app.post('/api/groups/:groupId/channels', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if (!isGroupAdmin(group, requester.id)) {
    return res.status(403).json({ message: 'Group admin access required.' });
  }

  if (!isValidText(name, 1, 80) || !isValidText(description, 1, 500)) {
    return res.status(400).json({ message: 'Channel name and description are required and must be valid.' });
  }

  const channels = loadChannels();
  if (channels.some((channel) => channel.groupId === groupId && channel.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ message: 'A channel with this name already exists.' });
  }

  const channel = { id: nextId(channels), groupId, name, description, memberIds: group.memberIds || [] };
  channels.push(channel);
  group.channelIds = [...new Set([...(group.channelIds || []), channel.id])];
  saveChannels(channels);
  saveGroups(groups);
  addAuditLog('channel_created', requester.id, 'channel', channel.id, { groupId });
  return res.status(201).json(channel);
});

app.put('/api/groups/:groupId/channels/:channelId', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId) || Number.isNaN(channelId)) {
    return res.status(400).json({ message: 'Invalid groupId or channelId.' });
  }

  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  const channels = loadChannels();
  const channel = channels.find((item) => item.id === channelId && item.groupId === groupId);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const name = req.body.name !== undefined ? String(req.body.name).trim() : channel.name;
  const description = req.body.description !== undefined ? String(req.body.description).trim() : channel.description;
  if (!isValidText(name, 1, 80) || !isValidText(description, 1, 500)) {
    return res.status(400).json({ message: 'Channel name and description are required and must be valid.' });
  }
  if (channels.some((item) => item.id !== channelId && item.groupId === groupId && item.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ message: 'A channel with this name already exists.' });
  }

  channel.name = name;
  channel.description = description;
  saveChannels(channels);
  addAuditLog('channel_updated', requester.id, 'channel', channel.id, { groupId });
  return res.json(channel);
});

app.delete('/api/groups/:groupId/channels/:channelId', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  const channels = loadChannels();
  const channel = channels.find((item) => item.id === channelId && item.groupId === groupId);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const memberIds = channel.memberIds || [];
  saveChannels(channels.filter((item) => item.id !== channelId));
  group.channelIds = (group.channelIds || []).filter((id) => id !== channelId);
  saveGroups(groups);
  for (const userId of memberIds) chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  addAuditLog('channel_deleted', requester.id, 'channel', channelId, { groupId });
  return res.json({ message: 'Channel deleted.' });
});

app.post('/api/groups/:groupId/channels/:channelId/members/:userId', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const userId = toId(req.params.userId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  const channels = loadChannels();
  const channel = channels.find((item) => item.id === channelId && item.groupId === groupId);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }
  if (!Number.isInteger(userId) || !users.some((user) => user.id === userId)) {
    return res.status(404).json({ message: 'User not found.' });
  }
  if (!(group.memberIds || []).includes(userId)) {
    return res.status(400).json({ message: 'User must belong to the group first.' });
  }
  if ((channel.memberIds || []).includes(userId)) {
    return res.status(409).json({ message: 'User is already assigned to this channel.' });
  }

  channel.memberIds = [...(channel.memberIds || []), userId];
  saveChannels(channels);
  addAuditLog('channel_member_added', requester.id, 'channel', channelId, { userId, groupId });
  return res.json(channel);
});

app.delete('/api/groups/:groupId/channels/:channelId/members/:userId', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const userId = toId(req.params.userId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  const channels = loadChannels();
  const channel = channels.find((item) => item.id === channelId && item.groupId === groupId);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }
  if (!(channel.memberIds || []).includes(userId)) {
    return res.status(404).json({ message: 'User is not assigned to this channel.' });
  }

  channel.memberIds = channel.memberIds.filter((id) => id !== userId);
  saveChannels(channels);
  chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  addAuditLog('channel_member_removed', requester.id, 'channel', channelId, { userId, groupId });
  return res.json(channel);
});

app.post('/api/groups/:groupId/ban-requests', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!Number.isInteger(targetUserId) || !users.some((user) => user.id === targetUserId)) return res.status(404).json({ message: 'Target user not found.' });
  if (!(group.memberIds || []).includes(requester.id)) return res.status(403).json({ message: 'Only group members can submit ban requests.' });
  if (targetUserId === requester.id || !(group.memberIds || []).includes(targetUserId)) return res.status(400).json({ message: 'Target user must be another group member.' });
  if ((group.adminIds || []).includes(targetUserId)) return res.status(400).json({ message: 'A group admin cannot be reported for a group ban.' });
  const reason = String(req.body.reason || '').trim();
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });
  const requests = loadRequests();
  if (requests.some((item) => item.type === 'banMember' && item.groupId === groupId && item.targetUserId === targetUserId && item.status === 'pending')) return res.status(409).json({ message: 'A pending ban request already exists.' });
  const banRequest = { id: nextId(requests), type: 'banMember', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  requests.push(banRequest);
  saveRequests(requests);
  addAuditLog('group_ban_requested', requester.id, 'group', groupId, { targetUserId });
  return res.status(201).json(banRequest);
});

app.get('/api/groups/:groupId/ban-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  return res.json(loadRequests().filter((item) => item.type === 'banMember' && item.groupId === groupId && item.status === 'pending'));
});

app.post('/api/groups/:groupId/ban-requests/:requestId/approve', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = loadRequests();
  const banRequest = requests.find((item) => item.id === requestId && item.type === 'banMember' && item.groupId === groupId && item.status === 'pending');
  if (!banRequest) return res.status(404).json({ message: 'Pending ban request not found.' });
  if (banRequest.requesterId === requester.id) return res.status(403).json({ message: 'The reporter cannot approve their own request.' });
  if ((group.adminIds || []).includes(banRequest.targetUserId)) return res.status(400).json({ message: 'A group admin cannot be banned.' });
  const revokedChannelIds = loadChannels().filter((channel) => channel.groupId === groupId && (channel.memberIds || []).includes(banRequest.targetUserId)).map((channel) => channel.id);
  group.memberIds = (group.memberIds || []).filter((id) => id !== banRequest.targetUserId);
  group.adminIds = (group.adminIds || []).filter((id) => id !== banRequest.targetUserId);
  group.bannedUserIds = [...new Set([...(group.bannedUserIds || []), banRequest.targetUserId])];
  const channels = loadChannels().map((channel) => channel.groupId === groupId ? { ...channel, memberIds: (channel.memberIds || []).filter((id) => id !== banRequest.targetUserId) } : channel);
  banRequest.status = 'approved'; banRequest.reviewedBy = requester.id; banRequest.reviewedAt = new Date().toISOString();
  saveGroups(groups); saveChannels(channels); saveRequests(requests);
  for (const channelId of revokedChannelIds) chatIo?.revokeUserFromChannel(banRequest.targetUserId, groupId, channelId);
  addAuditLog('group_member_banned', requester.id, 'group', groupId, { userId: banRequest.targetUserId, requestId });
  return res.json({ message: 'User permanently banned from group.' });
});

app.post('/api/groups/:groupId/ban-requests/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = loadRequests();
  const banRequest = requests.find((item) => item.id === requestId && item.type === 'banMember' && item.groupId === groupId && item.status === 'pending');
  if (!banRequest) return res.status(404).json({ message: 'Pending ban request not found.' });
  banRequest.status = 'rejected'; banRequest.rejectionReason = reason; banRequest.reviewedBy = requester.id; banRequest.reviewedAt = new Date().toISOString();
  saveRequests(requests);
  addAuditLog('group_ban_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Ban request rejected.' });
});

app.post('/api/groups/:groupId/reports', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const reason = String(req.body.reason || '').trim();
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupId);

  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!Number.isInteger(targetUserId) || !users.some((user) => user.id === targetUserId)) return res.status(404).json({ message: 'Target user not found.' });
  if (!(group.memberIds || []).includes(requester.id)) return res.status(403).json({ message: 'Only group members can submit reports.' });
  if (targetUserId === requester.id || !(group.memberIds || []).includes(targetUserId)) return res.status(400).json({ message: 'Target user must be another group member.' });
  if ((group.adminIds || []).includes(targetUserId)) return res.status(400).json({ message: 'A group admin cannot be reported for group moderation.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });

  const requests = loadRequests();
  if (requests.some((item) => item.type === 'userReport' && item.targetUserId === targetUserId && item.groupId === groupId && item.status === 'pending')) {
    return res.status(409).json({ message: 'A pending report already exists for this user in this group.' });
  }
  const report = { id: nextId(requests), type: 'userReport', scope: 'groupModeration', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  requests.push(report);
  saveRequests(requests);
  addAuditLog('user_reported', requester.id, 'user', targetUserId, { groupId, reason });
  return res.status(201).json(report);
});

app.get('/api/groups/:groupId/reports', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  return res.json(loadRequests().filter((item) => item.type === 'userReport' && item.groupId === groupId && item.status === 'pending'));
});

app.post('/api/groups/:groupId/reports/:requestId/approve', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = loadRequests();
  const report = requests.find((item) => item.id === requestId && item.type === 'userReport' && item.groupId === groupId && item.status === 'pending');
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  report.status = 'approved'; report.reviewedBy = requester.id; report.reviewedAt = new Date().toISOString();
  saveRequests(requests);
  addAuditLog('group_report_approved', requester.id, 'request', requestId, { targetUserId: report.targetUserId });
  return res.json({ message: 'Report approved.' });
});

app.post('/api/groups/:groupId/reports/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!reason) return res.status(400).json({ message: 'A rejection reason is required.' });
  const requests = loadRequests();
  const report = requests.find((item) => item.id === requestId && item.type === 'userReport' && item.groupId === groupId && item.status === 'pending');
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  report.status = 'rejected'; report.rejectionReason = reason; report.reviewedBy = requester.id; report.reviewedAt = new Date().toISOString();
  saveRequests(requests);
  addAuditLog('group_report_rejected', requester.id, 'request', requestId, { targetUserId: report.targetUserId, rejectionReason: reason });
  return res.json({ message: 'Report rejected.' });
});

app.get('/api/admin/user-reports', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const users = loadUsers();
  const groups = loadGroups();
  return res.json(loadRequests().filter((item) => item.type === 'userReport' && item.status === 'pending' && item.scope !== 'groupModeration').map((report) => {
    const reportedUser = getUserById(users, report.targetUserId);
    const reportedBy = getUserById(users, report.requesterId);
    const group = groups.find((item) => item.id === report.groupId);
    return {
      ...report,
      reportedUserName: reportedUser ? `${reportedUser.firstName} ${reportedUser.lastName}` : `User #${report.targetUserId}`,
      reportedByName: reportedBy ? `${reportedBy.firstName} ${reportedBy.lastName}` : `User #${report.requesterId}`,
      groupName: group ? group.name : `Group #${report.groupId}`,
    };
  }));
});

app.post('/api/admin/user-reports/:requestId/review', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = loadRequests();
  const report = requests.find((item) => item.id === requestId && item.type === 'userReport' && item.status === 'pending' && item.scope !== 'groupModeration');
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  report.status = 'reviewed';
  report.reviewedBy = requester.id;
  report.reviewedAt = new Date().toISOString();
  saveRequests(requests);
  addAuditLog('user_report_reviewed', requester.id, 'user', report.targetUserId, { requestId });
  return res.json({ message: 'Report marked as reviewed.' });
});

app.post('/api/groups/:groupId/delete-user-requests', (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const targetUser = users.find((user) => user.id === targetUserId);
  if (!targetUser) return res.status(404).json({ message: 'Target user not found.' });
  if (targetUser.role === 'superAdmin') return res.status(400).json({ message: 'The Super Admin account cannot be deleted.' });
  if (targetUserId === requester.id) return res.status(400).json({ message: 'You cannot request your own account deletion.' });
  if ((group.adminIds || []).includes(targetUserId) && group.adminIds.length < 2) return res.status(400).json({ message: 'Assign another group admin before requesting this deletion.' });
  const requests = loadRequests();
  if (requests.some((item) => item.type === 'deleteUser' && item.targetUserId === targetUserId && item.status === 'pending')) return res.status(409).json({ message: 'A pending deletion request already exists.' });
  const reason = String(req.body.reason || '').trim();
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });
  const deletionRequest = { id: nextId(requests), type: 'deleteUser', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  requests.push(deletionRequest); saveRequests(requests);
  addAuditLog('user_deletion_requested', requester.id, 'user', targetUserId, { groupId });
  return res.status(201).json(deletionRequest);
});

app.get('/api/admin/delete-user-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  return res.json(loadRequests().filter((item) => item.type === 'deleteUser' && item.status === 'pending'));
});

app.post('/api/admin/delete-user-requests/:requestId/approve', async (req, res) => {
  const users = loadUsers();
  const requester = getRequester(req, users);
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = loadRequests();
  const deletionRequest = requests.find((item) => item.id === requestId && item.type === 'deleteUser' && item.status === 'pending');
  if (!deletionRequest) return res.status(404).json({ message: 'Pending deletion request not found.' });
  const target = users.find((user) => user.id === deletionRequest.targetUserId);
  if (!target) return res.status(404).json({ message: 'Target user not found.' });
  if (target.role === 'superAdmin') return res.status(400).json({ message: 'The Super Admin account cannot be deleted.' });
  const groups = loadGroups();
  if (groups.some((group) => (group.adminIds || []).length === 1 && group.adminIds[0] === target.id)) return res.status(400).json({ message: 'Assign another admin before deleting this user.' });
  const revokedMemberships = loadChannels().filter((channel) => (channel.memberIds || []).includes(target.id)).map((channel) => ({ groupId: channel.groupId, channelId: channel.id }));
  const data = readDataStore();
  data.users = users.filter((user) => user.id !== target.id);
  data.bannedEmails = [...new Set([...data.bannedEmails, target.email.toLowerCase()])];
  data.groups = groups.map((group) => ({ ...group, memberIds: (group.memberIds || []).filter((id) => id !== target.id), adminIds: (group.adminIds || []).filter((id) => id !== target.id) }));
  data.channels = data.channels.map((channel) => ({ ...channel, memberIds: (channel.memberIds || []).filter((id) => id !== target.id) }));
  deletionRequest.status = 'approved'; deletionRequest.reviewedBy = requester.id; deletionRequest.reviewedAt = new Date().toISOString();
  writeDataStore(data); saveRequests(requests);
  for (const membership of revokedMemberships) chatIo?.revokeUserFromChannel(target.id, membership.groupId, membership.channelId);
  addAuditLog('user_permanently_deleted', requester.id, 'user', target.id, { email: target.email });
  return res.json({ message: 'User permanently deleted and email blocked.' });
});

app.post('/api/admin/delete-user-requests/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = loadRequests();
  const deletionRequest = requests.find((item) => item.id === requestId && item.type === 'deleteUser' && item.status === 'pending');
  if (!deletionRequest) return res.status(404).json({ message: 'Pending deletion request not found.' });
  deletionRequest.status = 'rejected'; deletionRequest.rejectionReason = reason; deletionRequest.reviewedBy = requester.id; deletionRequest.reviewedAt = new Date().toISOString();
  saveRequests(requests);
  addAuditLog('user_deletion_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Account deletion request rejected.' });
});

app.post('/api/groups/:groupId/delete-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const groupId = toId(req.params.groupId);
  const group = loadGroups().find((item) => item.id === groupId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = loadRequests();
  if (requests.some((item) => item.type === 'deleteGroup' && item.groupId === groupId && item.status === 'pending')) return res.status(409).json({ message: 'A pending group deletion request already exists.' });
  const deletionRequest = { id: nextId(requests), type: 'deleteGroup', requesterId: requester.id, groupId, message: String(req.body.message || '').trim(), status: 'pending', createdAt: new Date().toISOString() };
  requests.push(deletionRequest); saveRequests(requests);
  addAuditLog('group_deletion_requested', requester.id, 'group', groupId, {});
  return res.status(201).json(deletionRequest);
});

app.get('/api/admin/delete-group-requests', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  return res.json(loadRequests().filter((item) => item.type === 'deleteGroup' && item.status === 'pending'));
});

app.post('/api/admin/delete-group-requests/:requestId/approve', async (req, res) => {
  const requester = getRequester(req, loadUsers());
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = loadRequests();
  const groupRequest = requests.find((item) => item.id === requestId && item.type === 'deleteGroup' && item.status === 'pending');
  if (!groupRequest) return res.status(404).json({ message: 'Pending group deletion request not found.' });
  const groups = loadGroups();
  const group = groups.find((item) => item.id === groupRequest.groupId);
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  const revokedMemberships = loadChannels().filter((channel) => channel.groupId === group.id).flatMap((channel) => (channel.memberIds || []).map((userId) => ({ userId, channelId: channel.id })));
  const channels = loadChannels().filter((channel) => channel.groupId !== group.id);
  groupRequest.status = 'approved'; groupRequest.reviewedBy = requester.id; groupRequest.reviewedAt = new Date().toISOString();
  saveGroups(groups.filter((item) => item.id !== group.id)); saveChannels(channels); saveRequests(requests);
  for (const membership of revokedMemberships) chatIo?.revokeUserFromChannel(membership.userId, group.id, membership.channelId);
  addAuditLog('group_deleted', requester.id, 'group', group.id, { requestId });
  return res.json({ message: 'Group deleted.' });
});

app.post('/api/admin/delete-group-requests/:requestId/reject', (req, res) => {
  const requester = getRequester(req, loadUsers());
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  if (!reason) return res.status(400).json({ message: 'A rejection reason is required.' });
  const requests = loadRequests();
  const groupRequest = requests.find((item) => item.id === requestId && item.type === 'deleteGroup' && item.status === 'pending');
  if (!groupRequest) return res.status(404).json({ message: 'Pending group deletion request not found.' });
  groupRequest.status = 'rejected'; groupRequest.rejectionReason = reason; groupRequest.reviewedBy = requester.id; groupRequest.reviewedAt = new Date().toISOString();
  saveRequests(requests); addAuditLog('group_deletion_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Group deletion rejected.' });
});

app.get('/api/admin/users', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const groups = loadGroups();
  const channels = loadChannels();
  const groupBannedUserIds = new Set(groups.flatMap((group) => group.bannedUserIds || []));
  return res.json(loadUsers().map(({ password, ...user }) => ({
    ...user,
    groupBanned: groupBannedUserIds.has(user.id),
    groupIds: groups.filter((group) => (group.memberIds || []).includes(user.id)).map((group) => group.id),
    groupMemberships: groups.filter((group) => (group.memberIds || []).includes(user.id)).map((group) => ({ groupId: group.id, name: group.name, isAdmin: (group.adminIds || []).includes(user.id) })),
    adminGroupNames: groups.filter((group) => (group.adminIds || []).includes(user.id)).map((group) => group.name),
    channelIds: channels.filter((channel) => (channel.memberIds || []).includes(user.id)).map((channel) => channel.id),
    channelMemberships: channels.filter((channel) => (channel.memberIds || []).includes(user.id)).map((channel) => ({ channelId: channel.id, name: channel.name, groupName: groups.find((group) => group.id === channel.groupId)?.name || `Group #${channel.groupId}` })),
  })));
});

app.get('/api/admin/audit-logs', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  return res.json(loadAuditLogs().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

app.get('/api/admin/banned-emails', (req, res) => {
  const requester = getRequester(req, loadUsers());
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  return res.json(readDataStore().bannedEmails);
});

app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint not found.' });
});

app.use((error, req, res, next) => {
  console.error(`[api] ${error.message}`);
  if (res.headersSent) return next(error);
  res.status(error.code === 11000 ? 409 : 500).json({
    message: error.code === 11000 ? 'The submitted data conflicts with an existing record.' : 'An unexpected server error occurred.',
  });
});

async function startServer() {
  try {
    assertJwtSecret(jwtSecret);
    const database = await connectToMongoDB();
    await initializeMongoStore(database);
    await initializeChatMessages(database);
    chatIo = createChatSocketServer(httpServer, {
      getDatabase: getMongoDatabase,
      loadUsers,
      loadGroups,
      loadChannels,
      secret: jwtSecret,
    });
    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`[startup] ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
