const { randomUUID } = require("crypto");

function getExtension(fileName, contentType) {
  const extensionFromName = fileName.includes(".")
    ? fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase()
    : "";

  if (extensionFromName) {
    return extensionFromName.replace(/[^a-z0-9]/g, "");
  }

  const extensionByContentType = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm"
  };

  return extensionByContentType[contentType] || "bin";
}

function buildMediaObjectKey(eventId, fileName, contentType) {
  const extension = getExtension(fileName, contentType);
  return `events/${eventId}/media/${randomUUID()}.${extension}`;
}

function buildReferenceSelfieObjectKey(userId, fileName, contentType) {
  const extension = getExtension(fileName, contentType);
  return `users/${userId}/reference-selfies/${randomUUID()}.${extension}`;
}

module.exports = {
  buildMediaObjectKey,
  buildReferenceSelfieObjectKey
};
