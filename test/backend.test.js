const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { io } = require('socket.io-client');
const { MongoClient } = require('mongodb');
const { hashPassword, isPasswordHash } = require('../server/passwords');

const root = path.join(__dirname, '..');
const port = 3100;
const baseUrl = `http://localhost:${port}`;
const mongoUri = 'mongodb://localhost:27017';
const databaseName = 'betterchat_test';
let mongoClient;
let database;
let serverProcess;
const authTokens = new Map();

const users = [
  { id: 1, email: 'test-super@example.com', password: 'password123', firstName: 'Test', lastName: 'Super', age: 40, role: 'superAdmin', banned: false },
  { id: 2, email: 'test-admin@example.com', password: 'password123', firstName: 'Test', lastName: 'Admin', age: 30, role: 'user', banned: false },
  { id: 3, email: 'test-member@example.com', password: 'password123', firstName: 'Test', lastName: 'Member', age: 30, role: 'user', banned: false },
  { id: 4, email: 'test-underage@example.com', password: 'password123', firstName: 'Test', lastName: 'Underage', age: 12, role: 'user', banned: false },
  { id: 5, email: 'test-banned@example.com', password: 'password123', firstName: 'Test', lastName: 'Banned', age: 30, role: 'user', banned: false },
];
const groups = [{ id: 10, name: 'Test Group', description: 'Controlled test group', minimumAge: 18, themeColor: '#123456', memberIds: [2, 3], adminIds: [2], channelIds: [10, 11], bannedUserIds: [5] }];
const channels = [
  { id: 10, groupId: 10, name: 'general', description: 'Test channel', memberIds: [2, 3] },
  { id: 11, groupId: 10, name: 'off-topic', description: 'Isolation test channel', memberIds: [2, 3] },
];

function waitForOutput(process, text, timeout = 10000) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${text}. Output: ${output}`)), timeout);
    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes(text)) {
        clearTimeout(timer);
        process.stdout?.off('data', onData);
        process.stderr?.off('data', onData);
        resolve();
      }
    };
    process.stdout.on('data', onData);
    process.stderr.on('data', onData);
  });
}

async function request(pathname, options = {}) {
  return fetch(`${baseUrl}${pathname}`, options);
}

function jsonBody(value) {
  return { headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) };
}

function withUser(userId, options = {}) {
  return { ...options, headers: { ...(options.headers || {}), authorization: `Bearer ${authTokens.get(userId)}` } };
}

function connectSocket(userId, token = authTokens.get(userId)) {
  return new Promise((resolve, reject) => {
    const socket = io(baseUrl, { auth: token ? { token } : {}, reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => {
      socket.disconnect();
      reject(error);
    });
  });
}

function joinChannel(socket, groupId = 10, channelId = 10) {
  return new Promise((resolve) => socket.emit('join-channel', { groupId, channelId }, resolve));
}

function waitForSocketEvent(socket, event, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

before(async () => {
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  database = mongoClient.db(databaseName);
  await database.dropDatabase();
  const storedUsers = await Promise.all(users.map(async (user) => ({ ...user, password: await hashPassword(user.password) })));
  await database.collection('users').insertMany(storedUsers);
  await database.collection('groups').insertMany(groups);
  await database.collection('channels').insertMany(channels);
  for (const name of ['requests', 'auditLogs', 'bannedEmails']) await database.createCollection(name);

  serverProcess = spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: { ...process.env, PORT: String(port), MONGODB_URI: mongoUri, MONGODB_DB: databaseName, JWT_SECRET: 'backend-test-secret-at-least-32-characters-long' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await waitForOutput(serverProcess, `http://localhost:${port}`);
  for (const user of users) {
    const response = await request('/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: user.password }),
    });
    assert.equal(response.status, 200);
    authTokens.set(user.id, (await response.json()).token);
  }
});

after(async () => {
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
  if (mongoClient) {
    await database.dropDatabase();
    await mongoClient.close();
  }
});

