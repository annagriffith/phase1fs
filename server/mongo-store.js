async function initializeMongoStore(database) {
  await Promise.all([
    database.collection('users').createIndex({ id: 1 }, { unique: true }),
    database.collection('users').createIndex({ email: 1 }, { unique: true }),
    database.collection('users').createIndex({ role: 1 }, { unique: true, partialFilterExpression: { role: 'superAdmin' } }),
    database.collection('groups').createIndex({ id: 1 }, { unique: true }),
    database.collection('channels').createIndex({ id: 1 }, { unique: true }),
    database.collection('channels').createIndex({ groupId: 1 }),
    database.collection('requests').createIndex({ id: 1 }, { unique: true }),
    database.collection('requests').createIndex({ type: 1, status: 1, groupId: 1 }),
    database.collection('auditLogs').createIndex({ id: 1 }, { unique: true }),
    database.collection('auditLogs').createIndex({ createdAt: -1 }),
    database.collection('bannedEmails').createIndex({ email: 1 }, { unique: true }),
  ]);
}

module.exports = {
  initializeMongoStore,
};
