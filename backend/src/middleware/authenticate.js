const jwt = require("jsonwebtoken");
const ApiError = require("../errors/ApiError");
const userRepository = require("../repositories/userRepository");

async function authenticateRequest(req, optional) {
  const authorizationHeader = req.get("authorization");

  if (!authorizationHeader) {
    if (optional) {
      return;
    }

    throw new ApiError(401, "Authentication required");
  }

  const parts = authorizationHeader.split(" ");
  const [scheme, token] = parts;

  if (parts.length !== 2 || scheme !== "Bearer" || !token) {
    throw new ApiError(401, "Invalid authorization header");
  }

  let payload;

  try {
    payload = jwt.verify(token, req.app.locals.jwtSecret);
  } catch (error) {
    throw new ApiError(401, "Invalid or expired token");
  }

  const user = await userRepository.findById(req.app.locals.db, payload.sub);

  if (!user) {
    throw new ApiError(401, "Invalid or expired token");
  }

  req.user = user;
}

function authenticate(req, res, next) {
  authenticateRequest(req, false)
    .then(() => next())
    .catch(next);
}

function optionalAuthenticate(req, res, next) {
  authenticateRequest(req, true)
    .then(() => next())
    .catch(next);
}

module.exports = {
  authenticate,
  optionalAuthenticate
};
