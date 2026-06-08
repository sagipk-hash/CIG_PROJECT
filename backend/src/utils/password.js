const bcrypt = require("bcryptjs");

const PASSWORD_COST = 12;

async function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_COST);
}

async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

module.exports = {
  hashPassword,
  verifyPassword
};
