function nextUserId(users) {
  return users.length ? Math.max(...users.map((user) => Number(user.id) || 0)) + 1 : 1;
}

async function bootstrapDatabase(database, options = {}) {
  const users = database.collection('users');
  const existingAdmin = await users.findOne({ role: 'superAdmin' });
  if (existingAdmin) {
    console.log('Bootstrap skipped: Super Admin already exists');
    return { created: false, user: existingAdmin };
  }

  const adminEmail = String(options.email || process.env.BOOTSTRAP_ADMIN_EMAIL || 'superadmin@bettercampus.com').trim().toLowerCase();
  const adminPassword = String(options.password || process.env.BOOTSTRAP_ADMIN_PASSWORD || 'admin123');
  const adminName = String(options.name || process.env.BOOTSTRAP_ADMIN_NAME || 'Super Admin').trim();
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

  await users.insertOne(user);
  console.log('Bootstrap Super Admin created');
  return { created: true, user };
}

module.exports = { bootstrapDatabase };
