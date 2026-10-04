const nodeAssert = require('node:assert/strict');
const { assert } = require('chai');
const { after, before, it } = require('mocha');
const net = require('node:net');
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
  { id: 6, email: 'test-applicant-a@example.com', password: 'password123', firstName: 'Test', lastName: 'ApplicantA', age: 28, role: 'user', banned: false },
  { id: 7, email: 'test-applicant-b@example.com', password: 'password123', firstName: 'Test', lastName: 'ApplicantB', age: 27, role: 'user', banned: false },
];
const groups = [
  { id: 10, name: 'Test Group', description: 'Controlled test group', minimumAge: 18, themeColor: '#123456', memberIds: [2, 3], adminIds: [2], channelIds: [10, 11], bannedUserIds: [5] },
  { id: 20, name: 'Unrelated Group', description: 'Scope isolation fixture', minimumAge: 18, themeColor: '#654321', memberIds: [1, 4], adminIds: [1], channelIds: [20], bannedUserIds: [] },
];
const channels = [
  { id: 10, groupId: 10, name: 'general', description: 'Test channel', memberIds: [2, 3] },
  { id: 11, groupId: 10, name: 'off-topic', description: 'Isolation test channel', memberIds: [2, 3] },
  { id: 20, groupId: 20, name: 'private', description: 'Unrelated group channel', memberIds: [1, 4] },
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

function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', (error) => reject(new Error(`Backend integration port ${port} is unavailable: ${error.message}`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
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
  await assertPortFree(port);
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
    assert.strictEqual(response.status, 200);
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

it('registers a user and rejects duplicate email', async () => {
  const email = `new-${Date.now()}@example.com`;
  const payload = { firstName: 'New', lastName: 'User', email, dateOfBirth: '2000-01-01', password: 'password123' };
  const created = await request('/api/register', { method: 'POST', ...jsonBody(payload) });
  assert.strictEqual(created.status, 201);
  const createdUser = await created.json();
  assert.strictEqual(Object.hasOwn(createdUser, 'password'), false);
  const storedUser = await database.collection('users').findOne({ email });
  assert.strictEqual(isPasswordHash(storedUser.password), true);
  assert.notStrictEqual(storedUser.password, payload.password);
  const login = await request('/api/login', { method: 'POST', ...jsonBody({ email, password: payload.password }) });
  assert.strictEqual(login.status, 200);
  assert.strictEqual(Object.hasOwn(await login.json(), 'password'), false);
  const duplicate = await request('/api/register', { method: 'POST', ...jsonBody(payload) });
  assert.strictEqual(duplicate.status, 409);
  assert.strictEqual((await duplicate.json()).message, 'Email is already registered.');
});

it('requires verified authentication and rejects forged or tampered identity', async () => {
  const unauthenticated = await request('/api/admin/users');
  const forgedHeader = await request('/api/admin/users', { headers: { 'x-user-id': '1' } });
  const regularUser = await request('/api/admin/users', withUser(3));
  const superAdmin = await request('/api/admin/users', withUser(1));
  const token = authTokens.get(1);
  const tamperedToken = await request('/api/admin/users', { headers: { authorization: `Bearer ${token.slice(0, -1)}x` } });

  assert.strictEqual(unauthenticated.status, 401);
  assert.strictEqual(forgedHeader.status, 401);
  assert.strictEqual(regularUser.status, 403);
  assert.strictEqual(superAdmin.status, 200);
  assert.strictEqual(tamperedToken.status, 401);
});

it('authenticated users cannot access or update another user profile', async () => {
  const readOtherProfile = await request('/api/users/2/profile', withUser(3));
  const updateOtherProfile = await request('/api/users/2/profile', withUser(3, {
    method: 'PUT',
    ...jsonBody({ firstName: 'Impersonated', lastName: 'User', dateOfBirth: '1990-01-01' }),
  }));

  assert.strictEqual(readOtherProfile.status, 403);
  assert.strictEqual(updateOtherProfile.status, 403);
});

it('Socket.IO rejects missing and tampered tokens and accepts a valid token', async () => {
  await nodeAssert.rejects(connectSocket(3, null), /Authentication required for chat/);
  const token = authTokens.get(3);
  await nodeAssert.rejects(connectSocket(3, `${token.slice(0, -1)}x`), /Authentication required for chat/);
  const socket = await connectSocket(3);
  assert.strictEqual(socket.connected, true);
  socket.disconnect();
});

it('validates DOB boundaries and correct birthday-aware age calculations', async () => {
  const today = new Date();
  const exactBirthdayThisYear = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const birthdayYetToComeThisYear = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate() + 1);
  const goodDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const tooYoung = new Date(today.getFullYear() - 17, today.getMonth(), today.getDate() - 1);
  const future = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());

  const futureDob = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Future', lastName: 'User', email: `future-${Date.now()}@example.com`, dateOfBirth: future.toISOString().slice(0, 10), password: 'password123' }) });
  assert.strictEqual(futureDob.status, 400);

  const malformedDob = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Bad', lastName: 'User', email: `bad-${Date.now()}@example.com`, dateOfBirth: 'not-a-date', password: 'password123' }) });
  assert.strictEqual(malformedDob.status, 400);

  const exactAge = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Exact', lastName: 'Age', email: `exact-${Date.now()}@example.com`, dateOfBirth: goodDate.toISOString().slice(0, 10), password: 'password123' }) });
  assert.strictEqual(exactAge.status, 201);

  const oneDayTooYoung = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Too', lastName: 'Young', email: `young-${Date.now()}@example.com`, dateOfBirth: tooYoung.toISOString().slice(0, 10), password: 'password123' }) });
  assert.strictEqual(oneDayTooYoung.status, 201);

  const birthdayAlreadyOccurred = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Birthday', lastName: 'Done', email: `birthday-${Date.now()}@example.com`, dateOfBirth: exactBirthdayThisYear.toISOString().slice(0, 10), password: 'password123' }) });
  assert.strictEqual(birthdayAlreadyOccurred.status, 201);

  const birthdayNotYetOccurred = await request('/api/register', { method: 'POST', ...jsonBody({ firstName: 'Birthday', lastName: 'Pending', email: `pending-${Date.now()}@example.com`, dateOfBirth: birthdayYetToComeThisYear.toISOString().slice(0, 10), password: 'password123' }) });
  assert.strictEqual(birthdayNotYetOccurred.status, 201);
});

