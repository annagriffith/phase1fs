const express = require('express');
const cors = require('cors');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { connectToMongoDB, getMongoDatabase } = require('./mongodb');
const { createIdentifyRequester } = require('./auth');
const { hashPassword, verifyPassword } = require('./passwords');
const { createChatSocketServer, initializeChatMessages, roomName } = require('./chat-socket');
const { initializeMongoStore } = require('./mongo-store');

const app = express();
const httpServer = http.createServer(app);
const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' };
let chatIo;

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOADS_DIR),
    filename: (_req, _file, callback) => callback(null, `${crypto.randomUUID()}.upload`),
  }),
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: (_req, file, callback) => {
    callback(null, Object.hasOwn(IMAGE_EXTENSIONS, file.mimetype));
  },
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false }));
app.use('/api', createIdentifyRequester({ getDatabase: getMongoDatabase }));

function ensureDateOfBirth(user) {
  if (!user) return null;
  if (!user.dateOfBirth && Number.isFinite(Number(user.age))) {
    const birthYear = new Date().getFullYear() - Number(user.age);
    user.dateOfBirth = `${birthYear}-01-01`;
  }
  return user;
}

async function nextId(collectionName) {
  const latest = await getMongoDatabase().collection(collectionName).findOne({}, { sort: { id: -1 }, projection: { id: 1 } });
  return Number(latest?.id || 0) + 1;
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

function getRequester(req) {
  return req.requester || null;
}

function isGroupAdmin(group, userId) {
  return Array.isArray(group.adminIds) && group.adminIds.includes(userId);
}

function canManageGroup(group, requester) {
  return isGroupAdmin(group, requester.id);
}

async function addAuditLog(action, actorUserId, targetType, targetId, details) {
  await getMongoDatabase().collection('auditLogs').insertOne({
    id: await nextId('auditLogs'),
    action,
    actorUserId,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });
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
  const requester = getRequester(req);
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

  const database = getMongoDatabase();
  const [group, channel] = await Promise.all([
    database.collection('groups').findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
  const authorized = group && channel && !requester.banned && !(group.bannedUserIds || []).includes(requester.id)
    && (group.memberIds || []).includes(requester.id) && (channel.memberIds || []).includes(requester.id);
  if (!authorized) {
    await fs.promises.unlink(req.file.path).catch(() => undefined);
    return res.status(403).json({ message: 'You are not allowed to upload to this channel.' });
  }

  const mimeType = req.file.mimetype;
  const filename = `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[mimeType]}`;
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
      type: 'image',
      content: `/uploads/${filename}`,
      imageUrl: `/uploads/${filename}`,
      caption,
      mimeType,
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

  const user = ensureDateOfBirth(await getMongoDatabase().collection('users').findOne({ email }));

  if (!user || user.banned || !await verifyPassword(password, user.password)) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const { password: omittedPassword, ...safeUser } = user;
  return res.json({ user: safeUser });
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

  const database = getMongoDatabase();
  const [existingUser, bannedEmail] = await Promise.all([
    database.collection('users').findOne({ email }),
    database.collection('bannedEmails').findOne({ email }),
  ]);
  if (existingUser || bannedEmail) {
    return res.status(409).json({ message: 'Email is already registered.' });
  }

  if (String(req.body.role || '').trim() === 'superAdmin') {
    // New accounts are always regular users; the seeded account is the only Super Admin.
    if (req.body.role) return res.status(400).json({ message: 'New accounts cannot choose an administrator role.' });
  }

  const user = {
    id: await nextId('users'),
    email,
    password: await hashPassword(password),
    firstName,
    lastName,
    dateOfBirth,
    role: 'user',
    banned: false,
  };

  await database.collection('users').insertOne(user);

  const { password: omittedPassword, ...safeUser } = user;
  return res.status(201).json(safeUser);
});

app.get('/api/users/:userId/profile', async (req, res) => {
  const requester = getRequester(req);
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) return res.status(403).json({ message: 'Private profile access required.' });
  const user = ensureDateOfBirth(await getMongoDatabase().collection('users').findOne({ id: userId }));
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const { password, ...safeUser } = user;
  return res.json(safeUser);
});

app.put('/api/users/:userId/profile', async (req, res) => {
  const users = getMongoDatabase().collection('users');
  const requester = getRequester(req);
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) return res.status(403).json({ message: 'Private profile access required.' });
  const user = ensureDateOfBirth(await users.findOne({ id: userId }));
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const firstName = String(req.body.firstName ?? user.firstName).trim();
  const lastName = String(req.body.lastName ?? user.lastName).trim();
  const dateOfBirth = req.body.dateOfBirth !== undefined ? String(req.body.dateOfBirth).trim() : user.dateOfBirth;
  const password = req.body.password !== undefined ? String(req.body.password) : undefined;
  if (!isValidText(firstName, 1, 80) || !isValidText(lastName, 1, 80) || !isValidDateOfBirth(dateOfBirth) || (req.body.password !== undefined && !password)) return res.status(400).json({ message: 'Enter valid profile details.' });
  user.firstName = firstName; user.lastName = lastName; user.dateOfBirth = dateOfBirth; delete user.age;
  const update = { firstName, lastName, dateOfBirth };
  if (password !== undefined) update.password = await hashPassword(password);
  Object.assign(user, update);
  await users.updateOne({ id: userId }, { $set: update, $unset: { age: '' } });
  await addAuditLog('profile_updated', requester.id, 'user', user.id, {});
  const { password: omittedPassword, ...safeUser } = user;
  return res.json(safeUser);
});

app.get('/api/groups', async (req, res) => {
  const groups = await getMongoDatabase().collection('groups').find({}, { projection: { _id: 0 } }).toArray();
  res.json(groups);
});

