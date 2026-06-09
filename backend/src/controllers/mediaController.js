const ApiError = require("../errors/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const eventRepository = require("../repositories/eventRepository");
const mediaRepository = require("../repositories/mediaRepository");
const interactionRepository = require("../repositories/interactionRepository");
const aiRepository = require("../repositories/aiRepository");
const { buildMediaObjectKey } = require("../utils/mediaKeys");
const { createWatermarkedImage } = require("../utils/watermark");
const { PRIVATE_EVENT_ROLES, ROLES, MEDIA_TYPES } = require("../constants");
const {
  ensurePlainObject,
  ensureAllowedFields,
  requireTrimmedString,
  validateUuid,
  validateFileName,
  validateContentType,
  inferMediaTypeFromContentType,
  validateMediaType,
  validateFileSize,
  validateS3ObjectKey,
  validateS3Url,
  isUniqueViolation
} = require("../utils/validators");

const sanitizeImageUrlForAi = (url) => {
  if (!url) return url;
  return url.replace("://localhost:5000", "://127.0.0.1:5000");
};

function canViewPrivateEvents(user) {
  return Boolean(user && PRIVATE_EVENT_ROLES.includes(user.role));
}

function ensureVisibleMedia(media, user) {
  if (!media) {
    throw new ApiError(404, "Media not found");
  }

  if (media.eventVisibility === "Private" && !canViewPrivateEvents(user)) {
    throw new ApiError(404, "Media not found");
  }

  return media;
}

async function getVisibleEvent(db, eventId, user) {
  const event = await eventRepository.findVisibleEventById(
    db,
    eventId,
    canViewPrivateEvents(user)
  );

  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  return event;
}

function parsePresignPayload(body) {
  ensurePlainObject(body, "Presign payload");
  ensureAllowedFields(body, ["eventId", "fileName", "contentType", "fileSize"]);

  const eventId = validateUuid(body.eventId, "eventId");
  const fileName = validateFileName(body.fileName);
  const contentType = validateContentType(body.contentType);
  const mediaType = inferMediaTypeFromContentType(contentType);

  return {
    eventId,
    fileName,
    contentType,
    fileSize: validateFileSize(body.fileSize),
    mediaType
  };
}

function parseCompleteUploadPayload(body) {
  ensurePlainObject(body, "Upload completion payload");
  ensureAllowedFields(body, [
    "eventId",
    "objectKey",
    "s3Url",
    "mediaType",
    "originalFilename",
    "contentType"
  ]);

  const eventId = validateUuid(body.eventId, "eventId");
  const contentType = validateContentType(body.contentType);
  const mediaType = validateMediaType(body.mediaType);
  const inferredMediaType = inferMediaTypeFromContentType(contentType);

  if (mediaType !== inferredMediaType) {
    throw new ApiError(400, "mediaType does not match contentType");
  }

  return {
    eventId,
    objectKey: validateS3ObjectKey(body.objectKey, eventId),
    s3Url: body.s3Url,
    mediaType,
    originalFilename: validateFileName(body.originalFilename),
    contentType
  };
}

function parseCommentPayload(body) {
  ensurePlainObject(body, "Comment payload");
  ensureAllowedFields(body, ["body"]);

  return requireTrimmedString(body, "body", {
    minLength: 1,
    maxLength: 1000
  });
}

function emitInteraction(req, media, interactionType, extra = {}) {
  const notificationService = req.app.locals.notificationService;

  if (!notificationService || media.uploadedBy === req.user.id) {
    return;
  }

  notificationService.emitInteraction({
    interactionType,
    ownerId: media.uploadedBy,
    actorId: req.user.id,
    actorName: req.user.name,
    mediaId: media.id,
    eventId: media.eventId,
    eventName: media.eventName,
    ...extra
  });
}

const createPresignedUpload = asyncHandler(async (req, res) => {
  const db = req.app.locals.db;
  const payload = parsePresignPayload(req.body);
  await getVisibleEvent(db, payload.eventId, req.user);

  const objectKey = buildMediaObjectKey(payload.eventId, payload.fileName, payload.contentType);
  let presignedUpload;

  try {
    presignedUpload = {
      uploadUrl: `http://127.0.0.1:5000/local-uploads/${encodeURIComponent(objectKey)}`,
      s3Url: `http://127.0.0.1:5000/local-uploads/${encodeURIComponent(objectKey)}`,
      objectKey: objectKey
    };
  } catch (error) {
    throw new ApiError(502, "Unable to create local upload URL");
  }

  res.status(200).json({
    ...presignedUpload,
    mediaType: payload.mediaType
  });
});

const completeUpload = asyncHandler(async (req, res) => {
  const db = req.app.locals.db;
  const payload = parseCompleteUploadPayload(req.body);
  await getVisibleEvent(db, payload.eventId, req.user);

  try {
    const verifiedObject = { contentType: payload.contentType };
    if (verifiedObject.contentType && verifiedObject.contentType !== payload.contentType) {
      throw new ApiError(400, "Uploaded media content type does not match the registered media");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "Unable to verify uploaded media locally");
  }

  let media;
  try {
    media = await mediaRepository.createMedia(db, {
      eventId: payload.eventId,
      uploadedBy: req.user.id,
      s3Url: payload.s3Url,
      s3Key: payload.objectKey,
      mediaType: payload.mediaType,
      originalFilename: payload.originalFilename,
      contentType: payload.contentType
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, "Media object has already been registered");
    }
    throw error;
  }

  let tags = [];
  if (media.mediaType === MEDIA_TYPES.IMAGE) {
    try {
      const inferenceResult = await req.app.locals.aiInferenceClient.tagImage({
        imageUrl: sanitizeImageUrlForAi(media.s3Url)
      });
      const rawTags = Array.isArray(inferenceResult.tags) ? inferenceResult.tags : [];
      const formattedTags = rawTags
        .map((tag) => ({
          tagName: typeof tag.tagName === "string" ? tag.tagName.trim() : "",
          confidence: Number(tag.confidence || 0)
        }))
        .filter((t) => t.tagName);

      const savedTags = await aiRepository.replaceMediaTags(db, media.id, formattedTags);
      tags = savedTags.map((tag) => ({
        tagName: tag.tagName,
        confidence: tag.confidence
      }));
    } catch (aiError) {
      console.error("AI smart tagging failed during upload:", aiError);
      tags = [];
    }
  }
  media.tags = tags;

  res.status(201).json({ media });
});

const listEventMedia = asyncHandler(async (req, res) => {
  const eventId = validateUuid(req.params.eventId, "eventId");
  await getVisibleEvent(req.app.locals.db, eventId, req.user);
  const media = await mediaRepository.listByEvent(req.app.locals.db, eventId, req.user ? req.user.id : null);
  res.status(200).json({ media });
});

const likeMedia = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  const media = ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  const inserted = await interactionRepository.addLike(req.app.locals.db, mediaId, req.user.id);
  const likeCount = await mediaRepository.countLikes(req.app.locals.db, mediaId);
  if (inserted) emitInteraction(req, media, "like");
  res.status(200).json({ liked: true, likeCount });
});