it('validates login and profile updates', async () => {
  const login = await request('/api/login', { method: 'POST', ...jsonBody({ email: users[2].email, password: users[2].password }) });
  assert.strictEqual(login.status, 200);
  const invalidLogin = await request('/api/login', { method: 'POST', ...jsonBody({ email: users[2].email, password: 'wrong-password' }) });
  assert.strictEqual(invalidLogin.status, 401);
  const invalidProfile = await request('/api/users/3/profile', withUser(3, { method: 'PUT', ...jsonBody({ firstName: '', lastName: 'Member', age: 999, password: 'short' }) }));
  assert.strictEqual(invalidProfile.status, 400);
});

it('updates the authenticated profile in MongoDB and hashes a changed password', async () => {
  const response = await request('/api/users/3/profile', withUser(3, {
    method: 'PUT',
    ...jsonBody({ firstName: 'Updated', lastName: 'Member', dateOfBirth: '1992-03-04', password: 'updated-password' }),
  }));
  assert.strictEqual(response.status, 200);
  const returnedUser = await response.json();
  const storedUser = await database.collection('users').findOne({ id: 3 });

  assert.strictEqual(returnedUser.firstName, 'Updated');
  assert.strictEqual(returnedUser.dateOfBirth, '1992-03-04');
  assert.strictEqual(Object.hasOwn(returnedUser, 'password'), false);
  assert.strictEqual(storedUser.firstName, 'Updated');
  assert.strictEqual(isPasswordHash(storedUser.password), true);
  assert.strictEqual(await require('../server/passwords').verifyPassword('updated-password', storedUser.password), true);
  const restore = await request('/api/users/3/profile', withUser(3, {
    method: 'PUT',
    ...jsonBody({ firstName: 'Test', lastName: 'Member', dateOfBirth: `${new Date().getFullYear() - 30}-01-01`, password: 'password123' }),
  }));
  assert.strictEqual(restore.status, 200);
});

