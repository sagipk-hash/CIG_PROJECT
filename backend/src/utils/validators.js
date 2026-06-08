const ApiError = require("../errors/ApiError");
const {
  ROLE_VALUES,
  VISIBILITY_VALUES,
  EVENT_SORT_COLUMNS,
  MEDIA_TYPE_VALUES,
  ALLOWED_MEDIA_CONTENT_TYPES,
  MAX_MEDIA_FILE_SIZE_BYTES
} = require("../constants");

function ensurePlainObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, `${label} must be a JSON object`);
  }
}

function ensureAllowedFields(body, allowedFields) {
  const unknownFields = Object.keys(body).filter((field) => !allowedFields.includes(field));
  if (unknownFields.length > 0) {
    throw new ApiError(400, "Request contains unsupported fields", { fields: unknownFields });
  }
}

function requireTrimmedString(body, field, options = {}) {
  const value = body[field];
  const minLength = options.minLength || 1;
  const maxLength = options.maxLength || 255;

  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }

  const trimmedValue = value.trim();

  if (trimmedValue.length < minLength) {
    throw new ApiError(400, `${field} must be at least ${minLength} character(s)`);
  }

  if (trimmedValue.length > maxLength) {
    throw new ApiError(400, `${field} must be ${maxLength} characters or fewer`);
  }

  return trimmedValue;
}

function optionalTrimmedString(body, field, options = {}) {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return undefined;
  }

  return requireTrimmedString(body, field, options);
}

function validateEmail(email) {
  if (typeof email !== "string") {
    throw new ApiError(400, "email must be a string");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (normalizedEmail.length > 320 || !emailPattern.test(normalizedEmail)) {
    throw new ApiError(400, "email must be a valid email address");
  }

  return normalizedEmail;
}

function validatePassword(password) {
  if (typeof password !== "string") {
    throw new ApiError(400, "password must be a string");
  }

  if (password.length < 8 || password.length > 128) {
    throw new ApiError(400, "password must be between 8 and 128 characters");
  }

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new ApiError(400, "password must include at least one letter and one number");
  }

  return password;
}

function validateRole(role) {
  if (typeof role !== "string" || !ROLE_VALUES.includes(role)) {
    throw new ApiError(400, "role must be one of Admin, Photographer, Club Member, Viewer");
  }

  return role;
}

function validateVisibility(visibility) {
  if (typeof visibility !== "string" || !VISIBILITY_VALUES.includes(visibility)) {
    throw new ApiError(400, "visibility must be Public or Private");
  }

  return visibility;
}

function validateEventDate(value) {
  if (typeof value !== "string" && !(value instanceof Date)) {
    throw new ApiError(400, "date must be a valid ISO-8601 date string");
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new ApiError(400, "date must be a valid ISO-8601 date string");
  }

  return parsedDate.toISOString();
}

function validateUuid(value, field) {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new ApiError(400, `${field} must be a valid UUID`);
  }

  return value;
}

function validateFileName(value) {
  const fileName = requireTrimmedString({ fileName: value }, "fileName", {
    minLength: 1,
    maxLength: 255
  });

  if (/[\\/:*?"<>|]/.test(fileName) || fileName.includes("..")) {
    throw new ApiError(400, "fileName contains unsupported characters");
  }

  return fileName;
}

function validateContentType(value) {
  const contentType = requireTrimmedString({ contentType: value }, "contentType", {
    minLength: 3,
    maxLength: 120
  }).toLowerCase();

  if (!Object.prototype.hasOwnProperty.call(ALLOWED_MEDIA_CONTENT_TYPES, contentType)) {
    throw new ApiError(400, "contentType is not supported");
  }

  return contentType;
}

function inferMediaTypeFromContentType(contentType) {
  const mediaType = ALLOWED_MEDIA_CONTENT_TYPES[contentType];

  if (!mediaType) {
    throw new ApiError(400, "contentType is not supported");
  }

  return mediaType;
}

function validateMediaType(value) {
  if (typeof value !== "string" || !MEDIA_TYPE_VALUES.includes(value)) {
    throw new ApiError(400, "mediaType must be Image or Video");
  }

  return value;
}

function validateFileSize(value) {
  const fileSize = Number(value);

  if (!Number.isInteger(fileSize) || fileSize <= 0) {
    throw new ApiError(400, "fileSize must be a positive integer");
  }

  if (fileSize > MAX_MEDIA_FILE_SIZE_BYTES) {
    throw new ApiError(400, "fileSize exceeds the 100MB limit");
  }

  return fileSize;
}

function validateS3ObjectKey(value, eventId) {
  const objectKey = requireTrimmedString({ objectKey: value }, "objectKey", {
    minLength: 1,
    maxLength: 1024
  });

  if (!objectKey.startsWith(`events/${eventId}/media/`) || objectKey.includes("..")) {
    throw new ApiError(400, "objectKey does not match the target event");
  }

  return objectKey;
}

function validateS3Url(value) {
  const s3Url = requireTrimmedString({ s3Url: value }, "s3Url", {
    minLength: 8,
    maxLength: 2048
  });

  let parsedUrl;

  try {
    parsedUrl = new URL(s3Url);
  } catch (error) {
    throw new ApiError(400, "s3Url must be a valid URL");
  }

  if (parsedUrl.protocol !== "https:") {
    throw new ApiError(400, "s3Url must use https");
  }

  return s3Url;
}

function validateSortBy(sortBy) {
  if (sortBy === undefined || sortBy === null || sortBy === "") {
    return "date";
  }

  const normalizedSortBy = String(sortBy).toLowerCase().replace(/[\s_-]/g, "");

  if (normalizedSortBy === "name" || normalizedSortBy === "eventname") {
    return "name";
  }

  if (normalizedSortBy === "date") {
    return "date";
  }

  if (normalizedSortBy === "category") {
    return "category";
  }

  throw new ApiError(400, `sortBy must be one of ${Object.keys(EVENT_SORT_COLUMNS).join(", ")}`);
}

function validateSortOrder(sortOrder) {
  if (sortOrder === undefined || sortOrder === null || sortOrder === "") {
    return "ASC";
  }

  const normalizedSortOrder = String(sortOrder).toLowerCase();

  if (normalizedSortOrder === "asc") {
    return "ASC";
  }

  if (normalizedSortOrder === "desc") {
    return "DESC";
  }

  throw new ApiError(400, "sortOrder must be asc or desc");
}

function isUniqueViolation(error) {
  return error && (error.code === "23505" || /duplicate key|unique constraint/i.test(error.message || ""));
}

module.exports = {
  ensurePlainObject,
  ensureAllowedFields,
  requireTrimmedString,
  optionalTrimmedString,
  validateEmail,
  validatePassword,
  validateRole,
  validateVisibility,
  validateEventDate,
  validateUuid,
  validateFileName,
  validateContentType,
  inferMediaTypeFromContentType,
  validateMediaType,
  validateFileSize,
  validateS3ObjectKey,
  validateS3Url,
  validateSortBy,
  validateSortOrder,
  isUniqueViolation
};
