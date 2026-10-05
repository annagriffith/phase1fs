const bcrypt = require('bcryptjs');

const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;
const HASH_ROUNDS = 12;

function isPasswordHash(value) {
  return typeof value === 'string' && BCRYPT_HASH_PATTERN.test(value);
}

function hashPassword(password) {
  return bcrypt.hash(password, HASH_ROUNDS);
}

function verifyPassword(password, storedValue) {
  if (isPasswordHash(storedValue)) return bcrypt.compare(password, storedValue);
  return Promise.resolve(false);
}

module.exports = { hashPassword, isPasswordHash, verifyPassword };