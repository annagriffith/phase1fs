const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');
const { MongoClient } = require('mongodb');
const { hashPassword } = require('../server/passwords');

const root = path.join(__dirname, '..');
const mongoUri = 'mongodb://localhost:27017';
const databaseName = 'betterchat_test';
const apiPort = 3100;
const frontendPort = 4201;
const frontendUrl = `http://127.0.0.1:${frontendPort}`;
const apiUrl = `http://127.0.0.1:${apiPort}/api`;
const screenshotDirectory = path.join(root, 'design', 'submission-screenshots');

let mongoClient;
let database;
let apiProcess;
let frontendProcess;
let browser;

const runId = Date.now();

const seedUsers = [
  {
    id: 1001,
    email: 'e2e-superadmin@example.com',
    password: 'Password123!',
    firstName: 'E2E',
    lastName: 'Super',
    dateOfBirth: '1985-01-10',
    role: 'superAdmin',
    banned: false,
  },
  {
    id: 1002,
    email: 'e2e-user-a@example.com',
    password: 'Password123!',
    firstName: 'Anna',
    lastName: 'Alpha',
    dateOfBirth: '1995-02-21',
    role: 'user',
    banned: false,
  },
  {
    id: 1003,
    email: 'e2e-user-b@example.com',
    password: 'Password123!',
    firstName: 'E2E',
    lastName: 'Beta',
    dateOfBirth: '1997-07-17',
    role: 'user',
    banned: false,
  },
  {
    id: 1004,
    email: 'e2e-user-c@example.com',
    password: 'Password123!',
    firstName: 'E2E',
    lastName: 'Gamma',
    dateOfBirth: '2001-12-01',
    role: 'user',
    banned: false,
  },
];

const seedGroups = [
  {
    id: 2001,
    name: 'E2E Test Group',
    description: 'A dedicated test group for browser coverage.',
    minimumAge: 18,
    themeColor: '#2563eb',
    memberIds: [1002, 1003],
    adminIds: [1002],
    channelIds: [2001],
    bannedUserIds: [],
  },
  {
    id: 2002,
    name: 'E2E Other Group',
    description: 'A separate group to test group-specific admin access.',
    minimumAge: 18,
    themeColor: '#7c3aed',
    memberIds: [1004],
    adminIds: [1004],
    channelIds: [2002],
    bannedUserIds: [],
  },
];

const seedChannels = [
  { id: 2001, groupId: 2001, name: 'general', description: 'Main group chat', memberIds: [1002, 1003] },
  { id: 2002, groupId: 2002, name: 'ops', description: 'Second group chat', memberIds: [1004] },
];

function submissionImageFixture() {
  return fs.readFileSync(path.join(root, 'design', 'desktop', '11.png'));
}

async function waitForHttp(url, timeout = 30000) {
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

function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', (error) => reject(new Error(`Playwright E2E port ${port} is unavailable: ${error.message}`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}

async function waitForText(page, text, timeout = 20000) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
}

async function captureSubmissionScreenshot(page, filename) {
  fs.mkdirSync(screenshotDirectory, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDirectory, filename), fullPage: true });
}

async function removeE2EUploads() {
  if (!database) return;
  const [users, messages] = await Promise.all([
    database.collection('users').find({ profileImageUrl: { $type: 'string' } }, { projection: { profileImageUrl: 1 } }).toArray(),
    database.collection('chatMessages').find({ type: 'image' }, { projection: { imageUrl: 1 } }).toArray(),
  ]);
  const urls = [...users.map((user) => user.profileImageUrl), ...messages.map((message) => message.imageUrl)];
  for (const url of new Set(urls)) {
    const filename = path.basename(url || '');
    if (!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}\.(jpg|png|gif|webp)$/.test(filename)) continue;
    await fs.promises.unlink(path.join(root, 'server', 'uploads', filename)).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
}

async function login(page, email, password) {
  await page.goto(`${frontendUrl}/login`);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  try {
    await page.waitForURL(`${frontendUrl}/dashboard`);
  } catch (error) {
    const loginError = await page.locator('.alert-error').textContent().catch(() => 'No login error was rendered.');
    throw new Error(`Login did not reach dashboard from ${page.url()}: ${loginError}`, { cause: error });
  }
}

async function logout(page) {
  await page.getByRole('button', { name: 'Logout' }).click();
  await page.waitForURL(`${frontendUrl}/login`);
}

async function registerAndLogin(page, firstName, lastName, email, password, dob) {
  await page.goto(`${frontendUrl}/register`);
  await waitForText(page, 'Create Account');
  await captureSubmissionScreenshot(page, '02-registration.png');
  await page.locator('#firstName').fill(firstName);
  await page.locator('#lastName').fill(lastName);
  await page.locator('#email').fill(email);
  await page.locator('#dateOfBirth').fill(dob);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.waitForURL(`${frontendUrl}/login`);
  await login(page, email, password);
}