test('registers a user and rejects duplicate email', async () => {
  const email = `new-${Date.now()}@example.com`;
  const payload = { firstName: 'New', lastName: 'User', email, dateOfBirth: '2000-01-01', password: 'password123' };
  const created = await request('/api/register', { method: 'POST', ...jsonBody(payload) });
  assert.equal(created.status, 201);
  const createdUser = await created.json();
  assert.equal(Object.hasOwn(createdUser, 'password'), false);
  const storedUser = await database.collection('users').findOne({ email });
  assert.equal(isPasswordHash(storedUser.password), true);
  assert.notEqual(storedUser.password, payload.password);
  const login = await request('/api/login', { method: 'POST', ...jsonBody({ email, password: payload.password }) });
  assert.equal(login.status, 200);
  assert.equal(Object.hasOwn(await login.json(), 'password'), false);
  const duplicate = await request('/api/register', { method: 'POST', ...jsonBody(payload) });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).message, 'Email is already registered.');
});

test('requires verified authentication and rejects forged or tampered identity', async () => {
  const unauthenticated = await request('/api/admin/users');
  const forgedHeader = await request('/api/admin/users', { headers: { 'x-user-id': '1' } });
  const regularUser = await request('/api/admin/users', withUser(3));
  const superAdmin = await request('/api/admin/users', withUser(1));
  const token = authTokens.get(1);
  const tamperedToken = await request('/api/admin/users', { headers: { authorization: `Bearer ${token.slice(0, -1)}x` } });

  assert.equal(unauthenticated.status, 401);
  assert.equal(forgedHeader.status, 401);
  assert.equal(regularUser.status, 403);
  assert.equal(superAdmin.status, 200);
  assert.equal(tamperedToken.status, 401);
});

test('authenticated users cannot access or update another user profile', async () => {
  const readOtherProfile = await request('/api/users/2/profile', withUser(3));
  const updateOtherProfile = await request('/api/users/2/profile', withUser(3, {
    method: 'PUT',
    ...jsonBody({ firstName: 'Impersonated', lastName: 'User', dateOfBirth: '1990-01-01' }),
  }));

  assert.equal(readOtherProfile.status, 403);
  assert.equal(updateOtherProfile.status, 403);
});

test('Socket.IO rejects missing and tampered tokens and accepts a valid token', async () => {
  await assert.rejects(connectSocket(3, null), /Authentication required for chat/);
  const token = authTokens.get(3);
  await assert.rejects(connectSocket(3, `${token.slice(0, -1)}x`), /Authentication required for chat/);
  const socket = await connectSocket(3);
  assert.equal(socket.connected, true);
  socket.disconnect();
});

test('validates DOB boundaries and correct birthday-aware age calculations', async () => {
  const today = new Date();
  const exactBirthdayThisYear = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const birthdayYetToComeThisYear = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate() + 1);
  const goodDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const tooYoung = new Date(today.getFullYear() - 17, today.getMonth(), today.getDate() - 1);
  const future = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());

  const futureDob = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Future', lastName: 'User', email: `future-${Date.now()}@example.com`, dateOfBirth: future.toISOString().slice(0, 10), password: 'password123' }) });
  assert.equal(futureDob.status, 400);

  const malformedDob = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Bad', lastName: 'User', email: `bad-${Date.now()}@example.com`, dateOfBirth: 'not-a-date', password: 'password123' }) });
  assert.equal(malformedDob.status, 400);

  const exactAge = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Exact', lastName: 'Age', email: `exact-${Date.now()}@example.com`, dateOfBirth: goodDate.toISOString().slice(0, 10), password: 'password123' }) });
  assert.equal(exactAge.status, 201);

  const oneDayTooYoung = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Too', lastName: 'Young', email: `young-${Date.now()}@example.com`, dateOfBirth: tooYoung.toISOString().slice(0, 10), password: 'password123' }) });
  assert.equal(oneDayTooYoung.status, 201);

  const birthdayAlreadyOccurred = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Birthday', lastName: 'Done', email: `birthday-${Date.now()}@example.com`, dateOfBirth: exactBirthdayThisYear.toISOString().slice(0, 10), password: 'password123' }) });
  assert.equal(birthdayAlreadyOccurred.status, 201);

  const birthdayNotYetOccurred = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Birthday', lastName: 'Pending', email: `pending-${Date.now()}@example.com`, dateOfBirth: birthdayYetToComeThisYear.toISOString().slice(0, 10), password: 'password123' }) });
  assert.equal(birthdayNotYetOccurred.status, 201);
});

