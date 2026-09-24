const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const { MongoClient } = require('mongodb');

const root = path.join(__dirname, '..');
const mongoUri = 'mongodb://localhost:27017';
const databaseName = 'betterchat_test';
const apiPort = 3000;
const frontendPort = 4200;
let mongoClient;
let database;
let apiProcess;
let frontendProcess;
let browser;

const user = { id: 3, email: 'e2e-member@example.com', password: 'password123', firstName: 'E2E', lastName: 'Member', age: 25, role: 'user', banned: false };
const group = { id: 30, name: 'E2E Group', description: 'End-to-end test group', minimumAge: 18, themeColor: '#2563eb', memberIds: [3], adminIds: [3], channelIds: [30], bannedUserIds: [] };
const channel = { id: 30, groupId: 30, name: 'general', description: 'E2E channel', memberIds: [3] };

async function waitForHttp(url, timeout = 20000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

before(async () => {
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  database = mongoClient.db(databaseName);
  await database.dropDatabase();
  await database.collection('users').insertOne(user);
  await database.collection('groups').insertOne(group);
  await database.collection('channels').insertOne(channel);
  for (const name of ['requests', 'auditLogs', 'bannedEmails']) await database.createCollection(name);

  apiProcess = spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: { ...process.env, PORT: String(apiPort), MONGODB_URI: mongoUri, MONGODB_DB: databaseName },
    stdio: 'ignore',
  });
  await waitForHttp(`http://localhost:${apiPort}/api/test`);

  const angularCli = path.join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  frontendProcess = spawn(process.execPath, [angularCli, 'serve', '--port', String(frontendPort)], { cwd: root, stdio: 'ignore' });
  await waitForHttp(`http://localhost:${frontendPort}`);
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  await browser?.close();
  if (frontendProcess && !frontendProcess.killed) frontendProcess.kill();
  if (apiProcess && !apiProcess.killed) apiProcess.kill();
  await database?.dropDatabase();
  await mongoClient?.close();
});

test('logs in, visits protected group pages, and sends a chat message', async () => {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${frontendPort}/login`);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL(`http://localhost:${frontendPort}/dashboard`);
  await assertPageHasText(page, 'Welcome back, E2E!');

  await page.goto(`http://localhost:${frontendPort}/groups`);
  await assertPageHasText(page, 'E2E Group');
  await page.goto(`http://localhost:${frontendPort}/chat-room/30/30`);
  await assertPageHasText(page, 'E2E Group');
  await page.getByRole('textbox', { name: 'Type a message...' }).fill('E2E message appears');
  await page.getByRole('button', { name: 'Send' }).click();
  await assertPageHasText(page, 'E2E message appears');
  await page.close();
});

test('shows failed login feedback and redirects protected routes', async () => {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${frontendPort}/login`);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await assertPageHasText(page, 'Invalid email or password.');
  await page.goto(`http://localhost:${frontendPort}/groups`);
  await page.waitForURL(`http://localhost:${frontendPort}/login`);
  assert.equal(new URL(page.url()).pathname, '/login');
  await page.close();
});

async function assertPageHasText(page, text) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 10000 });
}