before(async () => {
  await assertPortFree(apiPort);
  await assertPortFree(frontendPort);
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  database = mongoClient.db(databaseName);
  await database.dropDatabase();

  const userDocs = [];
  for (const user of seedUsers) {
    userDocs.push({ ...user, password: await hashPassword(user.password) });
  }
  await database.collection('users').insertMany(userDocs);
  await database.collection('groups').insertMany(seedGroups);
  await database.collection('channels').insertMany(seedChannels);
  for (const name of ['requests', 'auditLogs', 'bannedEmails', 'chatMessages']) {
    await database.collection(name).deleteMany({});
  }

  apiProcess = spawn(process.execPath, [path.join(root, 'server', 'server.js')], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(apiPort),
      MONGODB_URI: mongoUri,
      MONGODB_DB: databaseName,
      JWT_SECRET: 'e2e-test-secret-at-least-32-characters-long',
    },
    stdio: 'ignore',
  });

  await waitForHttp(`${apiUrl}/test`);

  const angularCli = path.join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  frontendProcess = spawn(process.execPath, [angularCli, 'serve', '--port', String(frontendPort), '--host', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
  });

  await waitForHttp(frontendUrl);
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  await browser?.close();
  if (frontendProcess && !frontendProcess.killed) frontendProcess.kill();
  if (apiProcess && !apiProcess.killed) apiProcess.kill();
  await removeE2EUploads();
  await database?.dropDatabase();
  await mongoClient?.close();
});

test('authentication flow: invalid login, registration, valid login, logout, and route protection', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`${frontendUrl}/login`);
  await waitForText(page, 'Welcome Back');
  await captureSubmissionScreenshot(page, '01-login.png');
  await page.locator('#email').fill('missing@fake.test');
  await page.locator('#password').fill('WrongPass123');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await waitForText(page, 'Invalid email or password.');

  const uniqueEmail = `e2e-register-${runId}-${Math.floor(Math.random() * 100000)}@example.com`;
  const password = 'Password123!';
  await registerAndLogin(page, 'Anna', 'Register', uniqueEmail, password, '2000-05-20');
  await waitForText(page, 'Welcome back, Anna');
  await captureSubmissionScreenshot(page, '03-dashboard.png');

  await page.goto(`${frontendUrl}/super-admin`);
  await page.waitForURL(`${frontendUrl}/dashboard`);

  await page.goto(`${frontendUrl}/dashboard`);
  await logout(page);
  await page.goto(`${frontendUrl}/dashboard`);
  await page.waitForURL(`${frontendUrl}/login`);

  await page.close();
  await context.close();
});

test('regular user can edit profile, upload a profile image, and cannot access admin routes', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await login(page, 'e2e-user-a@example.com', 'Password123!');
  await page.goto(`${frontendUrl}/profile`);
  await waitForText(page, 'My Profile');
  await page.locator('#firstName').fill('Anna Updated');
  await page.locator('#lastName').fill('Alpha');
  await page.locator('#dateOfBirth').fill('1994-06-15');
  await page.locator('#password').fill('Password456!');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await waitForText(page, 'Profile updated.');

  await page.locator('#profile-image').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: submissionImageFixture(),
  });
  await waitForText(page, 'Profile image updated.');
  await page.locator('img.profile-avatar').first().waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('img.profile-avatar').evaluate((image) => image.decode());
  assert.ok(await page.locator('img.profile-avatar').evaluate((image) => image.naturalWidth > 0));
  await captureSubmissionScreenshot(page, '08-profile.png');

  await page.locator('#firstName').fill('Anna');
  await page.locator('#lastName').fill('Alpha');
  await page.locator('#dateOfBirth').fill('1995-02-21');
  await page.locator('#password').fill('Password123!');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await waitForText(page, 'Profile updated.');

  await page.goto(`${frontendUrl}/groups`);
  await waitForText(page, 'E2E Test Group');
  await captureSubmissionScreenshot(page, '04-groups.png');
  await page.goto(`${frontendUrl}/groups/2001`);
  await waitForText(page, 'E2E Test Group');
  await captureSubmissionScreenshot(page, '05-group-overview.png');

  await page.goto(`${frontendUrl}/super-admin`);
  await page.waitForURL(`${frontendUrl}/dashboard`);

  await page.goto(`${frontendUrl}/group-admin/2002`);
  await page.waitForURL(`${frontendUrl}/dashboard`);

  await page.close();
  await context.close();
});

