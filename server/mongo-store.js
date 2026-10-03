const COLLECTIONS = ['users', 'groups', 'channels', 'requests', 'auditLogs', 'bannedEmails'];

const state = {
  users: [],
  groups: [],
  channels: [],
  requests: [],
  auditLogs: [],
  bannedEmails: [],
};

let pendingWrites = Promise.resolve();

function getCollection(database, name) {
  return database.collection(name);
}

async function initializeMongoStore(database) {
  await Promise.all([
    getCollection(database, 'users').createIndex({ id: 1 }, { unique: true }),
    getCollection(database, 'users').createIndex({ email: 1 }, { unique: true }),
    getCollection(database, 'users').createIndex({ role: 1 }, { unique: true, partialFilterExpression: { role: 'superAdmin' } }),
    getCollection(database, 'groups').createIndex({ id: 1 }, { unique: true }),
    getCollection(database, 'channels').createIndex({ id: 1 }, { unique: true }),
    getCollection(database, 'channels').createIndex({ groupId: 1 }),
    getCollection(database, 'requests').createIndex({ id: 1 }, { unique: true }),
    getCollection(database, 'requests').createIndex({ type: 1, status: 1, groupId: 1 }),
    getCollection(database, 'auditLogs').createIndex({ id: 1 }, { unique: true }),
    getCollection(database, 'auditLogs').createIndex({ createdAt: -1 }),
    getCollection(database, 'bannedEmails').createIndex({ email: 1 }, { unique: true }),
  ]);

  const documents = await Promise.all(
    COLLECTIONS.map((name) => getCollection(database, name).find({}, { projection: { _id: 0 } }).toArray())
  );

  state.users = documents[0];
  state.groups = documents[1];
  state.channels = documents[2];
  state.requests = documents[3];
  state.auditLogs = documents[4];
  state.bannedEmails = documents[5].map((item) => item.email).filter(Boolean);
}

function readDataStore() {
  return state;
}

// Persist immutable collection snapshots in order; this is whole-collection replacement, not a transaction.
function queueCollectionSave(database, name, documents) {
  const snapshot = documents.map((document) => ({ ...document }));
  pendingWrites = pendingWrites.then(async () => {
    const collection = getCollection(database, name);
    await collection.deleteMany({});
    if (snapshot.length) {
      await collection.insertMany(snapshot);
    }
  });
  return pendingWrites;
}

function saveCollection(database, name, documents) {
  state[name] = documents;
  return queueCollectionSave(database, name, documents);
}

function saveUsers(database, users) {
  return saveCollection(database, 'users', users);
}

function saveGroups(database, groups) {
  return saveCollection(database, 'groups', groups);
}

function saveChannels(database, channels) {
  return saveCollection(database, 'channels', channels);
}

function saveRequests(database, requests) {
  return saveCollection(database, 'requests', requests);
}

function saveAuditLogs(database, auditLogs) {
  return saveCollection(database, 'auditLogs', auditLogs);
}

function saveDataStore(database, data) {
  state.users = data.users;
  state.groups = data.groups;
  state.channels = data.channels;
  state.requests = data.requests;
  state.auditLogs = data.auditLogs;
  state.bannedEmails = data.bannedEmails;

  for (const name of COLLECTIONS) {
    const documents = name === 'bannedEmails'
      ? state.bannedEmails.map((email) => ({ email }))
      : state[name];
    queueCollectionSave(database, name, documents);
  }

  return pendingWrites;
}

function flushMongoWrites() {
  return pendingWrites;
}

module.exports = {
  initializeMongoStore,
  readDataStore,
  saveDataStore,
  saveUsers,
  saveGroups,
  saveChannels,
  saveRequests,
  saveAuditLogs,
  flushMongoWrites,
};