app.post('/api/groups', (req, res) => {
  return res.status(405).json({ message: 'Groups must be created by approving a group request.' });
});

app.delete('/api/groups/:groupId/members/:userId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const userId = toId(req.params.userId);
  const groups = getMongoDatabase().collection('groups');
  const group = await groups.findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!canManageGroup(group, requester)) return res.status(403).json({ message: 'Not allowed to manage this group.' });
  if ((group.adminIds || []).includes(userId) && group.adminIds.length <= 1) return res.status(400).json({ message: 'The final group admin cannot be removed.' });
  if (!(group.memberIds || []).includes(userId)) return res.status(404).json({ message: 'User is not a group member.' });
  const channels = getMongoDatabase().collection('channels');
  const affectedChannels = await channels.find({ groupId, memberIds: userId }, { projection: { id: 1 } }).toArray();
  const revokedChannelIds = affectedChannels.map((channel) => channel.id);
  group.memberIds = group.memberIds.filter((id) => id !== userId);
  group.adminIds = (group.adminIds || []).filter((id) => id !== userId);
  await groups.updateOne({ id: groupId }, { $set: { memberIds: group.memberIds, adminIds: group.adminIds } });
  await channels.updateMany({ groupId }, { $pull: { memberIds: userId } });
  for (const channelId of revokedChannelIds) chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  await addAuditLog('group_member_removed_by_admin', requester.id, 'group', groupId, { userId });
  return res.json(group);
});

app.get('/api/groups/my/:userId', async (req, res) => {
  const requester = getRequester(req);
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) {
    return res.status(403).json({ message: 'Private group membership access required.' });
  }
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const groups = await getMongoDatabase().collection('groups').find({ memberIds: userId }, { projection: { _id: 0 } }).toArray();

  return res.json(groups);
});

app.get('/api/groups/:groupId', async (req, res) => {
  const usersCollection = getMongoDatabase().collection('users');
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const database = getMongoDatabase();
  const group = await database.collection('groups').findOne({ id: groupId });

  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  const canManage = requester.role === 'superAdmin' || isGroupAdmin(group, requester.id);
  const isMember = (group.memberIds || []).includes(requester.id);
  if (!canManage && !isMember) {
    return res.status(403).json({ message: 'Group membership is required.' });
  }

  const channels = await database.collection('channels').find({ groupId: group.id }, { projection: { _id: 0 } }).toArray();
  const response = { ...group, channels, isGroupAdmin: isGroupAdmin(group, requester.id) };

  if (canManage || isMember) {
    const members = await usersCollection.find({ id: { $in: group.memberIds || [] } }, { projection: { _id: 0, password: 0 } }).toArray();
    response.members = members
      .map((user) => {
        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          dateOfBirth: user.dateOfBirth,
          role: user.role,
          banned: user.banned,
          isGroupAdmin: (group.adminIds || []).includes(user.id),
        };
      })
      .filter(Boolean);
  }

  if (canManage) {
    response.bannedUsers = await usersCollection.find({ id: { $in: group.bannedUserIds || [] } }, { projection: { _id: 0, password: 0 } }).toArray();
  }

  return res.json(response);
});

app.post('/api/groups/:groupId/join-request', async (req, res) => {
  const database = getMongoDatabase();
  const groupId = toId(req.params.groupId);
  const userId = req.requester.id;

  if (Number.isNaN(userId) || Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid userId or groupId.' });
  }

  const user = ensureDateOfBirth(await database.collection('users').findOne({ id: userId }));
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const group = await database.collection('groups').findOne({ id: groupId });
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if ((group.bannedUserIds || []).includes(userId)) {
    return res.status(403).json({ message: 'User is banned from this group.' });
  }

  if ((group.memberIds || []).includes(userId)) {
    return res.status(409).json({ message: 'User is already a group member.' });
  }

  const requests = database.collection('requests');
  const duplicatePending = await requests.findOne({ type: 'joinGroup', groupId, requesterId: userId, status: 'pending' });

  if (duplicatePending) {
    return res.status(409).json({ message: 'A pending join request already exists.' });
  }

  if (getUserAge(user) < Number(group.minimumAge || 0)) {
    const rejectedRequest = {
      id: await nextId('requests'),
      type: 'joinGroup',
      requesterId: userId,
      groupId,
      status: 'rejected',
      rejectionReason: 'User does not meet the minimum age requirement for this group.',
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };

    await requests.insertOne(rejectedRequest);
    await addAuditLog('join_request_rejected_age', userId, 'group', groupId, {
      minimumAge: group.minimumAge,
      userAge: getUserAge(user),
    });

    return res.status(403).json({
      message: 'User is below the minimum age for this group.',
      request: rejectedRequest,
    });
  }

  const joinRequest = {
    id: await nextId('requests'),
    type: 'joinGroup',
    requesterId: userId,
    groupId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  await requests.insertOne(joinRequest);
  await addAuditLog('join_request_created', userId, 'group', groupId, {});

  return res.status(201).json(joinRequest);
});

app.get('/api/requests/user/:userId', async (req, res) => {
  const requester = getRequester(req);
  const userId = toId(req.params.userId);
  if (!requester || requester.id !== userId) {
    return res.status(403).json({ message: 'Private request history access required.' });
  }
  if (Number.isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid userId.' });
  }

  const requests = await getMongoDatabase().collection('requests')
    .find({ requesterId: userId }, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  return res.json(requests);
});

app.get('/api/groups/:groupId/join-requests', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = await getMongoDatabase().collection('requests').find({ type: 'joinGroup', groupId, status: 'pending' }, { projection: { _id: 0 } }).toArray();
  return res.json(requests);
});

app.post('/api/groups/:groupId/join-requests/:requestId/approve', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const database = getMongoDatabase();
  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = database.collection('requests');
  const joinRequest = await requests.findOne({ id: requestId, type: 'joinGroup', groupId, status: 'pending' });
  if (!joinRequest) return res.status(404).json({ message: 'Pending join request not found.' });
  if ((group.bannedUserIds || []).includes(joinRequest.requesterId)) return res.status(403).json({ message: 'User is permanently banned from this group.' });
  const user = ensureDateOfBirth(await database.collection('users').findOne({ id: joinRequest.requesterId }));
  if (!user || getUserAge(user) < Number(group.minimumAge || 0)) return res.status(403).json({ message: 'User does not meet the group age requirement.' });
  group.memberIds = [...new Set([...(group.memberIds || []), user.id])];
  const reviewedAt = new Date().toISOString();
  await Promise.all([
    groups.updateOne({ id: groupId }, { $set: { memberIds: group.memberIds } }),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt } }),
  ]);
  await addAuditLog('join_request_approved', requester.id, 'group', groupId, { userId: user.id, requestId });
  return res.json({ message: 'Join request approved.' });
});