test('group membership approval, channel management, and reporting work', async () => {
  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();

  await login(outsiderPage, 'e2e-user-c@example.com', 'Password123!');
  await outsiderPage.goto(`${frontendUrl}/groups`);
  await waitForText(outsiderPage, 'E2E Test Group');

  const requestButton = outsiderPage.getByRole('button', { name: 'Request to Join' }).first();
  await requestButton.click();
  await outsiderPage.locator('.badge-pending').first().waitFor({ state: 'visible', timeout: 15000 });

  await outsiderPage.close();
  await outsiderContext.close();

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();

  await login(adminPage, 'e2e-user-a@example.com', 'Password123!');
  await adminPage.goto(`${frontendUrl}/group-admin/2001`);
  await waitForText(adminPage, 'Group Administration');

  await adminPage.locator('details.admin-section').filter({ hasText: 'Join Requests' }).locator('summary').click();
  const approveButton = adminPage.getByRole('button', { name: 'Approve' }).first();
  await approveButton.click();
  await adminPage.getByText('No pending join requests.').waitFor({ state: 'visible', timeout: 15000 });

  await adminPage.locator('details.admin-section').filter({ hasText: 'Channels' }).locator('summary').click();
  await adminPage.getByLabel('New channel name').fill('e2e-events');
  await adminPage.getByLabel('New channel description').fill('E2E channel management check');
  await adminPage.getByRole('button', { name: 'Create Channel' }).click();
  await waitForText(adminPage, 'e2e-events');
  await captureSubmissionScreenshot(adminPage, '09-group-admin.png');

  const gammaMember = adminPage.locator('.member-row').filter({ hasText: 'E2E Gamma' });
  await gammaMember.getByRole('button', { name: 'Report User' }).click();
  const reportDialog = adminPage.getByRole('dialog');
  await reportDialog.locator('textarea').fill('E2E moderation report');
  await reportDialog.getByRole('button', { name: 'Submit' }).click();
  await waitForText(adminPage, 'Report submitted for Group Admin review.');

  await adminPage.reload();
  await waitForText(adminPage, 'Group Administration');
  await adminPage.locator('details.admin-section').filter({ hasText: 'Pending Reports' }).locator('summary').click();
  await captureSubmissionScreenshot(adminPage, '10-group-admin-moderation.png');
  const pendingReportRow = adminPage.locator('.request-row').filter({ hasText: 'E2E moderation report' });
  await pendingReportRow.getByRole('button', { name: 'Approve' }).click();
  await adminPage.getByText('No pending reports.').waitFor({ state: 'visible', timeout: 15000 });

  await gammaMember.getByRole('button', { name: 'Remove from Group' }).click();
  await gammaMember.waitFor({ state: 'detached', timeout: 15000 });

  await adminPage.close();
  await adminContext.close();
});

test('chat access and real-time messaging work across two browser contexts', async () => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  await login(pageA, 'e2e-user-a@example.com', 'Password123!');
  await login(pageB, 'e2e-user-b@example.com', 'Password123!');

  const chatRoomUrl = `${frontendUrl}/chat-room/2001/2001`;
  await pageA.goto(chatRoomUrl);
  await pageB.goto(chatRoomUrl);

  await waitForText(pageA, '# general');
  await waitForText(pageB, '# general');

  await pageA.locator('input[name="message"]').fill('typing status check');
  await pageB.locator('.typing-indicator').getByText('Anna Alpha is typing...').waitFor({ state: 'visible', timeout: 10000 });
  await captureSubmissionScreenshot(pageB, '06-chat-typing-live-members.png');
  await pageA.locator('input[name="message"]').fill('');

  const textA = `e2e-text-${runId}-A`;
  const textB = `e2e-text-${runId}-B`;

  await pageA.locator('input[name="message"]').fill(textA);
  await pageA.getByRole('button', { name: 'Send' }).click();
  await waitForText(pageA, textA);
  await waitForText(pageB, textA);

  await pageB.locator('input[name="message"]').fill(textB);
  await pageB.getByRole('button', { name: 'Send' }).click();
  await waitForText(pageB, textB);
  await waitForText(pageA, textB);
  await captureSubmissionScreenshot(pageB, '07-chat-two-user-text.png');

  await pageA.reload();
  await pageA.waitForLoadState('networkidle');
  await waitForText(pageA, textA);
  await waitForText(pageA, textB);

  await pageB.reload();
  await pageB.waitForLoadState('networkidle');
  await waitForText(pageB, textA);
  await waitForText(pageB, textB);

  const outsiderContext = await browser.newContext();
  const outsiderPage = await outsiderContext.newPage();
  await login(outsiderPage, 'e2e-user-c@example.com', 'Password123!');
  await outsiderPage.goto(chatRoomUrl);
  await waitForText(outsiderPage, 'This group is unavailable');
  await waitForText(outsiderPage, 'Group membership is required.');
  await outsiderPage.close();
  await outsiderContext.close();

  await pageA.close();
  await pageB.close();
  await contextA.close();
  await contextB.close();
});

