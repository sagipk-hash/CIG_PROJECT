const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { newDb, DataType } = require("pg-mem");
const request = require("supertest");
const { createApp } = require("../../src/app");

const schemaPath = path.join(__dirname, "../../db/schema.sql");
const schemaSql = fs.readFileSync(schemaPath, "utf8");

function loadSchemaIntoMemory(database) {
  database.public.registerFunction({
    name: "gen_random_uuid",
    returns: DataType.uuid,
    implementation: randomUUID,
    impure: true
  });
  database.public.registerFunction({
    name: "trim",
    args: [DataType.text],
    returns: DataType.text,
    implementation: (value) => String(value).trim()
  });
  database.public.registerFunction({
    name: "char_length",
    args: [DataType.text],
    returns: DataType.integer,
    implementation: (value) => String(value).length
  });

  database.public.none(schemaSql.replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ""));
}

async function buildTestApp(options = {}) {
  const database = newDb({ autoCreateForeignKeyIndices: true });
  loadSchemaIntoMemory(database);

  const { Pool } = database.adapters.createPg();
  const pool = new Pool();
  const app = createApp({
    db: pool,
    jwtSecret: "test-jwt-secret",
    s3Service: options.s3Service,
    notificationService: options.notificationService,
    aiInferenceClient: options.aiInferenceClient
  });

  return {
    app,
    pool,
    database,
    close: async () => pool.end()
  };
}

async function bootstrapAdmin(app) {
  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Ada Admin",
      email: "admin@example.com",
      password: "Str0ngPass!",
      role: "Admin"
    })
    .expect(201);

  return response.body;
}

async function registerUser(app, token, overrides) {
  const baseUser = {
    name: "Taylor User",
    email: `user-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`,
    password: "Str0ngPass!",
    role: "Viewer"
  };

  const response = await request(app)
    .post("/api/auth/register")
    .set("Authorization", `Bearer ${token}`)
    .send({ ...baseUser, ...overrides })
    .expect(201);

  return response.body;
}

async function createEvent(app, token, overrides) {
  const baseEvent = {
    name: "Community Showcase",
    description: "A curated event album container for club media.",
    category: "Community",
    date: "2026-07-10T15:00:00.000Z",
    visibility: "Public"
  };

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({ ...baseEvent, ...overrides })
    .expect(201);

  return response.body.event;
}

async function createUploadedMedia(app, token, eventId, overrides) {
  const baseMedia = {
    eventId,
    objectKey: `events/${eventId}/media/test-image-${Date.now()}.jpg`,
    s3Url: `https://event-media-test.s3.amazonaws.com/events/${eventId}/media/test-image.jpg`,
    mediaType: "Image",
    originalFilename: "test-image.jpg",
    contentType: "image/jpeg"
  };

  const response = await request(app)
    .post("/api/media")
    .set("Authorization", `Bearer ${token}`)
    .send({ ...baseMedia, ...overrides })
    .expect(201);

  return response.body.media;
}

module.exports = {
  buildTestApp,
  bootstrapAdmin,
  registerUser,
  createEvent,
  createUploadedMedia
};
