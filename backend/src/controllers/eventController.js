const ApiError = require("../errors/ApiError");
const eventRepository = require("../repositories/eventRepository");
const { PRIVATE_EVENT_ROLES, ROLES } = require("../constants");
const asyncHandler = require("../utils/asyncHandler");
const {
  ensurePlainObject,
  ensureAllowedFields,
  requireTrimmedString,
  optionalTrimmedString,
  validateVisibility,
  validateEventDate,
  validateUuid,
  validateSortBy,
  validateSortOrder
} = require("../utils/validators");

function canViewPrivateEvents(user) {
  return Boolean(user && PRIVATE_EVENT_ROLES.includes(user.role));
}

function parseCreateEventPayload(body) {
  ensurePlainObject(body, "Event payload");
  ensureAllowedFields(body, ["name", "description", "category", "date", "visibility"]);

  return {
    name: requireTrimmedString(body, "name", { minLength: 1, maxLength: 160 }),
    description: requireTrimmedString(body, "description", { minLength: 1, maxLength: 5000 }),
    category: requireTrimmedString(body, "category", { minLength: 1, maxLength: 80 }),
    date: validateEventDate(body.date),
    visibility: validateVisibility(body.visibility)
  };
}

function parseUpdateEventPayload(body) {
  ensurePlainObject(body, "Event update payload");
  ensureAllowedFields(body, ["name", "description", "category", "date", "visibility"]);

  const updates = {};
  const name = optionalTrimmedString(body, "name", { minLength: 1, maxLength: 160 });
  const description = optionalTrimmedString(body, "description", { minLength: 1, maxLength: 5000 });
  const category = optionalTrimmedString(body, "category", { minLength: 1, maxLength: 80 });

  if (name !== undefined) {
    updates.name = name;
  }

  if (description !== undefined) {
    updates.description = description;
  }

  if (category !== undefined) {
    updates.category = category;
  }

  if (Object.prototype.hasOwnProperty.call(body, "date")) {
    updates.date = validateEventDate(body.date);
  }

  if (Object.prototype.hasOwnProperty.call(body, "visibility")) {
    updates.visibility = validateVisibility(body.visibility);
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "At least one event field must be provided");
  }

  return updates;
}

function assertCanModifyEvent(user, event) {
  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  if (user.role === ROLES.ADMIN) {
    return;
  }

  if (event.creatorId === user.id) {
    return;
  }

  throw new ApiError(403, "Only admins or the event creator can modify this event");
}

const createEvent = asyncHandler(async (req, res) => {
  const payload = parseCreateEventPayload(req.body);
  const event = await eventRepository.createEvent(req.app.locals.db, {
    ...payload,
    creatorId: req.user.id
  });

  res.status(201).json({ event });
});

const listEvents = asyncHandler(async (req, res) => {
  const sortBy = validateSortBy(req.query.sortBy);
  const sortOrder = validateSortOrder(req.query.sortOrder);
  const events = await eventRepository.listEvents(req.app.locals.db, {
    canViewPrivate: canViewPrivateEvents(req.user),
    sortBy,
    sortOrder
  });

  res.status(200).json({ events });
});

const getEvent = asyncHandler(async (req, res) => {
  const eventId = validateUuid(req.params.id, "event id");
  const event = await eventRepository.findVisibleEventById(
    req.app.locals.db,
    eventId,
    canViewPrivateEvents(req.user)
  );

  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  res.status(200).json({ event });
});

const updateEvent = asyncHandler(async (req, res) => {
  const eventId = validateUuid(req.params.id, "event id");
  const existingEvent = await eventRepository.findById(req.app.locals.db, eventId);
  assertCanModifyEvent(req.user, existingEvent);

  const updates = parseUpdateEventPayload(req.body);
  const event = await eventRepository.updateEvent(req.app.locals.db, eventId, updates);

  res.status(200).json({ event });
});

const deleteEvent = asyncHandler(async (req, res) => {
  const eventId = validateUuid(req.params.id, "event id");
  const existingEvent = await eventRepository.findById(req.app.locals.db, eventId);
  assertCanModifyEvent(req.user, existingEvent);

  await eventRepository.deleteEvent(req.app.locals.db, eventId);
  res.status(204).send();
});

module.exports = {
  createEvent,
  listEvents,
  getEvent,
  updateEvent,
  deleteEvent
};