const unlikeMedia = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  await interactionRepository.removeLike(req.app.locals.db, mediaId, req.user.id);
  const likeCount = await mediaRepository.countLikes(req.app.locals.db, mediaId);
  res.status(200).json({ liked: false, likeCount });
});

const favoriteMedia = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  await interactionRepository.addFavorite(req.app.locals.db, mediaId, req.user.id);
  const favoriteCount = await mediaRepository.countFavorites(req.app.locals.db, mediaId);
  res.status(200).json({ favorited: true, favoriteCount });
});

const unfavoriteMedia = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  await interactionRepository.removeFavorite(req.app.locals.db, mediaId, req.user.id);
  const favoriteCount = await mediaRepository.countFavorites(req.app.locals.db, mediaId);
  res.status(200).json({ favorited: false, favoriteCount });
});

const createComment = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  const media = ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  const body = parseCommentPayload(req.body);
  const comment = await interactionRepository.createComment(req.app.locals.db, mediaId, req.user.id, body);
  emitInteraction(req, media, "comment", { commentId: comment.id, body: comment.body });
  res.status(201).json({ comment });
});

const listComments = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user ? req.user.id : null),
    req.user
  );
  const comments = await interactionRepository.listComments(req.app.locals.db, mediaId);
  res.status(200).json({ comments });
});

const deleteComment = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  const commentId = validateUuid(req.params.commentId, "comment id");
  ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );
  const comment = await interactionRepository.findCommentById(req.app.locals.db, commentId);
  if (!comment || comment.mediaId !== mediaId) throw new ApiError(404, "Comment not found");
  if (req.user.role !== ROLES.ADMIN && comment.userId !== req.user.id) {
    throw new ApiError(403, "Only admins or the comment owner can delete this comment");
  }
  await interactionRepository.deleteComment(req.app.locals.db, commentId);
  res.status(204).send();
});

const downloadWatermarkedMedia = asyncHandler(async (req, res) => {
  const fs = require("fs");
  const path = require("path");
  const mediaId = validateUuid(req.params.id, "media id");
  const media = ensureVisibleMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );

  if (media.mediaType !== MEDIA_TYPES.IMAGE) {
    throw new ApiError(400, "Only image media can be watermarked");
  }

  let sourceBuffer;
  try {
    // CORRECTED: Using raw s3Key without double-encoding
    const filePath = path.join(process.cwd(), "uploads", media.s3Key);
    sourceBuffer = fs.readFileSync(filePath);
  } catch (error) {
    console.error("Local file error:", error);
    throw new ApiError(502, "Unable to fetch media from local storage");
  }

  const watermarked = await createWatermarkedImage(sourceBuffer, {
    eventName: media.eventName,
    userRole: req.user.role
  });

  const downloadName = media.originalFilename.replace(/\.[^.]+$/, "");
  res.setHeader("Content-Type", watermarked.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${downloadName}-watermarked.png"`);
  res.status(200).send(watermarked.buffer);
});

module.exports = {
  createPresignedUpload,
  completeUpload,
  listEventMedia,
  likeMedia,
  unlikeMedia,
  favoriteMedia,
  unfavoriteMedia,
  createComment,
  listComments,
  deleteComment,
  downloadWatermarkedMedia
};