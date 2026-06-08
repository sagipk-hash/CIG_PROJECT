const { toIsoString } = require("../utils/date");

function mapComment(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    mediaId: row.media_id,
    userId: row.user_id,
    body: row.body,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    user: row.user_name
      ? {
          id: row.user_id,
          name: row.user_name,
          role: row.user_role
        }
      : undefined
  };
}

async function addLike(db, mediaId, userId) {
  const result = await db.query(
    `
      INSERT INTO likes (media_id, user_id)
      VALUES ($1, $2)
      ON CONFLICT (media_id, user_id) DO NOTHING
      RETURNING id
    `,
    [mediaId, userId]
  );

  return result.rowCount > 0;
}

async function removeLike(db, mediaId, userId) {
  await db.query("DELETE FROM likes WHERE media_id = $1 AND user_id = $2", [mediaId, userId]);
}

async function addFavorite(db, mediaId, userId) {
  const result = await db.query(
    `
      INSERT INTO favorites (media_id, user_id)
      VALUES ($1, $2)
      ON CONFLICT (media_id, user_id) DO NOTHING
      RETURNING id
    `,
    [mediaId, userId]
  );

  return result.rowCount > 0;
}

async function removeFavorite(db, mediaId, userId) {
  await db.query("DELETE FROM favorites WHERE media_id = $1 AND user_id = $2", [mediaId, userId]);
}

async function createComment(db, mediaId, userId, body) {
  const result = await db.query(
    `
      INSERT INTO comments (media_id, user_id, body)
      VALUES ($1, $2, $3)
      RETURNING id, media_id, user_id, body, created_at, updated_at
    `,
    [mediaId, userId, body]
  );

  return mapComment(result.rows[0]);
}

async function listComments(db, mediaId) {
  const result = await db.query(
    `
      SELECT
        c.id,
        c.media_id,
        c.user_id,
        c.body,
        c.created_at,
        c.updated_at,
        u.name AS user_name,
        u.role AS user_role
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.media_id = $1
      ORDER BY c.created_at ASC, c.id ASC
    `,
    [mediaId]
  );

  return result.rows.map(mapComment);
}

async function findCommentById(db, commentId) {
  const result = await db.query(
    `
      SELECT id, media_id, user_id, body, created_at, updated_at
      FROM comments
      WHERE id = $1
    `,
    [commentId]
  );

  return mapComment(result.rows[0]);
}

async function deleteComment(db, commentId) {
  await db.query("DELETE FROM comments WHERE id = $1", [commentId]);
}

module.exports = {
  addLike,
  removeLike,
  addFavorite,
  removeFavorite,
  createComment,
  listComments,
  findCommentById,
  deleteComment,
  mapComment
};
