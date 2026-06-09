const { toIsoString } = require("../utils/date");
const {
  mapMedia,
  MEDIA_COUNTER_COLUMNS,
  MEDIA_COUNTER_JOINS,
  mediaCurrentUserJoins
} = require("./mediaRepository");

function normalizeTagName(tagName) {
  return String(tagName)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .slice(0, 120);
}

function mapTag(row) {
  return {
    id: row.id,
    mediaId: row.media_id,
    tagName: row.tag_name,
    confidence: Number(row.confidence),
    createdAt: toIsoString(row.created_at)
  };
}

async function replaceMediaTags(db, mediaId, tags) {
  await db.query("DELETE FROM media_tags WHERE media_id = $1", [mediaId]);

  const savedTags = [];

  for (const tag of tags) {
    const tagName = normalizeTagName(tag.tagName);

    if (!tagName) {
      continue;
    }

    const result = await db.query(
      `
        INSERT INTO media_tags (media_id, tag_name, confidence)
        VALUES ($1, $2, $3)
        ON CONFLICT (media_id, tag_name)
        DO UPDATE SET confidence = EXCLUDED.confidence
        RETURNING id, media_id, tag_name, confidence, created_at
      `,
      [mediaId, tagName, Number(tag.confidence)]
    );

    savedTags.push(mapTag(result.rows[0]));
  }

  return savedTags;
}

async function listTagsForMedia(db, mediaId) {
  const result = await db.query(
    `
      SELECT id, media_id, tag_name, confidence, created_at
      FROM media_tags
      WHERE media_id = $1
      ORDER BY confidence DESC, tag_name ASC
    `,
    [mediaId]
  );

  return result.rows.map(mapTag);
}

async function upsertMediaUserTag(db, mediaId, userId, isAiDetected) {
  const result = await db.query(
    `
      INSERT INTO media_user_tags (media_id, user_id, is_ai_detected)
      VALUES ($1, $2, $3)
      ON CONFLICT (media_id, user_id)
      DO UPDATE SET is_ai_detected = EXCLUDED.is_ai_detected
      RETURNING id, media_id, user_id, is_ai_detected, created_at
    `,
    [mediaId, userId, isAiDetected]
  );

  const row = result.rows[0];

  return {
    id: row.id,
    mediaId: row.media_id,
    userId: row.user_id,
    isAiDetected: row.is_ai_detected,
    createdAt: toIsoString(row.created_at)
  };
}

async function listPhotosOfUser(db, userId, canViewPrivate, currentUserId) {
  const visibilityFilter = canViewPrivate ? "" : "AND e.visibility = 'Public'";
  const result = await db.query(
    `
      SELECT
        m.id,
        m.event_id,
        m.uploaded_by,
        m.s3_url,
        m.s3_key,
        m.media_type,
        m.original_filename,
        m.content_type,
        m.created_at,
        m.updated_at,
        e.name AS event_name,
        e.visibility AS event_visibility,
        u.name AS uploader_name,
        u.role AS uploader_role,
        ${MEDIA_COUNTER_COLUMNS}
      FROM media_user_tags mut
      JOIN media m ON m.id = mut.media_id
      JOIN events e ON e.id = m.event_id
      JOIN users u ON u.id = m.uploaded_by
      ${MEDIA_COUNTER_JOINS}
      ${mediaCurrentUserJoins(2)}
      WHERE mut.user_id = $1
      ${visibilityFilter}
      ORDER BY mut.created_at DESC, m.created_at DESC
    `,
    [userId, currentUserId]
  );

  return result.rows.map(mapMedia);
}

async function searchMedia(db, filters) {
  const values = [filters.currentUserId || null];
  const whereClauses = [];
  const joinClauses = [
    MEDIA_COUNTER_JOINS,
    mediaCurrentUserJoins(1),
    "LEFT JOIN media_tags search_tags ON search_tags.media_id = m.id"
  ];

  if (!filters.canViewPrivate) {
    whereClauses.push("e.visibility = 'Public'");
  }

  if (filters.q) {
    values.push(`%${filters.q.toLowerCase()}%`);
    const qIndex = values.length;
    whereClauses.push(`(
      LOWER(m.original_filename) LIKE $${qIndex}
      OR LOWER(e.name) LIKE $${qIndex}
      OR LOWER(e.category) LIKE $${qIndex}
      OR LOWER(search_tags.tag_name) LIKE $${qIndex}
    )`);
  }

  if (filters.tag) {
    values.push(filters.tag.toLowerCase());
    const tagIndex = values.length;
    whereClauses.push(`LOWER(search_tags.tag_name) = $${tagIndex}`);
  }

  if (filters.eventId) {
    values.push(filters.eventId);
    whereClauses.push(`m.event_id = $${values.length}`);
  }

  if (filters.photosOfMeUserId) {
    values.push(filters.photosOfMeUserId);
    joinClauses.push(`
      JOIN media_user_tags photos_of_me_tags
        ON photos_of_me_tags.media_id = m.id
        AND photos_of_me_tags.user_id = $${values.length}
    `);
  }

  if (filters.eventName) {
    values.push(`%${filters.eventName.toLowerCase()}%`);
    whereClauses.push(`LOWER(e.name) LIKE $${values.length}`);
  }

  if (filters.userName) {
    values.push(`%${filters.userName.toLowerCase()}%`);
    whereClauses.push(`LOWER(u.name) LIKE $${values.length}`);
  }

  if (filters.startDate) {
    values.push(filters.startDate);
    whereClauses.push(`m.created_at >= $${values.length}`);
  }

  if (filters.endDate) {
    values.push(filters.endDate);
    whereClauses.push(`m.created_at <= $${values.length}`);
  }

  if (filters.tags && filters.tags.length > 0) {
    const lowercaseTags = filters.tags.map((t) => t.toLowerCase());
    values.push(lowercaseTags);
    whereClauses.push(`EXISTS (
      SELECT 1 FROM media_tags mt
      WHERE mt.media_id = m.id AND LOWER(mt.tag_name) = ANY($${values.length}::text[])
    )`);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const result = await db.query(
    `
      SELECT
        DISTINCT
        m.id,
        m.event_id,
        m.uploaded_by,
        m.s3_url,
        m.s3_key,
        m.media_type,
        m.original_filename,
        m.content_type,
        m.created_at,
        m.updated_at,
        e.name AS event_name,
        e.visibility AS event_visibility,
        u.name AS uploader_name,
        u.role AS uploader_role,
        ${MEDIA_COUNTER_COLUMNS}
      FROM media m
      JOIN events e ON e.id = m.event_id
      JOIN users u ON u.id = m.uploaded_by
      ${joinClauses.join("\n")}
      ${whereSql}
      ORDER BY m.created_at DESC, m.id ASC
      LIMIT 100
    `,
    values
  );

  return result.rows.map(mapMedia);
}

module.exports = {
  replaceMediaTags,
  listTagsForMedia,
  upsertMediaUserTag,
  listPhotosOfUser,
  searchMedia,
  normalizeTagName
};
