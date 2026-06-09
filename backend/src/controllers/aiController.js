const ApiError = require("../errors/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const mediaRepository = require("../repositories/mediaRepository");
const userRepository = require("../repositories/userRepository");
const aiRepository = require("../repositories/aiRepository");
const { cosineSimilarity } = require("../utils/cosineSimilarity");
const { buildReferenceSelfieObjectKey } = require("../utils/mediaKeys");
const { PRIVATE_EVENT_ROLES, MEDIA_TYPES } = require("../constants");
const {
  ensurePlainObject,
  ensureAllowedFields,
  validateS3Url,
  validateUuid,
  validateFileName,
  validateContentType,
  inferMediaTypeFromContentType,
  validateFileSize
} = require("../utils/validators");

const sanitizeImageUrlForAi = (url) => {
  if (!url) return url;
  return url.replace("://localhost:5000", "://127.0.0.1:5000");
};

function canViewPrivateEvents(user) {
  return Boolean(user && PRIVATE_EVENT_ROLES.includes(user.role));
}

function ensureVisibleImageMedia(media, user) {
  if (!media) {
    throw new ApiError(404, "Media not found");
  }

  if (media.eventVisibility === "Private" && !canViewPrivateEvents(user)) {
    throw new ApiError(404, "Media not found");
  }

  if (media.mediaType !== MEDIA_TYPES.IMAGE) {
    throw new ApiError(400, "AI inference is only supported for image media");
  }

  return media;
}

function validateEmbedding(embedding) {
  if (!Array.isArray(embedding) || embedding.length !== 128) {
    throw new ApiError(502, "AI service returned an invalid face embedding");
  }

  return embedding.map((value) => {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      throw new ApiError(502, "AI service returned an invalid face embedding");
    }

    return numericValue;
  });
}

function validateTags(tags) {
  if (!Array.isArray(tags)) {
    throw new ApiError(502, "AI service returned invalid tags");
  }

  return tags.slice(0, 20).map((tag) => {
    const tagName = typeof tag.tagName === "string" ? tag.tagName.trim() : "";
    const confidence = Number(tag.confidence);

    if (!tagName || tagName.length > 120 || !Number.isFinite(confidence)) {
      throw new ApiError(502, "AI service returned invalid tags");
    }

    if (confidence < 0 || confidence > 1) {
      throw new ApiError(502, "AI service returned invalid tags");
    }

    return {
      tagName,
      confidence
    };
  });
}

function parseReferenceFacePayload(body) {
  ensurePlainObject(body, "Reference face payload");
  ensureAllowedFields(body, ["referenceSelfieUrl"]);

  // BYPASS: Stop checking for an Amazon 'https' URL since we are local
  if (!body.referenceSelfieUrl || typeof body.referenceSelfieUrl !== 'string') {
    throw new ApiError(400, "referenceSelfieUrl is missing or invalid");
  }

  return {
    referenceSelfieUrl: body.referenceSelfieUrl
  };
}

function parseReferenceSelfiePresignPayload(body) {
  ensurePlainObject(body, "Reference selfie presign payload");
  ensureAllowedFields(body, ["fileName", "contentType", "fileSize"]);

  const fileName = validateFileName(body.fileName);
  const contentType = validateContentType(body.contentType);

  if (inferMediaTypeFromContentType(contentType) !== MEDIA_TYPES.IMAGE) {
    throw new ApiError(400, "Reference selfie must be an image");
  }

  return {
    fileName,
    contentType,
    fileSize: validateFileSize(body.fileSize)
  };
}

function parseFaceMatchPayload(body) {
  if (body === undefined || body === null || Object.keys(body).length === 0) {
    return {
      threshold: Number(process.env.AI_FACE_MATCH_THRESHOLD || 0.86)
    };
  }

  ensurePlainObject(body, "Face match payload");
  ensureAllowedFields(body, ["threshold"]);

  const threshold = Number(body.threshold);

  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new ApiError(400, "threshold must be a number between 0 and 1");
  }

  return { threshold };
}

const createReferenceSelfiePresign = asyncHandler(async (req, res) => {
  const payload = parseReferenceSelfiePresignPayload(req.body);
  const objectKey = buildReferenceSelfieObjectKey(
    req.user.id,
    payload.fileName,
    payload.contentType
  );

  let presignedUpload;

  try {
    // BYPASS S3: Force the app to upload directly to our local Node server instead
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
    mediaType: MEDIA_TYPES.IMAGE
  });
});