test('profile image and chat image upload appear in the UI and remain after refresh', async () => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  await login(pageA, 'e2e-user-a@example.com', 'Password123!');
  await pageA.goto(`${frontendUrl}/profile`);
  await pageA.locator('#profile-image').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: submissionImageFixture(),
  });
  await waitForText(pageA, 'Profile image updated.');

  await login(pageB, 'e2e-user-b@example.com', 'Password123!');
  await pageA.goto(`${frontendUrl}/chat-room/2001/2001`);
  await pageB.goto(`${frontendUrl}/chat-room/2001/2001`);
  await waitForText(pageA, '# general');
  await waitForText(pageB, '# general');

  const imageCaption = `e2e-image-${runId}`;
  const imageUpload = { name: 'chat-image.png', mimeType: 'image/png', buffer: submissionImageFixture() };

  await pageA.locator('label.attach-button input[type="file"]').setInputFiles(imageUpload);
  await pageA.locator('input[name="message"]').fill(imageCaption);
  await pageA.getByRole('button', { name: 'Send' }).click();
  await pageA.locator('img.chat-image').first().waitFor({ state: 'visible', timeout: 20000 });
  await waitForText(pageA, imageCaption);
  await waitForText(pageB, imageCaption);
  await pageB.locator('img.chat-image').first().waitFor({ state: 'visible', timeout: 20000 });
  await pageB.locator('img.chat-image').first().evaluate((image) => image.decode());
  const deliveredImageMessage = pageB.locator('.messages p').filter({ hasText: imageCaption });
  await deliveredImageMessage.locator('img.message-avatar').waitFor({ state: 'visible', timeout: 15000 });
  await deliveredImageMessage.locator('img.message-avatar').evaluate((image) => image.decode());
  assert.ok(await pageB.locator('img.chat-image').first().evaluate((image) => image.naturalWidth > 0));
  assert.ok(await deliveredImageMessage.locator('img.message-avatar').evaluate((image) => image.naturalWidth > 0));
  assert.match(await deliveredImageMessage.locator('img.message-avatar').getAttribute('src'), /\/uploads\//);
  await captureSubmissionScreenshot(pageB, '11-chat-image-and-avatar.png');

  await pageA.reload();
  await pageA.waitForLoadState('networkidle');
  await pageA.locator('img.chat-image').first().waitFor({ state: 'visible', timeout: 20000 });
  await waitForText(pageA, imageCaption);

  await pageB.reload();
  await pageB.waitForLoadState('networkidle');
  await pageB.locator('img.chat-image').first().waitFor({ state: 'visible', timeout: 20000 });
  await waitForText(pageB, imageCaption);

  await pageA.close();
  await pageB.close();
  await contextA.close();
  await contextB.close();
});

test('super admin page loads and restricted access is enforced', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await login(page, 'e2e-superadmin@example.com', 'Password123!');
  await page.goto(`${frontendUrl}/super-admin`);
  await waitForText(page, 'Super Admin');
  await waitForText(page, 'Users');
  await page.locator('details.admin-panel').filter({ hasText: 'Users' }).locator('summary').click();
  await captureSubmissionScreenshot(page, '12-super-admin.png');
  await page.getByRole('button', { name: 'View' }).first().click();
  await page.getByRole('dialog').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Close user details' }).click();

  await logout(page);
  await login(page, 'e2e-user-b@example.com', 'Password123!');
  await page.goto(`${frontendUrl}/super-admin`);
  await page.waitForURL(`${frontendUrl}/dashboard`);

  await page.close();
  await context.close();
});

test('mobile layout keeps key user pages within the viewport', async () => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();

  await page.goto(`${frontendUrl}/login`);
  await waitForText(page, 'Welcome Back');
  await captureSubmissionScreenshot(page, 'mobile-01-login.png');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);

  await login(page, 'e2e-user-b@example.com', 'Password123!');
  await captureSubmissionScreenshot(page, 'mobile-02-dashboard.png');
  await page.goto(`${frontendUrl}/groups`);
  await waitForText(page, 'E2E Test Group');
  await captureSubmissionScreenshot(page, 'mobile-03-groups.png');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);

  await page.goto(`${frontendUrl}/chat-room/2001/2001`);
  await waitForText(page, '# general');
  await captureSubmissionScreenshot(page, 'mobile-04-chat.png');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);

  await page.close();
  await context.close();
});

