const jwt = require("jsonwebtoken");

function signToken(user, jwtSecret) {
  return jwt.sign(
    {
      role: user.role,
      email: user.email
    },
    jwtSecret,
    {
      subject: user.id,
      expiresIn: process.env.JWT_EXPIRES_IN || "12h"
    }
  );
}

module.exports = {
  signToken
};
