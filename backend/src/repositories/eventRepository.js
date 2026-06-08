const { EVENT_SORT_COLUMNS } = require("../constants");
const { toIsoString } = require("../utils/date");

const EVENT_COLUMNS = `
  id,
  name,
  description,
  category,
  date,
  visibility,
  creator_id,
  created_at,
  updated_at
`;

function mapEvent(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    date: toIsoString(row.date),
    visibility: row.visibility,
    creatorId: row.creator_id,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };
}

async function createEvent(db, event) {
  const result = await db.query(
    `
      INSERT INTO events (name, description, category, date, visibility, creator_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${EVENT_COLUMNS}
    `,
    [
      event.name,
      event.description,
      event.category,
      event.date,
      event.visibility,
      event.creatorId
    ]
  );

  return mapEvent(result.rows[0]);
}

async function listEvents(db, options) {
  const sortColumn = EVENT_SORT_COLUMNS[options.sortBy];
  const sortOrder = options.sortOrder;
  const visibilityFilter = options.canViewPrivate ? "" : "WHERE visibility = 'Public'";

  const result = await db.query(
    `
      SELECT ${EVENT_COLUMNS}
      FROM events
      ${visibilityFilter}
      ORDER BY ${sortColumn} ${sortOrder}, id ASC
    `
  );

  return result.rows.map(mapEvent);
}

async function findVisibleEventById(db, id, canViewPrivate) {
  const visibilityFilter = canViewPrivate ? "" : "AND visibility = 'Public'";
  const result = await db.query(
    `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE id = $1
      ${visibilityFilter}
    `,
    [id]
  );

  return mapEvent(result.rows[0]);
}

async function findById(db, id) {
  const result = await db.query(
    `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE id = $1
    `,
    [id]
  );

  return mapEvent(result.rows[0]);
}

async function updateEvent(db, id, updates) {
  const assignments = [];
  const values = [];

  for (const [field, column] of [
    ["name", "name"],
    ["description", "description"],
    ["category", "category"],
    ["date", "date"],
    ["visibility", "visibility"]
  ]) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      values.push(updates[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  values.push(id);

  const result = await db.query(
    `
      UPDATE events
      SET ${assignments.join(", ")}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING ${EVENT_COLUMNS}
    `,
    values
  );

  return mapEvent(result.rows[0]);
}

async function deleteEvent(db, id) {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}

module.exports = {
  createEvent,
  listEvents,
  findVisibleEventById,
  findById,
  updateEvent,
  deleteEvent,
  mapEvent
};