app.post('/api/groups/:groupId/join-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = getMongoDatabase().collection('requests');
  const joinRequest = await requests.findOne({ id: requestId, type: 'joinGroup', groupId, status: 'pending' });
  if (!joinRequest) return res.status(404).json({ message: 'Pending join request not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('join_request_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Join request rejected.' });
});

app.post('/api/requests/group', async (req, res) => {
  const database = getMongoDatabase();
  const requesterId = req.requester.id;
  const requester = await database.collection('users').findOne({ id: requesterId });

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

  const requests = database.collection('requests');
  const duplicatePending = await requests.findOne({ type: 'createGroup', requesterId, status: 'pending', proposedName: { $regex: `^${proposedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });

  if (duplicatePending) {
    return res.status(409).json({ message: 'A similar pending group request already exists.' });
  }

  const groupRequest = {
    id: await nextId('requests'),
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

  await requests.insertOne(groupRequest);
  await addAuditLog('group_request_created', requesterId, 'request', groupRequest.id, {
    proposedName,
  });

  return res.status(201).json(groupRequest);
});

app.get('/api/admin/group-requests', async (req, res) => {
  const requester = getRequester(req);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (requester.role !== 'superAdmin') {
    return res.status(403).json({ message: 'Super Admin access required.' });
  }

  const pendingRequests = await getMongoDatabase().collection('requests').find({ type: 'createGroup', status: 'pending' }, { projection: { _id: 0 } }).toArray();
  const pendingUsers = await getMongoDatabase().collection('users').find({ id: { $in: pendingRequests.map((request) => request.requesterId) } }, { projection: { _id: 0, password: 0 } }).toArray();
  return res.json(pendingRequests.map((request) => {
    const user = getUserById(pendingUsers, request.requesterId);
    return { ...request, requesterName: user ? `${user.firstName} ${user.lastName}` : 'Unknown user', requesterEmail: user?.email || '' };
  }));
});

app.post('/api/admin/group-requests/:requestId/approve', async (req, res) => {
  const requester = getRequester(req);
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

  const database = getMongoDatabase();
  const requests = database.collection('requests');
  const groups = database.collection('groups');
  const groupRequest = await requests.findOne({ id: requestId });

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be approved.' });
  }

  const targetUser = await database.collection('users').findOne({ id: groupRequest.requesterId });
  if (!targetUser) {
    return res.status(400).json({ message: 'Requesting user no longer exists.' });
  }

  const duplicateGroup = await groups.findOne({ name: { $regex: `^${String(groupRequest.proposedName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });
  if (duplicateGroup) {
    return res.status(409).json({ message: 'A group with this name already exists.' });
  }

  const newGroup = {
    id: await nextId('groups'),
    name: groupRequest.proposedName,
    description: groupRequest.description,
    minimumAge: Number(groupRequest.minimumAge),
    themeColor: groupRequest.themeColor,
    memberIds: [groupRequest.requesterId],
    adminIds: [groupRequest.requesterId],
    channelIds: [],
    bannedUserIds: [],
  };

  const reviewedAt = new Date().toISOString();
  await Promise.all([
    groups.insertOne(newGroup),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt } }),
  ]);
  await addAuditLog('group_request_approved', requester.id, 'group', newGroup.id, {
    requestId,
    requesterId: groupRequest.requesterId,
  });

  return res.json({
    message: 'Group request approved.',
    group: newGroup,
  });
});

app.post('/api/admin/group-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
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

  const requests = getMongoDatabase().collection('requests');
  const groupRequest = await requests.findOne({ id: requestId });

  if (!groupRequest || groupRequest.type !== 'createGroup') {
    return res.status(404).json({ message: 'Group request not found.' });
  }

  if (groupRequest.status !== 'pending') {
    return res.status(409).json({ message: 'Only pending requests can be rejected.' });
  }

  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('group_request_rejected', requester.id, 'request', requestId, {
    rejectionReason,
  });

  return res.json({ message: 'Group request rejected.' });
});

