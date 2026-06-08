const ApiError = require("../errors/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const aiRepository = require("../repositories/aiRepository");
const { PRIVATE_EVENT_ROLES } = require("../constants");
const { validateUuid } = require("../utils/validators");

function canViewPrivateEvents(user) {
  return Boolean(user && PRIVATE_EVENT_ROLES.includes(user.role));
}

function getTrimmedQueryParam(value, field, maxLength) {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  const normalizedValue = String(value).trim();

  if (normalizedValue.length > maxLength) {
    throw new ApiError(400, `${field} must be ${maxLength} characters or fewer`);
  }

  return normalizedValue;
}

function parseBooleanParam(value) {
  if (value === undefined || value === null || value === "") {
    return false;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new ApiError(400, "photosOfMe must be true or false");
}

const searchMedia = asyncHandler(async (req, res) => {
  const q = getTrimmedQueryParam(req.query.q, "q", 120);
  const tag = getTrimmedQueryParam(req.query.tag, "tag", 120);
  const photosOfMe = parseBooleanParam(req.query.photosOfMe);
  let eventId = "";

  if (req.query.eventId !== undefined && req.query.eventId !== "") {
    eventId = validateUuid(req.query.eventId, "eventId");
  }

  if (photosOfMe && !req.user) {
    throw new ApiError(401, "Authentication required");
  }

  const media = await aiRepository.searchMedia(req.app.locals.db, {
    q,
    tag,
    eventId,
    photosOfMeUserId: photosOfMe ? req.user.id : "",
    canViewPrivate: canViewPrivateEvents(req.user),
    currentUserId: req.user ? req.user.id : null
  });

  res.status(200).json({ media });
});

module.exports = {
  searchMedia
};
