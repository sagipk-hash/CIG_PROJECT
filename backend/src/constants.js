const ROLES = Object.freeze({
  ADMIN: "Admin",
  PHOTOGRAPHER: "Photographer",
  CLUB_MEMBER: "Club Member",
  VIEWER: "Viewer"
});

const ROLE_VALUES = Object.freeze(Object.values(ROLES));

const VISIBILITIES = Object.freeze({
  PUBLIC: "Public",
  PRIVATE: "Private"
});

const VISIBILITY_VALUES = Object.freeze(Object.values(VISIBILITIES));

const PRIVATE_EVENT_ROLES = Object.freeze([
  ROLES.ADMIN,
  ROLES.PHOTOGRAPHER,
  ROLES.CLUB_MEMBER
]);

const EVENT_CREATOR_ROLES = Object.freeze([ROLES.ADMIN, ROLES.PHOTOGRAPHER]);

const EVENT_SORT_COLUMNS = Object.freeze({
  name: "LOWER(name)",
  date: "date",
  category: "LOWER(category)"
});

const MEDIA_TYPES = Object.freeze({
  IMAGE: "Image",
  VIDEO: "Video"
});

const MEDIA_TYPE_VALUES = Object.freeze(Object.values(MEDIA_TYPES));

const ALLOWED_MEDIA_CONTENT_TYPES = Object.freeze({
  "image/jpeg": MEDIA_TYPES.IMAGE,
  "image/png": MEDIA_TYPES.IMAGE,
  "image/webp": MEDIA_TYPES.IMAGE,
  "video/mp4": MEDIA_TYPES.VIDEO,
  "video/quicktime": MEDIA_TYPES.VIDEO,
  "video/webm": MEDIA_TYPES.VIDEO
});

const MAX_MEDIA_FILE_SIZE_BYTES = 100 * 1024 * 1024;

module.exports = {
  ROLES,
  ROLE_VALUES,
  VISIBILITIES,
  VISIBILITY_VALUES,
  PRIVATE_EVENT_ROLES,
  EVENT_CREATOR_ROLES,
  EVENT_SORT_COLUMNS,
  MEDIA_TYPES,
  MEDIA_TYPE_VALUES,
  ALLOWED_MEDIA_CONTENT_TYPES,
  MAX_MEDIA_FILE_SIZE_BYTES
};
