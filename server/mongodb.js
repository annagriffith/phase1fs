const path = require('path');
const { MongoClient } = require('mongodb');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const mongoDbName = process.env.MONGODB_DB || 'betterchat';

let client;
let database;

async function connectToMongoDB() {
  if (database) {
    return database;
  }

  client = new MongoClient(mongoUri);

  try {
    await client.connect();
    database = client.db(mongoDbName);
    await database.command({ ping: 1 });
    console.log(`MongoDB connected: ${mongoDbName}`);
    return database;
  } catch (error) {
    await client.close().catch(() => undefined);
    client = undefined;
    database = undefined;
    throw new Error(`MongoDB connection failed for ${mongoUri}/${mongoDbName}: ${error.message}`);
  }
}

function getMongoDatabase() {
  if (!database) {
    throw new Error('MongoDB is not connected. Call connectToMongoDB() first.');
  }

  return database;
}

async function closeMongoDB() {
  if (client) {
    await client.close();
    client = undefined;
    database = undefined;
  }
}

module.exports = {
  connectToMongoDB,
  getMongoDatabase,
  closeMongoDB,
};
