const ApiError = require("../errors/ApiError");

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      next(new ApiError(401, "Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ApiError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

module.exports = authorizeRoles;
