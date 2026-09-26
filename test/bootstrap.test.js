const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { MongoClient } = require('mongodb');
const { bootstrapDatabase } = require('../server/db/bootstrap');

const databaseName = 'betterchat_test';
let client;
let database;

before(async () => {
  client = new MongoClient('mongodb://localhost:27017');
  await client.connect();
  database = client.db(databaseName);
  await database.dropDatabase();
});

after(async () => {
  await database.dropDatabase();
  await client.close();
});

test('creates exactly one Super Admin in an empty database and is idempotent', async () => {
  const options = { email: 'bootstrap@example.com', password: 'bootstrap-password', name: 'Bootstrap Admin' };
  const first = await bootstrapDatabase(database, options);
  const second = await bootstrapDatabase(database, options);
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(await database.collection('users').countDocuments({ role: 'superAdmin' }), 1);
  assert.equal((await database.collection('users').findOne({ role: 'superAdmin' })).password, 'bootstrap-password');
});

test('does not overwrite an existing Super Admin', async () => {
  await database.collection('users').deleteMany({});
  await database.collection('users').insertOne({ id: 7, email: 'existing@example.com', password: 'existing-password', firstName: 'Existing', lastName: 'Admin', dateOfBirth: '1980-01-01', role: 'superAdmin', banned: false });
  const result = await bootstrapDatabase(database, { email: 'new@example.com', password: 'new-password', name: 'New Admin' });
  const admin = await database.collection('users').findOne({ role: 'superAdmin' });
  assert.equal(result.created, false);
  assert.equal(admin.email, 'existing@example.com');
  assert.equal(admin.password, 'existing-password');
});
