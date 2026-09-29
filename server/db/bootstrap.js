const { hashPassword } = require('../passwords');

function nextUserId(users) {
  return users.length ? Math.max(...users.map((user) => Number(user.id) || 0)) + 1 : 1;
}

async function getSetupStatus(database) {
  const users = database.collection('users');
  return { setupRequired: !(await users.findOne({ role: 'superAdmin' })) };
}

function isValidDateOfBirth(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  const today = new Date();
  const age = today.getFullYear() - date.getFullYear() - ((today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) ? 1 : 0);
  return !Number.isNaN(date.getTime()) && date <= today && age >= 1 && age <= 120;
}

async function createFirstSuperAdmin(database, options = {}) {
  const users = database.collection('users');
  const existingAdmin = await users.findOne({ role: 'superAdmin' });
  if (existingAdmin) return { created: false, user: existingAdmin };

  const adminEmail = String(options.email || '').trim().toLowerCase();
  const adminPassword = String(options.password || '');
  const adminName = String(options.name || '').trim();
  const adminDateOfBirth = String(options.dateOfBirth || '').trim();
  if (!adminEmail || !adminPassword || !adminName || !adminDateOfBirth) throw new Error('Name, email, date of birth, and password are required.');
  if (!isValidDateOfBirth(adminDateOfBirth)) throw new Error('Date of birth must describe an age between 1 and 120.');
  const [firstName, ...lastNameParts] = adminName.split(/\s+/);
  const lastName = lastNameParts.join(' ') || 'Admin';
  const existingEmail = await users.findOne({ email: adminEmail });
  if (existingEmail) {
    throw new Error(`Cannot bootstrap Super Admin: email ${adminEmail} already belongs to another account.`);
  }

  const user = {
    id: nextUserId(await users.find({}, { projection: { id: 1, _id: 0 } }).toArray()),
    email: adminEmail,
    password: await hashPassword(adminPassword),
    firstName,
    lastName,
    dateOfBirth: adminDateOfBirth,
    role: 'superAdmin',
    banned: false,
  };

  try {
    await users.insertOne(user);
  } catch (error) {
    if (error.code === 11000) return { created: false, user: await users.findOne({ role: 'superAdmin' }) };
    throw error;
  }
  return { created: true, user };
}

async function bootstrapDatabase(database, options = {}) {
  return createFirstSuperAdmin(database, options);
}

module.exports = { getSetupStatus, createFirstSuperAdmin, bootstrapDatabase };
