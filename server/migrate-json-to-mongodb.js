const fs = require('fs');
const path = require('path');
const { connectToMongoDB, closeMongoDB } = require('./mongodb');
const { initializeMongoStore } = require('./mongo-store');

const dataFile = path.join(__dirname, 'data', 'data.json');
const collectionNames = ['users', 'groups', 'channels', 'requests', 'auditLogs'];

function readJsonData() {
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  return {
    users: Array.isArray(data.users) ? data.users : [],
    groups: Array.isArray(data.groups) ? data.groups : [],
    channels: Array.isArray(data.channels) ? data.channels : [],
    requests: Array.isArray(data.requests) ? data.requests : [],
    auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
    bannedEmails: Array.isArray(data.bannedEmails) ? data.bannedEmails : [],
  };
}

async function upsertByNumericId(collection, documents) {
  // Matching IDs are replaced from the legacy source; MongoDB-only records are left intact.
  for (const document of documents) {
    await collection.replaceOne({ id: document.id }, document, { upsert: true });
  }
}

async function migrate() {
  const data = readJsonData();
  const database = await connectToMongoDB();
  await initializeMongoStore(database);

  for (const name of collectionNames) {
    await upsertByNumericId(database.collection(name), data[name]);
  }

  const bannedEmails = database.collection('bannedEmails');
  for (const email of data.bannedEmails) {
    await bannedEmails.updateOne({ email }, { $set: { email } }, { upsert: true });
  }

  console.log(`Migrated ${data.users.length} users, ${data.groups.length} groups, ${data.channels.length} channels, ${data.requests.length} requests, ${data.auditLogs.length} audit logs, and ${data.bannedEmails.length} banned emails.`);
}

migrate()
  .catch((error) => {
    console.error(`[migration] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => closeMongoDB());
