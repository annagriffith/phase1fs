function nextUserId(users) {
  return users.length ? Math.max(...users.map((user) => Number(user.id) || 0)) + 1 : 1;
}

async function getSetupStatus(database) {
  const users = database.collection('users');
  return { setupRequired: !(await users.findOne({ role: 'superAdmin' })) };
}

async function createFirstSuperAdmin(database, options = {}) {
  const users = database.collection('users');
  const existingAdmin = await users.findOne({ role: 'superAdmin' });
  if (existingAdmin) return { created: false, user: existingAdmin };

  const adminEmail = String(options.email || '').trim().toLowerCase();
  const adminPassword = String(options.password || '');
  const adminName = String(options.name || '').trim();
  if (!adminEmail || !adminPassword || !adminName) throw new Error('Name, email, and password are required.');
  const [firstName, ...lastNameParts] = adminName.split(/\s+/);
  const lastName = lastNameParts.join(' ') || 'Admin';
  const existingEmail = await users.findOne({ email: adminEmail });
  if (existingEmail) {
    throw new Error(`Cannot bootstrap Super Admin: email ${adminEmail} already belongs to another account.`);
  }

  const user = {
    id: nextUserId(await users.find({}, { projection: { id: 1, _id: 0 } }).toArray()),
    email: adminEmail,
    password: adminPassword,
    firstName,
    lastName,
    dateOfBirth: '1990-01-01',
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
