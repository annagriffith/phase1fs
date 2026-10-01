const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { MongoClient } = require('mongodb');
const { getSetupStatus, createFirstSuperAdmin } = require('../server/db/bootstrap');
const { isPasswordHash, verifyPassword } = require('../server/passwords');

const root = path.join(__dirname, '..');
const port = 3200;
const baseUrl = `http://localhost:${port}`;
const databaseName = 'betterchat_test';
let client;
let database;
let serverProcess;

function waitForOutput(process, text, timeout = 10000) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${text}. Output: ${output}`)), timeout);
    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes(text)) {
        clearTimeout(timer);
        process.stdout.off('data', onData);
        process.stderr.off('data', onData);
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

function startServer() {
  return spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: { ...process.env, PORT: String(port), MONGODB_URI: 'mongodb://localhost:27017', MONGODB_DB: databaseName, JWT_SECRET: 'bootstrap-test-secret-at-least-32-characters-long' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

before(async () => {
  client = new MongoClient('mongodb://localhost:27017');
  await client.connect();
  database = client.db(databaseName);
  await database.dropDatabase();

  serverProcess = startServer();

  await waitForOutput(serverProcess, `http://localhost:${port}`);
});

after(async () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
  }
  if (database) {
    await database.dropDatabase();
  }
  if (client) {
    await client.close();
  }
});

test('empty database reports setup required and the setup API creates one Super Admin', async () => {
  assert.deepEqual(await getSetupStatus(database), { setupRequired: true });

  const createResponse = await request('/api/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Bootstrap Admin', email: 'bootstrap@example.com', dateOfBirth: '1990-01-01', password: 'bootstrap-password' }),
  });

  assert.equal(createResponse.status, 201);
  assert.equal(await database.collection('users').countDocuments({ role: 'superAdmin' }), 1);
  const storedAdmin = await database.collection('users').findOne({ role: 'superAdmin' });
  assert.equal(isPasswordHash(storedAdmin.password), true);
  assert.notEqual(storedAdmin.password, 'bootstrap-password');
  assert.equal(await verifyPassword('bootstrap-password', storedAdmin.password), true);
  assert.equal(Object.hasOwn(await createResponse.json(), 'password'), false);
  assert.deepEqual(await getSetupStatus(database), { setupRequired: false });
});

test('second setup attempt is rejected and login still works for the created Super Admin', async () => {
  const duplicate = await request('/api/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Another Admin', email: 'another@example.com', dateOfBirth: '1985-05-01', password: 'another-password' }),
  });

  assert.equal(duplicate.status, 409);

  const login = await request('/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'bootstrap@example.com', password: 'bootstrap-password' }),
  });

  assert.equal(login.status, 200);
  const session = await login.json();
  assert.equal(session.user.role, 'superAdmin');
  assert.equal(session.user.email, 'bootstrap@example.com');
  assert.equal(typeof session.token, 'string');
  assert.equal(Object.hasOwn(session.user, 'password'), false);
});

test('concurrent setup requests cannot create more than one initial Super Admin', async () => {
  await database.collection('users').deleteMany({ role: 'superAdmin' });
  const creates = [
    { name: 'Concurrent Admin A', email: 'concurrent-a@example.com', dateOfBirth: '1990-01-01', password: 'password123' },
    { name: 'Concurrent Admin B', email: 'concurrent-b@example.com', dateOfBirth: '1985-06-15', password: 'password456' },
  ];

  const results = await Promise.allSettled(
    creates.map((payload) => request('/api/setup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }))
  );

  const successes = results.filter((result) => result.status === 'fulfilled' && result.value.status === 201).length;
  const adminCount = await database.collection('users').countDocuments({ role: 'superAdmin' });
  const status = await request('/api/setup/status');

  assert.equal(successes, 1);
  assert.equal(adminCount, 1);
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { setupRequired: false });
});

test('registration cannot create a Super Admin by spoofing role', async () => {
  const response = await request('/api/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Normal',
      lastName: 'User',
      email: 'public-user@example.com',
      dateOfBirth: '2000-01-01',
      password: 'password123',
      role: 'superAdmin',
    }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).message, 'New accounts cannot choose an administrator role.');
  assert.equal(await database.collection('users').countDocuments({ role: 'superAdmin' }), 1);
});

test('createFirstSuperAdmin refuses to overwrite an existing Super Admin', async () => {
  await database.collection('users').deleteMany({ role: 'superAdmin' });
  const created = await createFirstSuperAdmin(database, { name: 'Replacement Admin', email: 'replace@example.com', dateOfBirth: '1988-02-02', password: 'replace-password' });
  assert.equal(created.created, true);

  const result = await createFirstSuperAdmin(database, { name: 'Another Admin', email: 'another@example.com', dateOfBirth: '1978-02-02', password: 'different-password' });
  assert.equal(result.created, false);
  const admins = await database.collection('users').find({ role: 'superAdmin' }).toArray();
  assert.equal(admins.length, 1);
  assert.equal(admins[0].email, 'replace@example.com');
});

test('setup remains complete and the first Super Admin can log in after backend restart', async () => {
  serverProcess.kill();
  await once(serverProcess, 'exit');

  serverProcess = startServer();
  await waitForOutput(serverProcess, `http://localhost:${port}`);

  const status = await request('/api/setup/status');
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { setupRequired: false });
  assert.equal(await database.collection('users').countDocuments({ role: 'superAdmin' }), 1);

  const login = await request('/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'replace@example.com', password: 'replace-password' }),
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.role, 'superAdmin');
});

