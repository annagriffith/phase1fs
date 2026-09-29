const path = require('path');
const { MongoClient } = require('mongodb');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const { hashPassword, isPasswordHash } = require('../passwords');

async function migratePasswords() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
  const databaseName = process.env.MONGODB_DB || 'betterchat';
  const allowTestDatabase = process.argv.includes('--allow-test-database');
  if (!allowTestDatabase && /(^|[_-])test($|[_-])/i.test(databaseName)) {
    throw new Error(`Refusing to migrate test database "${databaseName}".`);
  }

  const client = new MongoClient(mongoUri);
  let migrated = 0;
  let alreadyHashed = 0;
  let missingPassword = 0;

  try {
    await client.connect();
    const users = client.db(databaseName).collection('users');
    const cursor = users.find({}, { projection: { id: 1, password: 1 } });
    for await (const user of cursor) {
      if (isPasswordHash(user.password)) {
        alreadyHashed += 1;
        continue;
      }
      if (typeof user.password !== 'string' || !user.password) {
        missingPassword += 1;
        continue;
      }
      const passwordHash = await hashPassword(user.password);
      const result = await users.updateOne(
        { _id: user._id, password: user.password },
        { $set: { password: passwordHash } }
      );
      if (result.modifiedCount === 1) migrated += 1;
    }
  } finally {
    await client.close();
  }

  console.log(`Password migration complete for ${databaseName}: ${migrated} migrated, ${alreadyHashed} already hashed, ${missingPassword} missing.`);
}

if (require.main === module) {
  migratePasswords().catch((error) => {
    console.error(`[password-migration] ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { migratePasswords };