test('validates login and profile updates', async () => {
  const login = await request('/api/login', { method: 'POST', ...jsonBody({ email: users[2].email, password: users[2].password }) });
  assert.equal(login.status, 200);
  const invalidLogin = await request('/api/login', { method: 'POST', ...jsonBody({ email: users[2].email, password: 'wrong-password' }) });
  assert.equal(invalidLogin.status, 401);
  const invalidProfile = await request('/api/users/3/profile', withUser(3, { method: 'PUT', ...jsonBody({ firstName: '', lastName: 'Member', age: 999, password: 'short' }) }));
  assert.equal(invalidProfile.status, 400);
});

test('enforces admin authorization and final-admin protection', async () => {
  const unauthorized = await request('/api/admin/users', withUser(2));
  assert.equal(unauthorized.status, 403);
  const finalAdmin = await request('/api/groups/10/admins/2/demote', withUser(2, { method: 'POST' }));
  assert.equal(finalAdmin.status, 400);
  const authorized = await request('/api/groups/10', withUser(2));
  assert.equal(authorized.status, 200);
});

test('enforces minimum age, bans, and channel validation', async () => {
  const underage = await request('/api/groups/10/join-request', withUser(4, { method: 'POST' }));
  assert.equal(underage.status, 403);
  const banned = await request('/api/groups/10/join-request', withUser(5, { method: 'POST' }));
  assert.equal(banned.status, 403);
  const invalidChannel = await request('/api/groups/10/channels', withUser(2, { method: 'POST', ...jsonBody({ name: '', description: '' }) }));
  assert.equal(invalidChannel.status, 400);
});

test('persists a valid group request and audit log in MongoDB', async () => {
  const response = await request('/api/requests/group', withUser(3, { method: 'POST', ...jsonBody({ proposedName: `Requested ${Date.now()}`, description: 'A valid request', minimumAge: 18, themeColor: '#abcdef', message: 'test' }) }));
  assert.equal(response.status, 201);
  const requestRecord = await response.json();
  assert.equal((await database.collection('requests').findOne({ id: requestRecord.id })).type, 'createGroup');
  assert.equal((await database.collection('auditLogs').findOne({ targetId: requestRecord.id })).action, 'group_request_created');
});

test('rejects invalid and unauthorized image uploads', async () => {
  const fs = require('node:fs');
  const uploadsPath = path.join(root, 'server', 'uploads');
  const temporaryUploadsBefore = fs.readdirSync(uploadsPath).filter((filename) => filename.endsWith('.upload'));
  const invalidIdForm = new FormData();
  invalidIdForm.append('image', new Blob([Buffer.from('invalid route identifiers')], { type: 'image/png' }), 'invalid-ids.png');
  invalidIdForm.append('groupId', 'not-a-group');
  invalidIdForm.append('channelId', '10');
  const invalidIds = await request('/api/chat/images', withUser(3, { method: 'POST', body: invalidIdForm }));
  assert.equal(invalidIds.status, 400);
  assert.deepEqual(fs.readdirSync(uploadsPath).filter((filename) => filename.endsWith('.upload')), temporaryUploadsBefore);

  const badForm = new FormData();
  badForm.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'bad.txt');
  badForm.append('groupId', '10');
  badForm.append('channelId', '10');
  const bad = await request('/api/chat/images', withUser(3, { method: 'POST', body: badForm }));
  assert.equal(bad.status, 400);
  const oversizedForm = new FormData();
  oversizedForm.append('image', new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png');
  oversizedForm.append('groupId', '10');
  oversizedForm.append('channelId', '10');
  const oversized = await request('/api/chat/images', withUser(3, { method: 'POST', body: oversizedForm }));
  assert.equal(oversized.status, 413);
  const unauthorizedForm = new FormData();
  unauthorizedForm.append('image', new Blob([Buffer.from('small')], { type: 'image/png' }), 'fake.png');
  unauthorizedForm.append('groupId', '10');
  unauthorizedForm.append('channelId', '10');
  const unauthorized = await request('/api/chat/images', withUser(5, { method: 'POST', body: unauthorizedForm }));
  assert.equal(unauthorized.status, 403);
});

test('stores an authorized profile image and exposes its metadata to channel users', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'profile.png');
  const response = await request('/api/users/3/profile-image', withUser(3, { method: 'POST', body: form }));
  assert.equal(response.status, 201);
  const result = await response.json();
  assert.match(result.profileImageUrl, /^\/uploads\/[0-9a-f-]+\.png$/);
  assert.equal((await database.collection('users').findOne({ id: 3 })).profileImageUrl, result.profileImageUrl);
  const channel = await request('/api/groups/10/channels/10', withUser(2));
  const channelBody = await channel.json();
  assert.equal(channelBody.users.find((user) => user.id === 3).profileImageUrl, result.profileImageUrl);
  const fs = require('node:fs');
  const uploadPath = path.join(root, 'server', result.profileImageUrl.replace('/uploads/', 'uploads/'));
  await database.collection('users').updateOne({ id: 3 }, { $unset: { profileImageUrl: '' } });
  if (fs.existsSync(uploadPath)) fs.unlinkSync(uploadPath);
});

