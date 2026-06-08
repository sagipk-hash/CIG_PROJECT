const { toIsoString } = require("../utils/date");

const USER_COLUMNS = `
  id,
  name,
  email,
  role,
  reference_selfie_url,
  face_embedding,
  created_at,
  updated_at
`;

function parseJsonValue(value) {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    return JSON.parse(value);
  }

  return value;
}

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    referenceSelfieUrl: row.reference_selfie_url || null,
    hasFaceEmbedding: Boolean(row.face_embedding),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };
}

async function countUsers(db) {
  const result = await db.query("SELECT COUNT(*) AS count FROM users");
  return Number(result.rows[0].count);
}

async function createUser(db, user) {
  const result = await db.query(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING ${USER_COLUMNS}
    `,
    [user.name, user.email, user.passwordHash, user.role]
  );

  return mapUser(result.rows[0]);
}

async function findById(db, id) {
  const result = await db.query(
    `
      SELECT ${USER_COLUMNS}
      FROM users
      WHERE id = $1
    `,
    [id]
  );

  return mapUser(result.rows[0]);
}

async function findByEmailWithPassword(db, email) {
  const result = await db.query(
    `
      SELECT
        ${USER_COLUMNS},
        password_hash
      FROM users
      WHERE email = $1
    `,
    [email]
  );

  const row = result.rows[0];

  if (!row) {
    return null;
  }

  return {
    ...mapUser(row),
    passwordHash: row.password_hash
  };
}

async function updateFaceProfile(db, userId, referenceSelfieUrl, faceEmbedding) {
  const result = await db.query(
    `
      UPDATE users
      SET
        reference_selfie_url = $2,
        face_embedding = $3,
        updated_at = NOW()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}
    `,
    [userId, referenceSelfieUrl, JSON.stringify(faceEmbedding)]
  );

  return mapUser(result.rows[0]);
}

async function findUsersWithFaceEmbeddings(db) {
  const result = await db.query(
    `
      SELECT id, name, email, role, reference_selfie_url, face_embedding, created_at, updated_at
      FROM users
      WHERE face_embedding IS NOT NULL
    `
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    referenceSelfieUrl: row.reference_selfie_url,
    faceEmbedding: parseJsonValue(row.face_embedding),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  }));
}

module.exports = {
  countUsers,
  createUser,
  findById,
  findByEmailWithPassword,
  updateFaceProfile,
  findUsersWithFaceEmbeddings,
  mapUser
};