app.put('/api/groups/:groupId', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupId });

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
  const groupMembers = await database.collection('users').find({ id: { $in: group.memberIds || [] } }).toArray();
  const removedMemberIds = updatedMinimumAge > previousMinimumAge
    ? (group.memberIds || []).filter((memberId) => {
        const member = ensureDateOfBirth(getUserById(groupMembers, memberId));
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

  const channelCollection = database.collection('channels');
  if (removedMemberIds.length) {
    await Promise.all(removedMemberIds.map((userId) => channelCollection.updateMany({ groupId: group.id }, { $pull: { memberIds: userId } })));
  }
  await groups.updateOne({ id: group.id }, { $set: {
    name: group.name,
    description: group.description,
    themeColor: group.themeColor,
    minimumAge: group.minimumAge,
    memberIds: group.memberIds,
    adminIds: group.adminIds,
  } });
  const channels = await channelCollection.find({ groupId: group.id }, { projection: { _id: 0 } }).toArray();
  for (const userId of removedMemberIds) {
    for (const channel of channels.filter((item) => item.groupId === group.id && !(item.memberIds || []).includes(userId))) {
      chatIo?.revokeUserFromChannel(userId, group.id, channel.id);
    }
  }
  await addAuditLog('group_updated', requester.id, 'group', group.id, {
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

app.post('/api/groups/:groupId/admins/:userId/promote', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = getMongoDatabase().collection('groups');
  const group = await groups.findOne({ id: groupId });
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
  await groups.updateOne({ id: groupId }, { $addToSet: { adminIds: targetUserId } });
  await addAuditLog('group_admin_promoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'User promoted to group admin.' });
});

app.post('/api/groups/:groupId/admins/:userId/demote', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.params.userId);

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }

  if (Number.isNaN(groupId) || Number.isNaN(targetUserId)) {
    return res.status(400).json({ message: 'Invalid groupId or userId.' });
  }

  const groups = getMongoDatabase().collection('groups');
  const group = await groups.findOne({ id: groupId });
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
  await groups.updateOne({ id: groupId }, { $pull: { adminIds: targetUserId } });
  await addAuditLog('group_admin_demoted', requester.id, 'group', group.id, {
    targetUserId,
  });

  return res.json({ message: 'Group admin demoted.' });
});

app.get('/api/groups/:groupId/channels', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if (!requester || !(group.memberIds || []).includes(requester.id) || (group.bannedUserIds || []).includes(requester.id)) {
    return res.status(403).json({ message: 'Group membership is required.' });
  }

  const channels = await getMongoDatabase().collection('channels').find({ groupId }, { projection: { _id: 0 } }).toArray();
  return res.json(channels);
});

app.get('/api/groups/:groupId/channels/:channelId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const database = getMongoDatabase();
  const [group, channel] = await Promise.all([
    database.collection('groups').findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !channel) return res.status(404).json({ message: 'Channel not found.' });
  if (!(group.memberIds || []).includes(requester.id) || (group.bannedUserIds || []).includes(requester.id)) return res.status(403).json({ message: 'Group membership is required.' });
  const users = await database.collection('users').find({ id: { $in: channel.memberIds || [] } }, { projection: { _id: 0, password: 0 } }).toArray();
  users.forEach((user) => { user.isGroupAdmin = (group.adminIds || []).includes(user.id); });
  return res.json({ ...channel, groupName: group.name, themeColor: group.themeColor, users });
});

app.post('/api/groups/:groupId/channel-requests', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const database = getMongoDatabase();
  const group = await database.collection('groups').findOne({ id: groupId });
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }
  if (!(group.memberIds || []).includes(requester.id)) {
    return res.status(403).json({ message: 'Only group members can propose channels.' });
  }
  if (!isValidText(name, 1, 80) || !isValidText(description, 1, 500)) {
    return res.status(400).json({ message: 'Channel name and description are required and must be valid.' });
  }

  const requests = database.collection('requests');
  const namePattern = { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' };
  const [existingChannel, pendingRequest] = await Promise.all([
    database.collection('channels').findOne({ groupId, name: namePattern }),
    requests.findOne({ type: 'createChannel', groupId, proposedName: namePattern, status: 'pending' }),
  ]);
  if (existingChannel) return res.status(409).json({ message: 'A channel with this name already exists.' });
  if (pendingRequest) return res.status(409).json({ message: 'A pending channel request already exists.' });
  const channelRequest = { id: await nextId('requests'), type: 'createChannel', requesterId: requester.id, groupId, proposedName: name, description, status: 'pending', createdAt: new Date().toISOString() };
  await requests.insertOne(channelRequest);
  await addAuditLog('channel_request_created', requester.id, 'group', groupId, { proposedName: name });
  return res.status(201).json(channelRequest);
});

app.get('/api/groups/:groupId/channel-requests', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const database = getMongoDatabase();
  const group = await database.collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const pendingRequests = await database.collection('requests').find({ type: 'createChannel', groupId, status: 'pending' }, { projection: { _id: 0 } }).toArray();
  const requestUsers = await database.collection('users').find({ id: { $in: pendingRequests.map((item) => item.requesterId) } }, { projection: { _id: 0, password: 0 } }).toArray();
  return res.json(pendingRequests.map((request) => {
    const user = getUserById(requestUsers, request.requesterId);
    return { ...request, requesterName: user ? `${user.firstName} ${user.lastName}` : 'Unknown user', requesterEmail: user?.email || '' };
  }));
});

app.post('/api/groups/:groupId/channel-requests/:requestId/approve', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const database = getMongoDatabase();
  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = database.collection('requests');
  const channelRequest = await requests.findOne({ id: requestId, type: 'createChannel', groupId });
  if (!channelRequest || channelRequest.status !== 'pending') return res.status(404).json({ message: 'Pending channel request not found.' });
  if (channelRequest.requesterId === requester.id) return res.status(403).json({ message: 'The requester cannot approve their own request.' });
  const channel = { id: await nextId('channels'), groupId, name: channelRequest.proposedName, description: channelRequest.description, memberIds: group.memberIds || [] };
  group.channelIds = [...new Set([...(group.channelIds || []), channel.id])];
  const reviewedAt = new Date().toISOString();
  await Promise.all([
    database.collection('channels').insertOne(channel),
    groups.updateOne({ id: groupId }, { $set: { channelIds: group.channelIds } }),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt } }),
  ]);
  await addAuditLog('channel_request_approved', requester.id, 'channel', channel.id, { requestId });
  return res.json(channel);
});

