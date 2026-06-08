const request = require("supertest");
const { buildTestApp, bootstrapAdmin, registerUser } = require("./helpers/testApp");

describe("Auth API", () => {
  let app;
  let close;

  beforeEach(async () => {
    const testContext = await buildTestApp();
    app = testContext.app;
    close = testContext.close;
  });

  afterEach(async () => {
    await close();
  });

  test("bootstraps the first account as Admin and never returns password hashes", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Ada Admin",
        email: "admin@example.com",
        password: "Str0ngPass!",
        role: "Admin"
      })
      .expect(201);

    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: "Ada Admin",
      email: "admin@example.com",
      role: "Admin"
    });
    expect(response.body.user.id).toEqual(expect.any(String));
    expect(response.body.user.password_hash).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  test("rejects unauthenticated elevated role registration after bootstrap", async () => {
    await bootstrapAdmin(app);

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Unauthorized Photographer",
        email: "unauthorized-photographer@example.com",
        password: "Str0ngPass!",
        role: "Photographer"
      })
      .expect(403);

    expect(response.body.error.message).toBe("Only admins can register elevated roles");
  });

  test("allows an Admin to register a Photographer and the new user can login", async () => {
    const admin = await bootstrapAdmin(app);

    const photographer = await registerUser(app, admin.token, {
      name: "Priya Photographer",
      email: "priya@example.com",
      role: "Photographer"
    });

    expect(photographer.user.role).toBe("Photographer");

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ email: "priya@example.com", password: "Str0ngPass!" })
      .expect(200);

    expect(loginResponse.body.token).toEqual(expect.any(String));
    expect(loginResponse.body.user).toMatchObject({
      email: "priya@example.com",
      role: "Photographer"
    });
  });

  test("rejects invalid roles, duplicate emails, malformed tokens, and wrong passwords", async () => {
    const admin = await bootstrapAdmin(app);

    await request(app)
      .post("/api/auth/register")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Invalid Role",
        email: "invalid-role@example.com",
        password: "Str0ngPass!",
        role: "Owner"
      })
      .expect(400);

    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Duplicate Email",
        email: "admin@example.com",
        password: "Str0ngPass!",
        role: "Viewer"
      })
      .expect(409);

    await request(app)
      .get("/api/events")
      .set("Authorization", "Bearer not-a-valid-token")
      .expect(401);

    await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@example.com", password: "wrong-password" })
      .expect(401);
  });
});
