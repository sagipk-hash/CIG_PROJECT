const request = require("supertest");
const {
  buildTestApp,
  bootstrapAdmin,
  registerUser,
  createEvent
} = require("./helpers/testApp");

describe("Event API", () => {
  let app;
  let close;
  let admin;
  let photographer;
  let member;
  let viewer;

  beforeEach(async () => {
    const testContext = await buildTestApp();
    app = testContext.app;
    close = testContext.close;

    admin = await bootstrapAdmin(app);
    photographer = await registerUser(app, admin.token, {
      name: "Mira Photographer",
      email: "mira@example.com",
      role: "Photographer"
    });
    member = await registerUser(app, admin.token, {
      name: "Dev Club",
      email: "dev.club@example.com",
      role: "Club Member"
    });
    viewer = await registerUser(app, admin.token, {
      name: "Vera Viewer",
      email: "vera@example.com",
      role: "Viewer"
    });
  });

  afterEach(async () => {
    await close();
  });

  test("restricts event creation to Admin and Photographer roles", async () => {
    const payload = {
      name: "Private Portfolio Review",
      description: "Members-only event album container.",
      category: "Portfolio",
      date: "2026-08-01T09:00:00.000Z",
      visibility: "Private"
    };

    await request(app).post("/api/events").send(payload).expect(401);

    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${viewer.token}`)
      .send(payload)
      .expect(403);

    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${member.token}`)
      .send(payload)
      .expect(403);

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send(payload)
      .expect(201);

    expect(response.body.event).toMatchObject({
      name: "Private Portfolio Review",
      description: "Members-only event album container.",
      category: "Portfolio",
      visibility: "Private",
      creatorId: photographer.user.id
    });
  });

  test("enforces Public and Private visibility for anonymous users, Viewers, Club Members, Photographers, and Admins", async () => {
    const publicEvent = await createEvent(app, admin.token, {
      name: "Open Gallery Night",
      visibility: "Public"
    });
    const privateEvent = await createEvent(app, admin.token, {
      name: "Club Archive Review",
      visibility: "Private"
    });

    const anonymousResponse = await request(app).get("/api/events").expect(200);
    expect(anonymousResponse.body.events.map((event) => event.id)).toEqual([publicEvent.id]);

    const viewerResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(200);
    expect(viewerResponse.body.events.map((event) => event.id)).toEqual([publicEvent.id]);

    const memberResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);
    expect(memberResponse.body.events.map((event) => event.id).sort()).toEqual(
      [publicEvent.id, privateEvent.id].sort()
    );

    const photographerResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${photographer.token}`)
      .expect(200);
    expect(photographerResponse.body.events.map((event) => event.id).sort()).toEqual(
      [publicEvent.id, privateEvent.id].sort()
    );

    const adminResponse = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(adminResponse.body.events.map((event) => event.id).sort()).toEqual(
      [publicEvent.id, privateEvent.id].sort()
    );

    await request(app).get(`/api/events/${privateEvent.id}`).expect(404);
    await request(app)
      .get(`/api/events/${privateEvent.id}`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);
  });

  test("sorts events by Event Name, Date, and Category using whitelisted query parameters", async () => {
    await createEvent(app, admin.token, {
      name: "Zoo Field Day",
      category: "Outdoor",
      date: "2026-09-20T09:00:00.000Z"
    });
    await createEvent(app, admin.token, {
      name: "Annual Awards",
      category: "Ceremony",
      date: "2026-06-01T09:00:00.000Z"
    });
    await createEvent(app, admin.token, {
      name: "Macro Studio",
      category: "Workshop",
      date: "2026-07-15T09:00:00.000Z"
    });

    const byName = await request(app)
      .get("/api/events?sortBy=name&sortOrder=asc")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(byName.body.events.map((event) => event.name)).toEqual([
      "Annual Awards",
      "Macro Studio",
      "Zoo Field Day"
    ]);

    const byDate = await request(app)
      .get("/api/events?sortBy=date&sortOrder=desc")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(byDate.body.events.map((event) => event.name)).toEqual([
      "Zoo Field Day",
      "Macro Studio",
      "Annual Awards"
    ]);

    const byCategory = await request(app)
      .get("/api/events?sortBy=category&sortOrder=asc")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(byCategory.body.events.map((event) => event.category)).toEqual([
      "Ceremony",
      "Outdoor",
      "Workshop"
    ]);

    await request(app)
      .get("/api/events?sortBy=creator_id")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(400);
  });

  test("allows creators to update their own events, blocks cross-owner updates, and allows Admin deletion", async () => {
    const adminEvent = await createEvent(app, admin.token, {
      name: "Admin Planning Session",
      visibility: "Private"
    });
    const photographerEvent = await createEvent(app, photographer.token, {
      name: "Original Album Name",
      visibility: "Public"
    });

    await request(app)
      .patch(`/api/events/${adminEvent.id}`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({ name: "Blocked Rename" })
      .expect(403);

    const updateResponse = await request(app)
      .patch(`/api/events/${photographerEvent.id}`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({ name: "Updated Album Name", visibility: "Private" })
      .expect(200);

    expect(updateResponse.body.event).toMatchObject({
      id: photographerEvent.id,
      name: "Updated Album Name",
      visibility: "Private"
    });

    await request(app)
      .delete(`/api/events/${photographerEvent.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(204);

    await request(app)
      .get(`/api/events/${photographerEvent.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(404);
  });

  test("rejects invalid event payloads without mutating persisted events", async () => {
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "",
        description: "Invalid because name is empty.",
        category: "General",
        date: "not-a-date",
        visibility: "Public"
      })
      .expect(400);

    const validEvent = await createEvent(app, admin.token, {
      name: "Stable Event",
      visibility: "Public"
    });

    await request(app)
      .patch(`/api/events/${validEvent.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ visibility: "Members Only" })
      .expect(400);

    const response = await request(app)
      .get(`/api/events/${validEvent.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);

    expect(response.body.event.visibility).toBe("Public");
  });

  test("rejects malformed event identifiers before database access", async () => {
    await request(app)
      .get("/api/events/not-a-uuid")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(400);

    await request(app)
      .patch("/api/events/not-a-uuid")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Invalid ID Update" })
      .expect(400);

    await request(app)
      .delete("/api/events/not-a-uuid")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(400);
  });
});