app.post('/api/groups/:groupId/channel-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = getMongoDatabase().collection('requests');
  const channelRequest = await requests.findOne({ id: requestId, type: 'createChannel', groupId, status: 'pending' });
  if (!channelRequest) return res.status(404).json({ message: 'Pending channel request not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('channel_request_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Channel request rejected.' });
});

app.post('/api/groups/:groupId/channels', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();

  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId)) {
    return res.status(400).json({ message: 'Invalid groupId.' });
  }

  const database = getMongoDatabase();
  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupId });
  if (!group) {
    return res.status(404).json({ message: 'Group not found.' });
  }

  if (!isGroupAdmin(group, requester.id)) {
    return res.status(403).json({ message: 'Group admin access required.' });
  }

  if (!isValidText(name, 1, 80) || !isValidText(description, 1, 500)) {
    return res.status(400).json({ message: 'Channel name and description are required and must be valid.' });
  }

  const channels = database.collection('channels');
  const namePattern = { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' };
  if (await channels.findOne({ groupId, name: namePattern })) {
    return res.status(409).json({ message: 'A channel with this name already exists.' });
  }

  const channel = { id: await nextId('channels'), groupId, name, description, memberIds: group.memberIds || [] };
  group.channelIds = [...new Set([...(group.channelIds || []), channel.id])];
  await Promise.all([
    channels.insertOne(channel),
    groups.updateOne({ id: groupId }, { $set: { channelIds: group.channelIds } }),
  ]);
  await addAuditLog('channel_created', requester.id, 'channel', channel.id, { groupId });
  return res.status(201).json(channel);
});

app.put('/api/groups/:groupId/channels/:channelId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  if (Number.isNaN(groupId) || Number.isNaN(channelId)) {
    return res.status(400).json({ message: 'Invalid groupId or channelId.' });
  }

  const database = getMongoDatabase();
  const [group, channel] = await Promise.all([
    database.collection('groups').findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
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
  const namePattern = { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' };
  if (await database.collection('channels').findOne({ id: { $ne: channelId }, groupId, name: namePattern })) {
    return res.status(409).json({ message: 'A channel with this name already exists.' });
  }

  channel.name = name;
  channel.description = description;
  await database.collection('channels').updateOne({ id: channelId, groupId }, { $set: { name, description } });
  await addAuditLog('channel_updated', requester.id, 'channel', channel.id, { groupId });
  return res.json(channel);
});

app.delete('/api/groups/:groupId/channels/:channelId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const database = getMongoDatabase();
  const groups = database.collection('groups');
  const [group, channel] = await Promise.all([
    groups.findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }

  const memberIds = channel.memberIds || [];
  await database.collection('channels').deleteOne({ id: channelId, groupId });
  group.channelIds = (group.channelIds || []).filter((id) => id !== channelId);
  await groups.updateOne({ id: groupId }, { $set: { channelIds: group.channelIds } });
  for (const userId of memberIds) chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  await addAuditLog('channel_deleted', requester.id, 'channel', channelId, { groupId });
  return res.json({ message: 'Channel deleted.' });
});

app.post('/api/groups/:groupId/channels/:channelId/members/:userId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const userId = toId(req.params.userId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const database = getMongoDatabase();
  const [group, channel] = await Promise.all([
    database.collection('groups').findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
  if (!group || !channel) {
    return res.status(404).json({ message: 'Channel not found.' });
  }
  if (!canManageGroup(group, requester)) {
    return res.status(403).json({ message: 'Not allowed to manage this group.' });
  }
  if (!Number.isInteger(userId) || !await database.collection('users').findOne({ id: userId })) {
    return res.status(404).json({ message: 'User not found.' });
  }
  if (!(group.memberIds || []).includes(userId)) {
    return res.status(400).json({ message: 'User must belong to the group first.' });
  }
  if ((channel.memberIds || []).includes(userId)) {
    return res.status(409).json({ message: 'User is already assigned to this channel.' });
  }

  channel.memberIds = [...(channel.memberIds || []), userId];
  await database.collection('channels').updateOne({ id: channelId, groupId }, { $addToSet: { memberIds: userId } });
  await addAuditLog('channel_member_added', requester.id, 'channel', channelId, { userId, groupId });
  return res.json(channel);
});

app.delete('/api/groups/:groupId/channels/:channelId/members/:userId', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const channelId = toId(req.params.channelId);
  const userId = toId(req.params.userId);
  if (!requester) {
    return res.status(401).json({ message: 'Requester is required.' });
  }
  const database = getMongoDatabase();
  const [group, channel] = await Promise.all([
    database.collection('groups').findOne({ id: groupId }),
    database.collection('channels').findOne({ id: channelId, groupId }),
  ]);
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
  await database.collection('channels').updateOne({ id: channelId, groupId }, { $pull: { memberIds: userId } });
  chatIo?.revokeUserFromChannel(userId, groupId, channelId);
  await addAuditLog('channel_member_removed', requester.id, 'channel', channelId, { userId, groupId });
  return res.json(channel);
});

app.post('/api/groups/:groupId/ban-requests', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const group = await database.collection('groups').findOne({ id: groupId });

  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!Number.isInteger(targetUserId) || !await database.collection('users').findOne({ id: targetUserId })) return res.status(404).json({ message: 'Target user not found.' });
  if (!(group.memberIds || []).includes(requester.id)) return res.status(403).json({ message: 'Only group members can submit ban requests.' });
  if (targetUserId === requester.id || !(group.memberIds || []).includes(targetUserId)) return res.status(400).json({ message: 'Target user must be another group member.' });
  if ((group.adminIds || []).includes(targetUserId)) return res.status(400).json({ message: 'A group admin cannot be reported for a group ban.' });
  const reason = String(req.body.reason || '').trim();
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });
  const requests = database.collection('requests');
  if (await requests.findOne({ type: 'banMember', groupId, targetUserId, status: 'pending' })) return res.status(409).json({ message: 'A pending ban request already exists.' });
  const banRequest = { id: await nextId('requests'), type: 'banMember', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  await requests.insertOne(banRequest);
  await addAuditLog('group_ban_requested', requester.id, 'group', groupId, { targetUserId });
  return res.status(201).json(banRequest);
});

