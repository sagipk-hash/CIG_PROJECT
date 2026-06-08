const ApiError = require("../errors/ApiError");
const userRepository = require("../repositories/userRepository");
const { ROLES } = require("../constants");
const { hashPassword, verifyPassword } = require("../utils/password");
const { signToken } = require("../utils/token");
const asyncHandler = require("../utils/asyncHandler");
const {
  ensurePlainObject,
  ensureAllowedFields,
  requireTrimmedString,
  validateEmail,
  validatePassword,
  validateRole,
  isUniqueViolation
} = require("../utils/validators");

function parseRegisterPayload(body) {
  ensurePlainObject(body, "Registration payload");
  ensureAllowedFields(body, ["name", "email", "password", "role"]);

  return {
    name: requireTrimmedString(body, "name", { minLength: 2, maxLength: 120 }),
    email: validateEmail(body.email),
    password: validatePassword(body.password),
    requestedRole: body.role === undefined || body.role === "" ? null : validateRole(body.role)
  };
}

function validateLoginPassword(password) {
  if (typeof password !== "string") {
    throw new ApiError(400, "password must be a string");
  }

  if (password.length < 1 || password.length > 128) {
    throw new ApiError(400, "password must be between 1 and 128 characters");
  }

  return password;
}

function parseLoginPayload(body) {
  ensurePlainObject(body, "Login payload");
  ensureAllowedFields(body, ["email", "password"]);

  return {
    email: validateEmail(body.email),
    password: validateLoginPassword(body.password)
  };
}

async function resolveRegistrationRole(db, currentUser, requestedRole) {
  const existingUserCount = await userRepository.countUsers(db);

  if (existingUserCount === 0) {
    return requestedRole || ROLES.ADMIN;
  }

  return requestedRole || ROLES.VIEWER;
}

const register = asyncHandler(async (req, res) => {
  const db = req.app.locals.db;
  const payload = parseRegisterPayload(req.body);
  const role = await resolveRegistrationRole(db, req.user, payload.requestedRole);
  const passwordHash = await hashPassword(payload.password);

  let user;

  try {
    user = await userRepository.createUser(db, {
      name: payload.name,
      email: payload.email,
      passwordHash,
      role
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, "Email is already registered");
    }

    throw error;
  }

  res.status(201).json({
    user,
    token: signToken(user, req.app.locals.jwtSecret)
  });
});

const login = asyncHandler(async (req, res) => {
  const db = req.app.locals.db;
  const payload = parseLoginPayload(req.body);
  const user = await userRepository.findByEmailWithPassword(db, payload.email);

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const passwordMatches = await verifyPassword(payload.password, user.passwordHash);

  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  const { passwordHash, ...publicUser } = user;

  res.status(200).json({
    user: publicUser,
    token: signToken(publicUser, req.app.locals.jwtSecret)
  });
});

module.exports = {
  register,
  login
};