it('lists groups only to authenticated users and keeps direct creation disabled', async () => {
  const unauthorized = await request('/api/groups');
  const groupsResponse = await request('/api/groups', withUser(3));
  const createResponse = await request('/api/groups', withUser(3, { method: 'POST', ...jsonBody({ name: 'Direct create' }) }));

  assert.strictEqual(unauthorized.status, 401);
  assert.strictEqual(groupsResponse.status, 200);
  const listedGroups = await groupsResponse.json();
  assert.include(listedGroups.map((group) => group.id), 10);
  assert.include(listedGroups.map((group) => group.id), 20);
  assert.strictEqual(createResponse.status, 405);
  assert.strictEqual((await createResponse.json()).message, 'Groups must be created by approving a group request.');
});

it('enforces admin authorization and final-admin protection', async () => {
  const unauthorized = await request('/api/admin/users', withUser(2));
  assert.strictEqual(unauthorized.status, 403);
  const finalAdmin = await request('/api/groups/10/admins/2/demote', withUser(2, { method: 'POST' }));
  assert.strictEqual(finalAdmin.status, 400);
  const authorized = await request('/api/groups/10', withUser(2));
  assert.strictEqual(authorized.status, 200);
});

it('enforces minimum age, bans, and channel validation', async () => {
  const underage = await request('/api/groups/10/join-request', withUser(4, { method: 'POST' }));
  assert.strictEqual(underage.status, 403);
  const banned = await request('/api/groups/10/join-request', withUser(5, { method: 'POST' }));
  assert.strictEqual(banned.status, 403);
  const invalidChannel = await request('/api/groups/10/channels', withUser(2, { method: 'POST', ...jsonBody({ name: '', description: '' }) }));
  assert.strictEqual(invalidChannel.status, 400);
});

it('limits group administration to the adminIds of the requested group', async () => {
  const ownGroupUpdate = await request('/api/groups/10', withUser(2, {
    method: 'PUT',
    ...jsonBody({ description: 'Updated by its own admin' }),
  }));
  const unrelatedGroupUpdate = await request('/api/groups/20', withUser(2, {
    method: 'PUT',
    ...jsonBody({ description: 'Must not be changed' }),
  }));
  const ownGroup = await database.collection('groups').findOne({ id: 10 });
  const unrelatedGroup = await database.collection('groups').findOne({ id: 20 });

  assert.strictEqual(ownGroupUpdate.status, 200);
  assert.strictEqual(ownGroup.description, 'Updated by its own admin');
  assert.strictEqual(unrelatedGroupUpdate.status, 403);
  assert.strictEqual(unrelatedGroup.description, 'Scope isolation fixture');
});

it('authorizes join-request review and persists approval membership and rejection reason', async () => {
  const createApproval = await request('/api/groups/10/join-request', withUser(6, { method: 'POST' }));
  assert.strictEqual(createApproval.status, 201);
  const approvalRequest = await createApproval.json();

  const wrongAdminApproval = await request(`/api/groups/10/join-requests/${approvalRequest.id}/approve`, withUser(1, { method: 'POST' }));
  assert.strictEqual(wrongAdminApproval.status, 403);
  const approved = await request(`/api/groups/10/join-requests/${approvalRequest.id}/approve`, withUser(2, { method: 'POST' }));
  assert.strictEqual(approved.status, 200);
  const storedGroup = await database.collection('groups').findOne({ id: 10 });
  const storedApproval = await database.collection('requests').findOne({ id: approvalRequest.id });
  assert.include(storedGroup.memberIds, 6);
  assert.strictEqual(storedApproval.status, 'approved');
  assert.strictEqual(storedApproval.reviewedBy, 2);

  const createRejection = await request('/api/groups/10/join-request', withUser(7, { method: 'POST' }));
  assert.strictEqual(createRejection.status, 201);
  const rejectionRequest = await createRejection.json();
  const wrongAdminRejection = await request(`/api/groups/10/join-requests/${rejectionRequest.id}/reject`, withUser(1, {
    method: 'POST', ...jsonBody({ rejectionReason: 'Not their group' }),
  }));
  assert.strictEqual(wrongAdminRejection.status, 403);
  const rejected = await request(`/api/groups/10/join-requests/${rejectionRequest.id}/reject`, withUser(2, {
    method: 'POST', ...jsonBody({ rejectionReason: 'Request is incomplete' }),
  }));
  assert.strictEqual(rejected.status, 200);
  const storedRejection = await database.collection('requests').findOne({ id: rejectionRequest.id });
  assert.strictEqual(storedRejection.status, 'rejected');
  assert.strictEqual(storedRejection.rejectionReason, 'Request is incomplete');
  assert.strictEqual(storedRejection.reviewedBy, 2);
});