app.get('/api/groups/:groupId/ban-requests', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = await getMongoDatabase().collection('requests').find({ type: 'banMember', groupId, status: 'pending' }, { projection: { _id: 0 } }).toArray();
  return res.json(requests);
});

app.post('/api/groups/:groupId/ban-requests/:requestId/approve', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = database.collection('requests');
  const banRequest = await requests.findOne({ id: requestId, type: 'banMember', groupId, status: 'pending' });
  if (!banRequest) return res.status(404).json({ message: 'Pending ban request not found.' });
  if (banRequest.requesterId === requester.id) return res.status(403).json({ message: 'The reporter cannot approve their own request.' });
  if ((group.adminIds || []).includes(banRequest.targetUserId)) return res.status(400).json({ message: 'A group admin cannot be banned.' });
  const channels = database.collection('channels');
  const affectedChannels = await channels.find({ groupId, memberIds: banRequest.targetUserId }, { projection: { id: 1 } }).toArray();
  const revokedChannelIds = affectedChannels.map((channel) => channel.id);
  group.memberIds = (group.memberIds || []).filter((id) => id !== banRequest.targetUserId);
  group.adminIds = (group.adminIds || []).filter((id) => id !== banRequest.targetUserId);
  group.bannedUserIds = [...new Set([...(group.bannedUserIds || []), banRequest.targetUserId])];
  const reviewedAt = new Date().toISOString();
  await Promise.all([
    groups.updateOne({ id: groupId }, { $set: { memberIds: group.memberIds, adminIds: group.adminIds, bannedUserIds: group.bannedUserIds } }),
    channels.updateMany({ groupId }, { $pull: { memberIds: banRequest.targetUserId } }),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt } }),
  ]);
  for (const channelId of revokedChannelIds) chatIo?.revokeUserFromChannel(banRequest.targetUserId, groupId, channelId);
  await addAuditLog('group_member_banned', requester.id, 'group', groupId, { userId: banRequest.targetUserId, requestId });
  return res.json({ message: 'User permanently banned from group.' });
});

app.post('/api/groups/:groupId/ban-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = getMongoDatabase().collection('requests');
  const banRequest = await requests.findOne({ id: requestId, type: 'banMember', groupId, status: 'pending' });
  if (!banRequest) return res.status(404).json({ message: 'Pending ban request not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('group_ban_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Ban request rejected.' });
});

app.post('/api/groups/:groupId/reports', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const reason = String(req.body.reason || '').trim();
  const group = await database.collection('groups').findOne({ id: groupId });

  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  if (!Number.isInteger(targetUserId) || !await database.collection('users').findOne({ id: targetUserId })) return res.status(404).json({ message: 'Target user not found.' });
  if (!(group.memberIds || []).includes(requester.id)) return res.status(403).json({ message: 'Only group members can submit reports.' });
  if (targetUserId === requester.id || !(group.memberIds || []).includes(targetUserId)) return res.status(400).json({ message: 'Target user must be another group member.' });
  if ((group.adminIds || []).includes(targetUserId)) return res.status(400).json({ message: 'A group admin cannot be reported for group moderation.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });

  const requests = database.collection('requests');
  if (await requests.findOne({ type: 'userReport', targetUserId, groupId, status: 'pending' })) {
    return res.status(409).json({ message: 'A pending report already exists for this user in this group.' });
  }
  const report = { id: await nextId('requests'), type: 'userReport', scope: 'groupModeration', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  await requests.insertOne(report);
  await addAuditLog('user_reported', requester.id, 'user', targetUserId, { groupId, reason });
  return res.status(201).json(report);
});

app.get('/api/groups/:groupId/reports', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const reports = await getMongoDatabase().collection('requests').find({ type: 'userReport', groupId, status: 'pending' }, { projection: { _id: 0 } }).toArray();
  return res.json(reports);
});

app.post('/api/groups/:groupId/reports/:requestId/approve', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = getMongoDatabase().collection('requests');
  const report = await requests.findOne({ id: requestId, type: 'userReport', groupId, status: 'pending' });
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('group_report_approved', requester.id, 'request', requestId, { targetUserId: report.targetUserId });
  return res.json({ message: 'Report approved.' });
});

app.post('/api/groups/:groupId/reports/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  const group = await getMongoDatabase().collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  if (!reason) return res.status(400).json({ message: 'A rejection reason is required.' });
  const requests = getMongoDatabase().collection('requests');
  const report = await requests.findOne({ id: requestId, type: 'userReport', groupId, status: 'pending' });
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('group_report_rejected', requester.id, 'request', requestId, { targetUserId: report.targetUserId, rejectionReason: reason });
  return res.json({ message: 'Report rejected.' });
});

