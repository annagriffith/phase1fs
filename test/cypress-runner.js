const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { MongoClient } = require('mongodb');
const cypress = require('cypress');
const { hashPassword } = require('../server/passwords');

const root = path.join(__dirname, '..');
const mongoUri = 'mongodb://localhost:27017';
const databaseName = 'betterchat_test';
const apiPort = 3100;
const frontendPort = 4201;
const apiUrl = `http://127.0.0.1:${apiPort}/api`;
const frontendUrl = `http://127.0.0.1:${frontendPort}`;
const users = [
  { id: 1001, email: 'e2e-superadmin@example.com', password: 'Password123!', firstName: 'E2E', lastName: 'Super', dateOfBirth: '1985-01-10', role: 'superAdmin', banned: false },
  { id: 1002, email: 'e2e-user-a@example.com', password: 'Password123!', firstName: 'Anna', lastName: 'Alpha', dateOfBirth: '1995-02-21', role: 'user', banned: false },
  { id: 1003, email: 'e2e-user-b@example.com', password: 'Password123!', firstName: 'E2E', lastName: 'Beta', dateOfBirth: '1997-07-17', role: 'user', banned: false },
  { id: 1004, email: 'e2e-user-c@example.com', password: 'Password123!', firstName: 'E2E', lastName: 'Gamma', dateOfBirth: '2001-12-01', role: 'user', banned: false },
];
const groups = [
  { id: 2001, name: 'E2E Test Group', description: 'A dedicated test group for browser coverage.', minimumAge: 18, themeColor: '#2563eb', memberIds: [1002, 1003], adminIds: [1002], channelIds: [2001], bannedUserIds: [] },
  { id: 2002, name: 'E2E Other Group', description: 'A separate group to test group-specific admin access.', minimumAge: 18, themeColor: '#7c3aed', memberIds: [1004], adminIds: [1004], channelIds: [2002], bannedUserIds: [] },
];
const channels = [
  { id: 2001, groupId: 2001, name: 'general', description: 'Main group chat', memberIds: [1002, 1003] },
  { id: 2002, groupId: 2002, name: 'ops', description: 'Second group chat', memberIds: [1004] },
];
let mongoClient;
let database;
let apiProcess;
let frontendProcess;
let ownsTestDatabase = false;

function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', (error) => reject(new Error(`Required isolated E2E port ${port} is not free: ${error.message}`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}

async function waitForHttp(url, processes, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const process of processes) {
      if (process.exitCode !== null) throw new Error(`E2E child exited with code ${process.exitCode} while waiting for ${url}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function seedIsolatedDatabase() {
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  database = mongoClient.db(databaseName);
  await database.dropDatabase();
  ownsTestDatabase = true;
  const storedUsers = await Promise.all(users.map(async (user) => ({ ...user, password: await hashPassword(user.password) })));
  await database.collection('users').insertMany(storedUsers);
  await database.collection('groups').insertMany(groups);
  await database.collection('channels').insertMany(channels);
  for (const collection of ['requests', 'auditLogs', 'bannedEmails', 'chatMessages']) {
    await database.createCollection(collection);
  }
}

async function startChildren() {
  apiProcess = spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: { ...process.env, PORT: String(apiPort), MONGODB_URI: mongoUri, MONGODB_DB: databaseName, JWT_SECRET: 'cypress-isolated-test-secret-at-least-32-characters' },
    stdio: 'ignore',
  });
  await waitForHttp(`${apiUrl}/test`, [apiProcess]);

  const angularCli = path.join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  frontendProcess = spawn(process.execPath, [angularCli, 'serve', '--port', String(frontendPort), '--host', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
  });
  await waitForHttp(frontendUrl, [apiProcess, frontendProcess]);
}

async function removeTestUploads() {
  if (!database) return;
  const [usersWithImages, imageMessages] = await Promise.all([
    database.collection('users').find({ profileImageUrl: { $type: 'string' } }, { projection: { profileImageUrl: 1 } }).toArray(),
    database.collection('chatMessages').find({ type: 'image' }, { projection: { imageUrl: 1 } }).toArray(),
  ]);
  const urls = [...usersWithImages.map((user) => user.profileImageUrl), ...imageMessages.map((message) => message.imageUrl)];
  for (const url of new Set(urls)) {
    const filename = path.basename(url || '');
    if (!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}\.(jpg|png|gif|webp)$/.test(filename)) continue;
    await require('node:fs').promises.unlink(path.join(root, 'server', 'uploads', filename)).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
}

async function cleanup() {
  await stopChild(frontendProcess);
  await stopChild(apiProcess);
  if (ownsTestDatabase) {
    await removeTestUploads();
    await database?.dropDatabase();
  }
  await mongoClient?.close();
}

async function main() {
  let exitCode = 0;
  try {
    await assertPortFree(apiPort);
    await assertPortFree(frontendPort);
    await seedIsolatedDatabase();
    await startChildren();
    const result = await cypress.run({ configFile: path.join(root, 'cypress.config.cjs') });
    if (result.failures || result.totalFailed) exitCode = 1;
    if (result.totalPassed !== undefined) console.log(`Cypress E2E: ${result.totalPassed} passed, ${result.totalFailed} failed, ${result.totalPending} pending.`);
  } catch (error) {
    console.error(`[cypress-runner] ${error.stack || error.message}`);
    exitCode = 1;
  } finally {
    try {
      await cleanup();
    } catch (error) {
      console.error(`[cypress-runner] cleanup failed: ${error.message}`);
      exitCode = 1;
    }
  }
  process.exitCode = exitCode;
}

main();