it('creates channels only for the correct Group Admin and persists channel membership changes', async () => {
  const deniedCreate = await request('/api/groups/10/channels', withUser(3, {
    method: 'POST', ...jsonBody({ name: 'not-allowed', description: 'Should not be created' }),
  }));
  assert.strictEqual(deniedCreate.status, 403);

  const createdResponse = await request('/api/groups/10/channels', withUser(2, {
    method: 'POST', ...jsonBody({ name: 'study-room', description: 'Assignment planning' }),
  }));
  assert.strictEqual(createdResponse.status, 201);
  const channel = await createdResponse.json();
  assert.strictEqual(channel.name, 'study-room');
  assert.include(channel.memberIds, 3);
  assert.strictEqual((await database.collection('channels').findOne({ id: channel.id, groupId: 10 })).name, 'study-room');

  const unrelatedAdminCreate = await request('/api/groups/10/channels', withUser(1, {
    method: 'POST', ...jsonBody({ name: 'cross-group', description: 'Wrong group admin' }),
  }));
  assert.strictEqual(unrelatedAdminCreate.status, 403);

  const removedInitially = await request(`/api/groups/10/channels/${channel.id}/members/3`, withUser(2, { method: 'DELETE' }));
  assert.strictEqual(removedInitially.status, 200);
  assert.notInclude((await database.collection('channels').findOne({ id: channel.id })).memberIds, 3);

  const added = await request(`/api/groups/10/channels/${channel.id}/members/3`, withUser(2, { method: 'POST' }));
  assert.strictEqual(added.status, 200);
  assert.include((await database.collection('channels').findOne({ id: channel.id })).memberIds, 3);

  const removed = await request(`/api/groups/10/channels/${channel.id}/members/3`, withUser(2, { method: 'DELETE' }));
  assert.strictEqual(removed.status, 200);
  assert.notInclude((await database.collection('channels').findOne({ id: channel.id })).memberIds, 3);

  const removedMemberSocket = await connectSocket(3);
  const joinAfterRemoval = await joinChannel(removedMemberSocket, 10, channel.id);
  assert.strictEqual(joinAfterRemoval.ok, false);
  assert.strictEqual(joinAfterRemoval.error.code, 'FORBIDDEN');
  removedMemberSocket.disconnect();
});