app.get('/api/admin/user-reports', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const database = getMongoDatabase();
  const reports = await database.collection('requests').find({ type: 'userReport', status: 'pending', scope: { $ne: 'groupModeration' } }, { projection: { _id: 0 } }).toArray();
  const userIds = [...new Set(reports.flatMap((report) => [report.targetUserId, report.requesterId]))];
  const [users, groups] = await Promise.all([
    database.collection('users').find({ id: { $in: userIds } }, { projection: { _id: 0, password: 0 } }).toArray(),
    database.collection('groups').find({ id: { $in: reports.map((report) => report.groupId) } }, { projection: { _id: 0 } }).toArray(),
  ]);
  return res.json(reports.map((report) => {
    const reportedUser = getUserById(users, report.targetUserId);
    const reportedBy = getUserById(users, report.requesterId);
    const group = getUserById(groups, report.groupId);
    return {
      ...report,
      reportedUserName: reportedUser ? `${reportedUser.firstName} ${reportedUser.lastName}` : `User #${report.targetUserId}`,
      reportedByName: reportedBy ? `${reportedBy.firstName} ${reportedBy.lastName}` : `User #${report.requesterId}`,
      groupName: group ? group.name : `Group #${report.groupId}`,
    };
  }));
});

app.post('/api/admin/user-reports/:requestId/review', async (req, res) => {
  const requester = getRequester(req);
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = getMongoDatabase().collection('requests');
  const report = await requests.findOne({ id: requestId, type: 'userReport', status: 'pending', scope: { $ne: 'groupModeration' } });
  if (!report) return res.status(404).json({ message: 'Pending report not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'reviewed', reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('user_report_reviewed', requester.id, 'user', report.targetUserId, { requestId });
  return res.json({ message: 'Report marked as reviewed.' });
});

app.post('/api/groups/:groupId/delete-user-requests', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const targetUserId = toId(req.body.targetUserId);
  const group = await database.collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const targetUser = await database.collection('users').findOne({ id: targetUserId });
  if (!targetUser) return res.status(404).json({ message: 'Target user not found.' });
  if (targetUser.role === 'superAdmin') return res.status(400).json({ message: 'The Super Admin account cannot be deleted.' });
  if (targetUserId === requester.id) return res.status(400).json({ message: 'You cannot request your own account deletion.' });
  if ((group.adminIds || []).includes(targetUserId) && group.adminIds.length < 2) return res.status(400).json({ message: 'Assign another group admin before requesting this deletion.' });
  const requests = database.collection('requests');
  if (await requests.findOne({ type: 'deleteUser', targetUserId, status: 'pending' })) return res.status(409).json({ message: 'A pending deletion request already exists.' });
  const reason = String(req.body.reason || '').trim();
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A reason between 1 and 500 characters is required.' });
  const deletionRequest = { id: await nextId('requests'), type: 'deleteUser', requesterId: requester.id, targetUserId, groupId, reason, status: 'pending', createdAt: new Date().toISOString() };
  await requests.insertOne(deletionRequest);
  await addAuditLog('user_deletion_requested', requester.id, 'user', targetUserId, { groupId });
  return res.status(201).json(deletionRequest);
});

app.get('/api/admin/delete-user-requests', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = await getMongoDatabase().collection('requests').find({ type: 'deleteUser', status: 'pending' }, { projection: { _id: 0 } }).toArray();
  return res.json(requests);
});

app.post('/api/admin/delete-user-requests/:requestId/approve', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = database.collection('requests');
  const deletionRequest = await requests.findOne({ id: requestId, type: 'deleteUser', status: 'pending' });
  if (!deletionRequest) return res.status(404).json({ message: 'Pending deletion request not found.' });
  const target = await database.collection('users').findOne({ id: deletionRequest.targetUserId });
  if (!target) return res.status(404).json({ message: 'Target user not found.' });
  if (target.role === 'superAdmin') return res.status(400).json({ message: 'The Super Admin account cannot be deleted.' });
  const groups = await database.collection('groups').find({}, { projection: { _id: 0 } }).toArray();
  if (groups.some((group) => (group.adminIds || []).length === 1 && group.adminIds[0] === target.id)) return res.status(400).json({ message: 'Assign another admin before deleting this user.' });
  const channels = database.collection('channels');
  const revokedMemberships = await channels.find({ memberIds: target.id }, { projection: { groupId: 1, id: 1 } }).toArray();
  const reviewedAt = new Date().toISOString();
  await Promise.all([
    database.collection('users').deleteOne({ id: target.id }),
    database.collection('bannedEmails').updateOne({ email: target.email.toLowerCase() }, { $setOnInsert: { email: target.email.toLowerCase() } }, { upsert: true }),
    database.collection('groups').updateMany({}, { $pull: { memberIds: target.id, adminIds: target.id } }),
    channels.updateMany({}, { $pull: { memberIds: target.id } }),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt } }),
  ]);
  for (const membership of revokedMemberships) chatIo?.revokeUserFromChannel(target.id, membership.groupId, membership.channelId);
  await addAuditLog('user_permanently_deleted', requester.id, 'user', target.id, { email: target.email });
  return res.json({ message: 'User permanently deleted and email blocked.' });
});

