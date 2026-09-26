const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { io } = require('socket.io-client');
const { MongoClient } = require('mongodb');

const root = path.join(__dirname, '..');
const port = 3100;
const baseUrl = `http://localhost:${port}`;
const mongoUri = 'mongodb://localhost:27017';
const databaseName = 'betterchat_test';
let mongoClient;
let database;
let serverProcess;

const users = [
  { id: 1, email: 'test-super@example.com', password: 'password123', firstName: 'Test', lastName: 'Super', age: 40, role: 'superAdmin', banned: false },
  { id: 2, email: 'test-admin@example.com', password: 'password123', firstName: 'Test', lastName: 'Admin', age: 30, role: 'user', banned: false },
  { id: 3, email: 'test-member@example.com', password: 'password123', firstName: 'Test', lastName: 'Member', age: 30, role: 'user', banned: false },
  { id: 4, email: 'test-underage@example.com', password: 'password123', firstName: 'Test', lastName: 'Underage', age: 12, role: 'user', banned: false },
  { id: 5, email: 'test-banned@example.com', password: 'password123', firstName: 'Test', lastName: 'Banned', age: 30, role: 'user', banned: false },
];
const groups = [{ id: 10, name: 'Test Group', description: 'Controlled test group', minimumAge: 18, themeColor: '#123456', memberIds: [2, 3], adminIds: [2], channelIds: [10], bannedUserIds: [5] }];
const channels = [{ id: 10, groupId: 10, name: 'general', description: 'Test channel', memberIds: [2, 3] }];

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
  return { ...options, headers: { ...(options.headers || {}), 'x-user-id': String(userId) } };
}

function connectSocket(userId) {
  return new Promise((resolve, reject) => {
    const socket = io(baseUrl, { auth: { userId }, reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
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
  await database.collection('users').insertMany(users);
  await database.collection('groups').insertMany(groups);
  await database.collection('channels').insertMany(channels);
  for (const name of ['requests', 'auditLogs', 'bannedEmails']) await database.createCollection(name);

  serverProcess = spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: { ...process.env, PORT: String(port), MONGODB_URI: mongoUri, MONGODB_DB: databaseName },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await waitForOutput(serverProcess, `http://localhost:${port}`);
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
  const duplicate = await request('/api/register', { method: 'POST', ...jsonBody(payload) });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).message, 'Email is already registered.');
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
  assert.equal((await joinChannel(other, 10, 999)).ok, false);
  const content = `socket test ${Date.now()}`;
  const memberMessage = waitForSocketEvent(member, 'chat-message');
  const adminMessage = waitForSocketEvent(admin, 'chat-message');
  member.emit('send-message', { type: 'text', content });
  assert.equal((await memberMessage).content, content);
  assert.equal((await adminMessage).senderId, 3);
  assert.equal((await database.collection('chatMessages').findOne({ content })).channelId, 10);
  member.disconnect();
  const left = await waitForSocketEvent(admin, 'user-left');
  assert.equal(left.userId, 3);
  admin.disconnect();
  other.disconnect();
});