it('revokes an already-connected channel member before later room broadcasts', async () => {
  const removedUser = await connectSocket(3);
  const removedUserSecond = await connectSocket(3);
  const authorizedUser = await connectSocket(2);
  const otherChannelUser = await connectSocket(2);
  assert.strictEqual((await joinChannel(removedUser, 10, 10)).ok, true);
  assert.strictEqual((await joinChannel(removedUserSecond, 10, 10)).ok, true);
  assert.strictEqual((await joinChannel(authorizedUser, 10, 10)).ok, true);
  assert.strictEqual((await joinChannel(otherChannelUser, 10, 11)).ok, true);

  const observedLeftEvents = [];
  const observedTypingEvents = [];
  const otherChannelLeftEvents = [];
  const otherChannelTypingEvents = [];
  authorizedUser.on('user-left', (event) => observedLeftEvents.push(event));
  authorizedUser.on('user-typing', (event) => observedTypingEvents.push(event));
  otherChannelUser.on('user-left', (event) => otherChannelLeftEvents.push(event));
  otherChannelUser.on('user-typing', (event) => otherChannelTypingEvents.push(event));
  const leftNotice = waitForSocketEvent(authorizedUser, 'user-left');
  const removal = await request('/api/groups/10/channels/10/members/3', withUser(2, { method: 'DELETE' }));
  assert.strictEqual(removal.status, 200);
  const leftEvent = await leftNotice;
  assert.strictEqual(leftEvent.userId, 3);
  assert.strictEqual(leftEvent.groupId, 10);
  assert.strictEqual(leftEvent.channelId, 10);

  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.strictEqual(observedLeftEvents.length, 1);
  assert.strictEqual(observedTypingEvents.length, 1);
  assert.strictEqual(observedTypingEvents[0].userId, 3);
  assert.strictEqual(observedTypingEvents[0].groupId, 10);
  assert.strictEqual(observedTypingEvents[0].channelId, 10);
  assert.strictEqual(observedTypingEvents[0].isTyping, false);
  assert.strictEqual(otherChannelLeftEvents.length, 0);
  assert.strictEqual(otherChannelTypingEvents.length, 0);

  for (const removedSocket of [removedUser, removedUserSecond]) {
    assert.strictEqual(removedSocket.connected, true);
    const typingError = waitForSocketEvent(removedSocket, 'socket-error');
    removedSocket.emit('typing', { isTyping: true });
    assert.strictEqual((await typingError).code, 'NOT_IN_CHANNEL');
    const sendError = waitForSocketEvent(removedSocket, 'socket-error');
    removedSocket.emit('send-message', { type: 'text', content: 'removed member attempt' });
    assert.strictEqual((await sendError).code, 'NOT_IN_CHANNEL');
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.strictEqual(observedLeftEvents.length, 1);
  assert.strictEqual(observedTypingEvents.length, 1);
  assert.strictEqual(otherChannelLeftEvents.length, 0);
  assert.strictEqual(otherChannelTypingEvents.length, 0);

  const uploadForm = new FormData();
  uploadForm.append('image', new Blob([Buffer.from('not used after authorization denial')], { type: 'image/png' }), 'removed.png');
  uploadForm.append('groupId', '10');
  uploadForm.append('channelId', '10');
  const upload = await request('/api/chat/images', withUser(3, { method: 'POST', body: uploadForm }));
  assert.strictEqual(upload.status, 403);

  const acceptedMessage = waitForSocketEvent(authorizedUser, 'chat-message');
  const removedUserNoDelivery = nodeAssert.rejects(waitForSocketEvent(removedUser, 'chat-message', 250), /Timed out waiting for chat-message/);
  const removedUserSecondNoDelivery = nodeAssert.rejects(waitForSocketEvent(removedUserSecond, 'chat-message', 250), /Timed out waiting for chat-message/);
  const otherChannelNoDelivery = nodeAssert.rejects(waitForSocketEvent(otherChannelUser, 'chat-message', 250), /Timed out waiting for chat-message/);
  authorizedUser.emit('send-message', { type: 'text', content: 'authorized after revocation' });
  const delivered = await acceptedMessage;
  await Promise.all([removedUserNoDelivery, removedUserSecondNoDelivery, otherChannelNoDelivery]);
  assert.strictEqual(delivered.content, 'authorized after revocation');
  assert.strictEqual(delivered.senderId, 2);
  assert.strictEqual(observedLeftEvents.length, 1);
  assert.strictEqual(observedTypingEvents.length, 1);
  assert.strictEqual(otherChannelLeftEvents.length, 0);
  assert.strictEqual(otherChannelTypingEvents.length, 0);

  removedUser.disconnect();
  removedUserSecond.disconnect();
  authorizedUser.disconnect();
  otherChannelUser.disconnect();
  const restoreMembership = await request('/api/groups/10/channels/10/members/3', withUser(2, { method: 'POST' }));
  assert.strictEqual(restoreMembership.status, 200);
});

it('persists a valid group request and audit log in MongoDB', async () => {
  const response = await request('/api/requests/group', withUser(3, { method: 'POST', ...jsonBody({ proposedName: `Requested ${Date.now()}`, description: 'A valid request', minimumAge: 18, themeColor: '#abcdef', message: 'test' }) }));
  assert.strictEqual(response.status, 201);
  const requestRecord = await response.json();
  assert.strictEqual((await database.collection('requests').findOne({ id: requestRecord.id })).type, 'createGroup');
  assert.isNotNull(await database.collection('auditLogs').findOne({ action: 'group_request_created', targetType: 'request', targetId: requestRecord.id }));
});

it('restricts Super Admin group-request review and persists an approved group', async () => {
  const created = await request('/api/requests/group', withUser(3, {
    method: 'POST',
    ...jsonBody({ proposedName: `Approved group ${Date.now()}`, description: 'Approved through Super Admin API', minimumAge: 18, themeColor: '#aabbcc', message: '' }),
  }));
  assert.strictEqual(created.status, 201);
  const groupRequest = await created.json();

  const regularList = await request('/api/admin/group-requests', withUser(3));
  const superAdminList = await request('/api/admin/group-requests', withUser(1));
  assert.strictEqual(regularList.status, 403);
  assert.strictEqual(superAdminList.status, 200);
  assert.include((await superAdminList.json()).map((requestItem) => requestItem.id), groupRequest.id);

  const deniedApproval = await request(`/api/admin/group-requests/${groupRequest.id}/approve`, withUser(3, { method: 'POST' }));
  assert.strictEqual(deniedApproval.status, 403);
  const approval = await request(`/api/admin/group-requests/${groupRequest.id}/approve`, withUser(1, { method: 'POST' }));
  assert.strictEqual(approval.status, 200);
  const result = await approval.json();
  const persistedGroup = await database.collection('groups').findOne({ id: result.group.id });
  const persistedRequest = await database.collection('requests').findOne({ id: groupRequest.id });
  assert.strictEqual(persistedGroup.name, groupRequest.proposedName);
  assert.include(persistedGroup.memberIds, 3);
  assert.include(persistedGroup.adminIds, 3);
  assert.strictEqual(persistedRequest.status, 'approved');
  assert.strictEqual(persistedRequest.reviewedBy, 1);
});

it('rejects invalid and unauthorized image uploads', async () => {
  const fs = require('node:fs');
  const uploadsPath = path.join(root, 'server', 'uploads');
  const temporaryUploadsBefore = fs.readdirSync(uploadsPath).filter((filename) => filename.endsWith('.upload'));
  const invalidIdForm = new FormData();
  invalidIdForm.append('image', new Blob([Buffer.from('invalid route identifiers')], { type: 'image/png' }), 'invalid-ids.png');
  invalidIdForm.append('groupId', 'not-a-group');
  invalidIdForm.append('channelId', '10');
  const invalidIds = await request('/api/chat/images', withUser(3, { method: 'POST', body: invalidIdForm }));
  assert.strictEqual(invalidIds.status, 400);
  assert.deepStrictEqual(fs.readdirSync(uploadsPath).filter((filename) => filename.endsWith('.upload')), temporaryUploadsBefore);

  const badForm = new FormData();
  badForm.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'bad.txt');
  badForm.append('groupId', '10');
  badForm.append('channelId', '10');
  const bad = await request('/api/chat/images', withUser(3, { method: 'POST', body: badForm }));
  assert.strictEqual(bad.status, 400);
  const oversizedForm = new FormData();
  oversizedForm.append('image', new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png');
  oversizedForm.append('groupId', '10');
  oversizedForm.append('channelId', '10');
  const oversized = await request('/api/chat/images', withUser(3, { method: 'POST', body: oversizedForm }));
  assert.strictEqual(oversized.status, 413);
  const unauthorizedForm = new FormData();
  unauthorizedForm.append('image', new Blob([Buffer.from('small')], { type: 'image/png' }), 'fake.png');
  unauthorizedForm.append('groupId', '10');
  unauthorizedForm.append('channelId', '10');
  const unauthorized = await request('/api/chat/images', withUser(5, { method: 'POST', body: unauthorizedForm }));
  assert.strictEqual(unauthorized.status, 403);
});

it('stores an authorized profile image and exposes its metadata to channel users', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'profile.png');
  const response = await request('/api/users/3/profile-image', withUser(3, { method: 'POST', body: form }));
  assert.strictEqual(response.status, 201);
  const result = await response.json();
  assert.match(result.profileImageUrl, /^\/uploads\/[0-9a-f-]+\.png$/);
  assert.strictEqual((await database.collection('users').findOne({ id: 3 })).profileImageUrl, result.profileImageUrl);
  const channel = await request('/api/groups/10/channels/10', withUser(2));
  const channelBody = await channel.json();
  assert.strictEqual(channelBody.users.find((user) => user.id === 3).profileImageUrl, result.profileImageUrl);
  const fs = require('node:fs');
  const uploadPath = path.join(root, 'server', result.profileImageUrl.replace('/uploads/', 'uploads/'));
  await database.collection('users').updateOne({ id: 3 }, { $unset: { profileImageUrl: '' } });
  if (fs.existsSync(uploadPath)) fs.unlinkSync(uploadPath);
});