app.post('/api/admin/delete-user-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  if (!isValidText(reason, 1, 500)) return res.status(400).json({ message: 'A rejection reason between 1 and 500 characters is required.' });
  const requests = getMongoDatabase().collection('requests');
  const deletionRequest = await requests.findOne({ id: requestId, type: 'deleteUser', status: 'pending' });
  if (!deletionRequest) return res.status(404).json({ message: 'Pending deletion request not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('user_deletion_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Account deletion request rejected.' });
});

app.post('/api/groups/:groupId/delete-requests', async (req, res) => {
  const database = getMongoDatabase();
  const requester = getRequester(req);
  const groupId = toId(req.params.groupId);
  const group = await database.collection('groups').findOne({ id: groupId });
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (!group || !isGroupAdmin(group, requester.id)) return res.status(403).json({ message: 'Group admin access required.' });
  const requests = database.collection('requests');
  if (await requests.findOne({ type: 'deleteGroup', groupId, status: 'pending' })) return res.status(409).json({ message: 'A pending group deletion request already exists.' });
  const deletionRequest = { id: await nextId('requests'), type: 'deleteGroup', requesterId: requester.id, groupId, message: String(req.body.message || '').trim(), status: 'pending', createdAt: new Date().toISOString() };
  await requests.insertOne(deletionRequest);
  await addAuditLog('group_deletion_requested', requester.id, 'group', groupId, {});
  return res.status(201).json(deletionRequest);
});

app.get('/api/admin/delete-group-requests', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const requests = await getMongoDatabase().collection('requests').find({ type: 'deleteGroup', status: 'pending' }, { projection: { _id: 0 } }).toArray();
  return res.json(requests);
});

app.post('/api/admin/delete-group-requests/:requestId/approve', async (req, res) => {
  const requester = getRequester(req);
  const requestId = toId(req.params.requestId);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const database = getMongoDatabase();
  const requests = database.collection('requests');
  const groupRequest = await requests.findOne({ id: requestId, type: 'deleteGroup', status: 'pending' });
  if (!groupRequest) return res.status(404).json({ message: 'Pending group deletion request not found.' });
  const groups = database.collection('groups');
  const group = await groups.findOne({ id: groupRequest.groupId });
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  const channels = database.collection('channels');
  const groupChannels = await channels.find({ groupId: group.id }, { projection: { id: 1, memberIds: 1 } }).toArray();
  const revokedMemberships = groupChannels.flatMap((channel) => (channel.memberIds || []).map((userId) => ({ userId, channelId: channel.id })));
  await Promise.all([
    groups.deleteOne({ id: group.id }),
    channels.deleteMany({ groupId: group.id }),
    requests.updateOne({ id: requestId }, { $set: { status: 'approved', reviewedBy: requester.id, reviewedAt: new Date().toISOString() } }),
  ]);
  for (const membership of revokedMemberships) chatIo?.revokeUserFromChannel(membership.userId, group.id, membership.channelId);
  await addAuditLog('group_deleted', requester.id, 'group', group.id, { requestId });
  return res.json({ message: 'Group deleted.' });
});

app.post('/api/admin/delete-group-requests/:requestId/reject', async (req, res) => {
  const requester = getRequester(req);
  const requestId = toId(req.params.requestId);
  const reason = String(req.body.rejectionReason || '').trim();
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  if (!reason) return res.status(400).json({ message: 'A rejection reason is required.' });
  const requests = getMongoDatabase().collection('requests');
  const groupRequest = await requests.findOne({ id: requestId, type: 'deleteGroup', status: 'pending' });
  if (!groupRequest) return res.status(404).json({ message: 'Pending group deletion request not found.' });
  await requests.updateOne({ id: requestId }, { $set: { status: 'rejected', rejectionReason: reason, reviewedBy: requester.id, reviewedAt: new Date().toISOString() } });
  await addAuditLog('group_deletion_rejected', requester.id, 'request', requestId, { rejectionReason: reason });
  return res.json({ message: 'Group deletion rejected.' });
});

app.get('/api/admin/users', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const database = getMongoDatabase();
  const [users, groups, channels] = await Promise.all([
    database.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray(),
    database.collection('groups').find({}, { projection: { _id: 0 } }).toArray(),
    database.collection('channels').find({}, { projection: { _id: 0 } }).toArray(),
  ]);
  const groupBannedUserIds = new Set(groups.flatMap((group) => group.bannedUserIds || []));
  return res.json(users.map((user) => ({
    ...user,
    groupBanned: groupBannedUserIds.has(user.id),
    groupIds: groups.filter((group) => (group.memberIds || []).includes(user.id)).map((group) => group.id),
    groupMemberships: groups.filter((group) => (group.memberIds || []).includes(user.id)).map((group) => ({ groupId: group.id, name: group.name, isAdmin: (group.adminIds || []).includes(user.id) })),
    adminGroupNames: groups.filter((group) => (group.adminIds || []).includes(user.id)).map((group) => group.name),
    channelIds: channels.filter((channel) => (channel.memberIds || []).includes(user.id)).map((channel) => channel.id),
    channelMemberships: channels.filter((channel) => (channel.memberIds || []).includes(user.id)).map((channel) => ({ channelId: channel.id, name: channel.name, groupName: groups.find((group) => group.id === channel.groupId)?.name || `Group #${channel.groupId}` })),
  })));
});

app.get('/api/admin/audit-logs', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const logs = await getMongoDatabase().collection('auditLogs').find({}, { projection: { _id: 0 } }).toArray();
  return res.json(logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

app.get('/api/admin/banned-emails', async (req, res) => {
  const requester = getRequester(req);
  if (!requester) return res.status(401).json({ message: 'Requester is required.' });
  if (requester.role !== 'superAdmin') return res.status(403).json({ message: 'Super Admin access required.' });
  const bannedEmails = await getMongoDatabase().collection('bannedEmails').find({}, { projection: { _id: 0, email: 1 } }).toArray();
  return res.json(bannedEmails.map(({ email }) => email));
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
    const database = await connectToMongoDB();
    await initializeMongoStore(database);
    await initializeChatMessages(database);
    chatIo = createChatSocketServer(httpServer, {
      getDatabase: getMongoDatabase,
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
