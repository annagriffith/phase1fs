const { assert } = require('chai');
const { after, before, it } = require('mocha');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { MongoClient } = require('mongodb');
const { hashPassword, isPasswordHash, verifyPassword } = require('../server/passwords');

const root = path.join(__dirname, '..');
const databaseName = 'betterchat_password_migration_test';
let client;
let database;

before(async () => {
  client = new MongoClient('mongodb://localhost:27017');
  await client.connect();
  database = client.db(databaseName);
  await database.dropDatabase();
  await database.collection('users').insertMany([
    { id: 1, email: 'legacy@example.com', password: 'legacy-test-password' },
    { id: 2, email: 'hashed@example.com', password: await hashPassword('already-hashed-password') },
    { id: 3, email: 'missing@example.com' },
  ]);
});

after(async () => {
  await database?.dropDatabase();
  await client?.close();
});

it('legacy password migration hashes once, preserves hashes, and prints counts only', async () => {
  const scriptPath = path.join(root, 'server', 'scripts', 'hash-existing-passwords.js');
  const env = { ...process.env, MONGODB_URI: 'mongodb://localhost:27017', MONGODB_DB: databaseName };
  const firstRun = execFileSync(process.execPath, [scriptPath, '--allow-test-database'], { cwd: root, env, encoding: 'utf8' });
  const migratedUser = await database.collection('users').findOne({ id: 1 });
  const originalHash = await database.collection('users').findOne({ id: 2 });

  assert.match(firstRun, /1 migrated, 1 already hashed, 1 missing/);
  assert.strictEqual(firstRun.includes('legacy-test-password'), false);
  assert.strictEqual(isPasswordHash(migratedUser.password), true);
  assert.strictEqual(await verifyPassword('legacy-test-password', migratedUser.password), true);
  assert.strictEqual(await database.collection('users').findOne({ id: 2 }).then((user) => user.password), originalHash.password);

  const secondRun = execFileSync(process.execPath, [scriptPath, '--allow-test-database'], { cwd: root, env, encoding: 'utf8' });
  assert.match(secondRun, /0 migrated, 2 already hashed, 1 missing/);
});