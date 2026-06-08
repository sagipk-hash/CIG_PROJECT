const ApiError = require("../errors/ApiError");

function notFoundHandler(req, res, next) {
  next(new ApiError(404, "Route not found"));
}

function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || 500;
  const payload = {
    error: {
      message: statusCode === 500 ? "Internal server error" : error.message
    }
  };

  if (error.details) {
    payload.error.details = error.details;
  }

  if (statusCode === 500 && process.env.NODE_ENV !== "test") {
    console.error(error);
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