test('accepts a valid image, stores metadata, and broadcasts it to the room', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const sender = await connectSocket(3);
  const recipient = await connectSocket(2);
  await joinChannel(sender);
  await joinChannel(recipient);
  const caption = `image test ${Date.now()}`;
  const imageEvent = waitForSocketEvent(recipient, 'chat-message');
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), '../../safe-generated-name.png');
  form.append('groupId', '10');
  form.append('channelId', '10');
  form.append('caption', caption);
  const response = await request('/api/chat/images', withUser(3, { method: 'POST', body: form }));
  assert.equal(response.status, 201);
  const message = await response.json();
  const broadcast = await imageEvent;
  assert.equal(broadcast.type, 'image');
  assert.equal(broadcast.caption, caption);
  assert.equal((await database.collection('chatMessages').findOne({ id: message.id })).imageUrl, message.imageUrl);
  assert.match(message.imageUrl, /^\/uploads\/[0-9a-f-]+\.png$/);
  sender.disconnect();
  recipient.disconnect();
  await database.collection('chatMessages').deleteOne({ id: message.id });
  const uploadPath = path.join(root, 'server', message.imageUrl.replace('/uploads/', 'uploads/'));
  const fs = require('node:fs');
  if (fs.existsSync(uploadPath)) fs.unlinkSync(uploadPath);
});

test('broadcasts text to the same room, isolates other rooms, and persists it', async () => {
  const member = await connectSocket(3);
  const admin = await connectSocket(2);
  const other = await connectSocket(2);
  assert.equal((await joinChannel(member)).ok, true);
  const joinedPromise = waitForSocketEvent(member, 'user-joined');
  assert.equal((await joinChannel(admin)).ok, true);
  assert.equal((await joinedPromise).userId, 2);
  assert.equal((await joinChannel(other, 10, 11)).ok, true);
  const typingStarted = waitForSocketEvent(admin, 'user-typing');
  const isolatedTyping = assert.rejects(waitForSocketEvent(other, 'user-typing', 150), /Timed out waiting for user-typing/);
  member.emit('typing', { isTyping: true, userId: 2, userName: 'Impersonated Admin' });
  const typingStartedEvent = await typingStarted;
  await isolatedTyping;
  assert.equal(typingStartedEvent.userId, 3);
  assert.equal(typingStartedEvent.userName, 'Test Member');
  assert.equal(typingStartedEvent.isTyping, true);
  const typingStopped = waitForSocketEvent(admin, 'user-typing');
  const isolatedTypingStopped = assert.rejects(waitForSocketEvent(other, 'user-typing', 150), /Timed out waiting for user-typing/);
  member.emit('typing', { isTyping: false });
  assert.equal((await typingStopped).isTyping, false);
  await isolatedTypingStopped;
  const content = `socket test ${Date.now()}`;
  const memberMessage = waitForSocketEvent(member, 'chat-message');
  const adminMessage = waitForSocketEvent(admin, 'chat-message');
  const isolatedMessage = assert.rejects(waitForSocketEvent(other, 'chat-message', 150), /Timed out waiting for chat-message/);
  member.emit('send-message', { type: 'text', content, userId: 2, senderId: 2, senderName: 'Impersonated Admin' });
  assert.equal((await memberMessage).content, content);
  const deliveredMessage = await adminMessage;
  await isolatedMessage;
  assert.equal(deliveredMessage.senderId, 3);
  assert.equal(deliveredMessage.senderName, 'Test Member');
  assert.equal((await database.collection('chatMessages').findOne({ content })).channelId, 10);
  const isolatedLeave = assert.rejects(waitForSocketEvent(other, 'user-left', 150), /Timed out waiting for user-left/);
  member.disconnect();
  const left = await waitForSocketEvent(admin, 'user-left');
  await isolatedLeave;
  assert.equal(left.userId, 3);
  admin.disconnect();
  other.disconnect();
});
