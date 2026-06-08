const { toIsoString } = require("../utils/date");

const MEDIA_COLUMNS = `
  m.id,
  m.event_id,
  m.uploaded_by,
  m.s3_url,
  m.s3_key,
  m.media_type,
  m.original_filename,
  m.content_type,
  m.created_at,
  m.updated_at
`;

const MEDIA_COUNTER_JOINS = `
  LEFT JOIN (
    SELECT media_id, COUNT(*) AS like_count
    FROM likes
    GROUP BY media_id
  ) like_counts ON like_counts.media_id = m.id
  LEFT JOIN (
    SELECT media_id, COUNT(*) AS comment_count
    FROM comments
    GROUP BY media_id
  ) comment_counts ON comment_counts.media_id = m.id
  LEFT JOIN (
    SELECT media_id, COUNT(*) AS favorite_count
    FROM favorites
    GROUP BY media_id
  ) favorite_counts ON favorite_counts.media_id = m.id
`;

function mediaCurrentUserJoins(parameterIndex) {
  return `
    LEFT JOIN likes current_likes
      ON current_likes.media_id = m.id
      AND current_likes.user_id = $${parameterIndex}
    LEFT JOIN favorites current_favorites
      ON current_favorites.media_id = m.id
      AND current_favorites.user_id = $${parameterIndex}
  `;
}

const MEDIA_COUNTER_COLUMNS = `
  COALESCE(like_counts.like_count, 0) AS like_count,
  COALESCE(comment_counts.comment_count, 0) AS comment_count,
  COALESCE(favorite_counts.favorite_count, 0) AS favorite_count,
  current_likes.id IS NOT NULL AS liked_by_current_user,
  current_favorites.id IS NOT NULL AS favorited_by_current_user
`;

function mapMedia(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    eventId: row.event_id,
    uploadedBy: row.uploaded_by,
    s3Url: row.s3_url,
    s3Key: row.s3_key,
    mediaType: row.media_type,
    originalFilename: row.original_filename,
    contentType: row.content_type,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    eventName: row.event_name,
    eventVisibility: row.event_visibility,
    uploaderName: row.uploader_name,
    uploaderRole: row.uploader_role,
    likeCount: Number(row.like_count || 0),
    commentCount: Number(row.comment_count || 0),
    favoriteCount: Number(row.favorite_count || 0),
    likedByCurrentUser: Boolean(row.liked_by_current_user),
    favoritedByCurrentUser: Boolean(row.favorited_by_current_user)
  };
}

async function createMedia(db, media) {
  const result = await db.query(
    `
      INSERT INTO media (
        event_id,
        uploaded_by,
        s3_url,
        s3_key,
        media_type,
        original_filename,
        content_type
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        event_id,
        uploaded_by,
        s3_url,
        s3_key,
        media_type,
        original_filename,
        content_type,
        created_at,
        updated_at,
        0 AS like_count,
        0 AS comment_count,
        0 AS favorite_count,
        false AS liked_by_current_user,
        false AS favorited_by_current_user
    `,
    [
      media.eventId,
      media.uploadedBy,
      media.s3Url,
      media.s3Key,
      media.mediaType,
      media.originalFilename,
      media.contentType
    ]
  );

  return mapMedia(result.rows[0]);
}

async function listByEvent(db, eventId, currentUserId, limit, offset = 0) {
  const paginationClause = Number.isInteger(limit) ? "LIMIT $3 OFFSET $4" : "";
  const values = Number.isInteger(limit)
    ? [eventId, currentUserId || null, limit, offset]
    : [eventId, currentUserId || null];

  const result = await db.query(
    `
      SELECT
        ${MEDIA_COLUMNS},
        e.name AS event_name,
        e.visibility AS event_visibility,
        u.name AS uploader_name,
        u.role AS uploader_role,
        ${MEDIA_COUNTER_COLUMNS}
      FROM media m
      JOIN events e ON e.id = m.event_id
      JOIN users u ON u.id = m.uploaded_by
      ${MEDIA_COUNTER_JOINS}
      ${mediaCurrentUserJoins(2)}
      WHERE m.event_id = $1
      ORDER BY m.created_at DESC, m.id ASC
      ${paginationClause}
    `,
    values
  );

  return result.rows.map(mapMedia);
}

async function findByIdWithContext(db, id, currentUserId) {
  const result = await db.query(
    `
      SELECT
        ${MEDIA_COLUMNS},
        e.name AS event_name,
        e.visibility AS event_visibility,
        u.name AS uploader_name,
        u.role AS uploader_role,
        ${MEDIA_COUNTER_COLUMNS}
      FROM media m
      JOIN events e ON e.id = m.event_id
      JOIN users u ON u.id = m.uploaded_by
      ${MEDIA_COUNTER_JOINS}
      ${mediaCurrentUserJoins(2)}
      WHERE m.id = $1
    `,
    [id, currentUserId || null]
  );

  return mapMedia(result.rows[0]);
}

async function countLikes(db, mediaId) {
  const result = await db.query("SELECT COUNT(*) AS count FROM likes WHERE media_id = $1", [mediaId]);
  return Number(result.rows[0].count);
}

async function countFavorites(db, mediaId) {
  const result = await db.query("SELECT COUNT(*) AS count FROM favorites WHERE media_id = $1", [
    mediaId
  ]);
  return Number(result.rows[0].count);
}

module.exports = {
  createMedia,
  listByEvent,
  findByIdWithContext,
  countLikes,
  countFavorites,
  mapMedia,
  MEDIA_COUNTER_COLUMNS,
  MEDIA_COUNTER_JOINS,
  mediaCurrentUserJoins
};