it('accepts a valid image, stores metadata, and broadcasts it to the room', async () => {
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
  assert.strictEqual(response.status, 201);
  const message = await response.json();
  const broadcast = await imageEvent;
  assert.strictEqual(broadcast.type, 'image');
  assert.strictEqual(broadcast.caption, caption);
  assert.strictEqual((await database.collection('chatMessages').findOne({ id: message.id })).imageUrl, message.imageUrl);
  assert.match(message.imageUrl, /^\/uploads\/[0-9a-f-]+\.png$/);
  sender.disconnect();
  recipient.disconnect();
  await database.collection('chatMessages').deleteOne({ id: message.id });
  const uploadPath = path.join(root, 'server', message.imageUrl.replace('/uploads/', 'uploads/'));
  const fs = require('node:fs');
  if (fs.existsSync(uploadPath)) fs.unlinkSync(uploadPath);
});

it('broadcasts text to the same room, isolates other rooms, and persists it', async () => {
  const member = await connectSocket(3);
  const admin = await connectSocket(2);
  const other = await connectSocket(2);
  assert.strictEqual((await joinChannel(member)).ok, true);
  const joinedPromise = waitForSocketEvent(member, 'user-joined');
  assert.strictEqual((await joinChannel(admin)).ok, true);
  assert.strictEqual((await joinedPromise).userId, 2);
  assert.strictEqual((await joinChannel(other, 10, 11)).ok, true);
  const typingStarted = waitForSocketEvent(admin, 'user-typing');
  const isolatedTyping = nodeAssert.rejects(waitForSocketEvent(other, 'user-typing', 150), /Timed out waiting for user-typing/);
  member.emit('typing', { isTyping: true, userId: 2, userName: 'Impersonated Admin' });
  const typingStartedEvent = await typingStarted;
  await isolatedTyping;
  assert.strictEqual(typingStartedEvent.userId, 3);
  assert.strictEqual(typingStartedEvent.userName, 'Test Member');
  assert.strictEqual(typingStartedEvent.isTyping, true);
  const typingStopped = waitForSocketEvent(admin, 'user-typing');
  const isolatedTypingStopped = nodeAssert.rejects(waitForSocketEvent(other, 'user-typing', 150), /Timed out waiting for user-typing/);
  member.emit('typing', { isTyping: false });
  assert.strictEqual((await typingStopped).isTyping, false);
  await isolatedTypingStopped;
  const content = `socket test ${Date.now()}`;
  const memberMessage = waitForSocketEvent(member, 'chat-message');
  const adminMessage = waitForSocketEvent(admin, 'chat-message');
  const isolatedMessage = nodeAssert.rejects(waitForSocketEvent(other, 'chat-message', 150), /Timed out waiting for chat-message/);
  member.emit('send-message', { type: 'text', content, userId: 2, senderId: 2, senderName: 'Impersonated Admin' });
  assert.strictEqual((await memberMessage).content, content);
  const deliveredMessage = await adminMessage;
  await isolatedMessage;
  assert.strictEqual(deliveredMessage.senderId, 3);
  assert.strictEqual(deliveredMessage.senderName, 'Test Member');
  assert.strictEqual((await database.collection('chatMessages').findOne({ content })).channelId, 10);
  const isolatedLeave = nodeAssert.rejects(waitForSocketEvent(other, 'user-left', 150), /Timed out waiting for user-left/);
  member.disconnect();
  const left = await waitForSocketEvent(admin, 'user-left');
  await isolatedLeave;
  assert.strictEqual(left.userId, 3);
  admin.disconnect();
  other.disconnect();
});