const updateMyReferenceFace = asyncHandler(async (req, res) => {
  const payload = parseReferenceFacePayload(req.body);
  let inferenceResult;

  try {
    const aiPayload = {
      imageUrl: sanitizeImageUrlForAi(payload.referenceSelfieUrl)
    };
    console.log("[Bridge Audit] Sending to extractFace:", aiPayload);
    inferenceResult = await req.app.locals.aiInferenceClient.extractFace(aiPayload);
  } catch (error) {
    console.error("DETAILED SELFIE EXTRACTION ERROR:", error);
    throw new ApiError(502, "AI face extraction service failed");
  }

  const embedding = validateEmbedding(inferenceResult.embedding);
  const user = await userRepository.updateFaceProfile(
    req.app.locals.db,
    req.user.id,
    payload.referenceSelfieUrl,
    embedding
  );

  const threshold = Number(process.env.AI_FACE_MATCH_THRESHOLD || 0.86);
  const matches = [];

  try {
    const mediaResult = await req.app.locals.db.query(
      "SELECT id, s3_url FROM media WHERE media_type = 'Image'"
    );

    for (const mediaRow of mediaResult.rows) {
      try {
        const mediaInference = await req.app.locals.aiInferenceClient.extractFace({
          imageUrl: sanitizeImageUrlForAi(mediaRow.s3Url)
        });
        const mediaEmbedding = validateEmbedding(mediaInference.embedding);
        const similarity = cosineSimilarity(embedding, mediaEmbedding);

        if (similarity >= threshold) {
          await aiRepository.upsertMediaUserTag(
            req.app.locals.db,
            mediaRow.id,
            req.user.id,
            true
          );
          matches.push(mediaRow);
        }
      } catch (err) {
        console.warn(`Face matching failed for media ${mediaRow.id}:`, err.message);
      }
    }
  } catch (err) {
    console.error("Scanning media database for face matching failed:", err);
  }

  res.status(200).json({
    user,
    modelName: inferenceResult.modelName,
    faceCount: inferenceResult.faceCount,
    matches
  });
});

const generateMediaTags = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  const media = ensureVisibleImageMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );

  let inferenceResult;

  try {
    inferenceResult = await req.app.locals.aiInferenceClient.tagImage({
      imageUrl: sanitizeImageUrlForAi(media.s3Url)
    });
  } catch (error) {
    throw new ApiError(502, "AI image tagging service failed");
  }

  const tags = validateTags(inferenceResult.tags);
  const savedTags = await aiRepository.replaceMediaTags(req.app.locals.db, mediaId, tags);

  res.status(200).json({
    mediaId,
    modelName: inferenceResult.modelName,
    tags: savedTags.map((tag) => ({
      tagName: tag.tagName,
      confidence: tag.confidence
    }))
  });
});

const matchMediaFaces = asyncHandler(async (req, res) => {
  const mediaId = validateUuid(req.params.id, "media id");
  const payload = parseFaceMatchPayload(req.body);
  const media = ensureVisibleImageMedia(
    await mediaRepository.findByIdWithContext(req.app.locals.db, mediaId, req.user.id),
    req.user
  );

  let inferenceResult;

  try {
    inferenceResult = await req.app.locals.aiInferenceClient.extractFace({
      imageUrl: sanitizeImageUrlForAi(media.s3Url)
    });
  } catch (error) {
    throw new ApiError(502, "AI face extraction service failed");
  }

  const mediaEmbedding = validateEmbedding(inferenceResult.embedding);
  const usersWithEmbeddings = await userRepository.findUsersWithFaceEmbeddings(req.app.locals.db);
  const matches = [];

  for (const candidateUser of usersWithEmbeddings) {
    const similarity = cosineSimilarity(mediaEmbedding, candidateUser.faceEmbedding);

    if (similarity >= payload.threshold) {
      const mediaUserTag = await aiRepository.upsertMediaUserTag(
        req.app.locals.db,
        mediaId,
        candidateUser.id,
        true
      );

      matches.push({
        userId: candidateUser.id,
        name: candidateUser.name,
        role: candidateUser.role,
        similarity: Number(similarity.toFixed(6)),
        isAiDetected: mediaUserTag.isAiDetected
      });
    }
  }

  res.status(200).json({
    mediaId,
    modelName: inferenceResult.modelName,
    faceCount: inferenceResult.faceCount,
    threshold: payload.threshold,
    matches
  });
});

const listPhotosOfMe = asyncHandler(async (req, res) => {
  const media = await aiRepository.listPhotosOfUser(
    req.app.locals.db,
    req.user.id,
    canViewPrivateEvents(req.user),
    req.user.id
  );

  res.status(200).json({ media });
});

module.exports = {
  createReferenceSelfiePresign,
  updateMyReferenceFace,
  generateMediaTags,
  matchMediaFaces,
  listPhotosOfMe
};