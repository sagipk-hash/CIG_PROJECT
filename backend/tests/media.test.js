const request = require("supertest");
const sharp = require("sharp");
const {
  buildTestApp,
  bootstrapAdmin,
  registerUser,
  createEvent,
  createUploadedMedia
} = require("./helpers/testApp");

function createS3ServiceMock(overrides = {}) {
  return {
    createPresignedUploadUrl: jest.fn(async ({ objectKey, contentType }) => ({
      uploadUrl: `https://event-media-test.s3.amazonaws.com/${objectKey}?signature=test`,
      objectKey,
      s3Url: `https://event-media-test.s3.amazonaws.com/${objectKey}`,
      expiresIn: 300,
      headers: {
        "Content-Type": contentType
      }
    })),
    verifyObjectExists: jest.fn(async () => ({
      contentLength: 2048,
      contentType: "image/jpeg"
    })),
    getObjectBuffer: jest.fn(async () =>
      sharp({
        create: {
          width: 32,
          height: 32,
          channels: 3,
          background: "#2f9c7c"
        }
      })
        .jpeg()
        .toBuffer()
    ),
    ...overrides
  };
}

describe("Media upload, social interaction, and watermark APIs", () => {
  let app;
  let close;
  let s3Service;
  let notificationService;
  let admin;
  let photographer;
  let member;
  let viewer;
  let publicEvent;
  let privateEvent;

  beforeEach(async () => {
    s3Service = createS3ServiceMock();
    notificationService = {
      emitInteraction: jest.fn()
    };

    const testContext = await buildTestApp({ s3Service, notificationService });
    app = testContext.app;
    close = testContext.close;

    admin = await bootstrapAdmin(app);
    photographer = await registerUser(app, admin.token, {
      name: "Mira Photographer",
      email: "mira.phase2@example.com",
      role: "Photographer"
    });
    member = await registerUser(app, admin.token, {
      name: "Dev Club",
      email: "dev.phase2@example.com",
      role: "Club Member"
    });
    viewer = await registerUser(app, admin.token, {
      name: "Vera Viewer",
      email: "vera.phase2@example.com",
      role: "Viewer"
    });

    publicEvent = await createEvent(app, admin.token, {
      name: "Open Gallery Night",
      visibility: "Public"
    });
    privateEvent = await createEvent(app, admin.token, {
      name: "Club Archive Review",
      visibility: "Private"
    });
  });

  afterEach(async () => {
    await close();
  });

  test("creates secure presigned S3 upload URLs for Admin and Photographer roles only", async () => {
    const payload = {
      eventId: publicEvent.id,
      fileName: "gallery-photo.jpg",
      contentType: "image/jpeg",
      fileSize: 1024
    };

    await request(app).post("/api/media/presign").send(payload).expect(401);

    await request(app)
      .post("/api/media/presign")
      .set("Authorization", `Bearer ${viewer.token}`)
      .send(payload)
      .expect(403);

    const response = await request(app)
      .post("/api/media/presign")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send(payload)
      .expect(200);

    expect(response.body).toMatchObject({
      uploadUrl: expect.stringContaining("https://event-media-test.s3.amazonaws.com/"),
      objectKey: expect.stringMatching(new RegExp(`^events/${publicEvent.id}/media/`)),
      s3Url: expect.stringContaining(`events/${publicEvent.id}/media/`),
      expiresIn: 300,
      headers: {
        "Content-Type": "image/jpeg"
      },
      mediaType: "Image"
    });
    expect(s3Service.createPresignedUploadUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: "image/jpeg",
        mediaType: "Image"
      })
    );
  });

  test("rejects invalid presign payloads and surfaces S3 failures as gateway errors", async () => {
    await request(app)
      .post("/api/media/presign")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({
        eventId: publicEvent.id,
        fileName: "unsafe.exe",
        contentType: "application/x-msdownload",
        fileSize: 2048
      })
      .expect(400);

    s3Service.createPresignedUploadUrl.mockRejectedValueOnce(new Error("S3 unavailable"));

    const response = await request(app)
      .post("/api/media/presign")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({
        eventId: publicEvent.id,
        fileName: "gallery-photo.jpg",
        contentType: "image/jpeg",
        fileSize: 1024
      })
      .expect(502);

    expect(response.body.error.message).toBe("Unable to create S3 upload URL");
  });

  test("completes direct-to-S3 uploads by verifying the uploaded object and creating media records", async () => {
    const response = await request(app)
      .post("/api/media")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({
        eventId: publicEvent.id,
        objectKey: `events/${publicEvent.id}/media/gallery-photo.jpg`,
        s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/gallery-photo.jpg`,
        mediaType: "Image",
        originalFilename: "gallery-photo.jpg",
        contentType: "image/jpeg"
      })
      .expect(201);

    expect(response.body.media).toMatchObject({
      eventId: publicEvent.id,
      uploadedBy: photographer.user.id,
      s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/gallery-photo.jpg`,
      mediaType: "Image",
      originalFilename: "gallery-photo.jpg",
      contentType: "image/jpeg",
      likeCount: 0,
      commentCount: 0,
      favoriteCount: 0,
      likedByCurrentUser: false,
      favoritedByCurrentUser: false
    });
    expect(s3Service.verifyObjectExists).toHaveBeenCalledWith(
      expect.objectContaining({
        objectKey: `events/${publicEvent.id}/media/gallery-photo.jpg`
      })
    );

    await request(app)
      .post("/api/media")
      .set("Authorization", `Bearer ${viewer.token}`)
      .send({
        eventId: publicEvent.id,
        objectKey: `events/${publicEvent.id}/media/viewer-photo.jpg`,
        s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/viewer-photo.jpg`,
        mediaType: "Image",
        originalFilename: "viewer-photo.jpg",
        contentType: "image/jpeg"
      })
      .expect(403);
  });

  test("returns gateway errors when uploaded S3 objects cannot be verified", async () => {
    s3Service.verifyObjectExists.mockRejectedValueOnce(new Error("headObject failed"));

    const response = await request(app)
      .post("/api/media")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({
        eventId: publicEvent.id,
        objectKey: `events/${publicEvent.id}/media/missing-photo.jpg`,
        s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/missing-photo.jpg`,
        mediaType: "Image",
        originalFilename: "missing-photo.jpg",
        contentType: "image/jpeg"
      })
      .expect(502);

    expect(response.body.error.message).toBe("Unable to verify uploaded media in S3");
  });

  test("rejects completed uploads when S3 metadata content type does not match", async () => {
    s3Service.verifyObjectExists.mockResolvedValueOnce({
      contentLength: 2048,
      contentType: "image/png"
    });

    const response = await request(app)
      .post("/api/media")
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({
        eventId: publicEvent.id,
        objectKey: `events/${publicEvent.id}/media/mismatch-photo.jpg`,
        s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/mismatch-photo.jpg`,
        mediaType: "Image",
        originalFilename: "mismatch-photo.jpg",
        contentType: "image/jpeg"
      })
      .expect(400);

    expect(response.body.error.message).toBe(
      "Uploaded media content type does not match the registered media"
    );
  });

  test("lists media through event visibility rules", async () => {
    const publicMedia = await createUploadedMedia(app, photographer.token, publicEvent.id);
    const privateMedia = await createUploadedMedia(app, admin.token, privateEvent.id, {
      objectKey: `events/${privateEvent.id}/media/private-image.jpg`,
      s3Url: `https://event-media-test.s3.amazonaws.com/events/${privateEvent.id}/media/private-image.jpg`
    });

    const publicResponse = await request(app)
      .get(`/api/events/${publicEvent.id}/media`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(200);
    expect(publicResponse.body.media.map((item) => item.id)).toEqual([publicMedia.id]);

    await request(app)
      .get(`/api/events/${privateEvent.id}/media`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(404);

    const privateResponse = await request(app)
      .get(`/api/events/${privateEvent.id}/media`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);
    expect(privateResponse.body.media.map((item) => item.id)).toEqual([privateMedia.id]);
  });

  test("supports like, unlike, favorite, unfavorite, and comment flows with owner notifications", async () => {
    const media = await createUploadedMedia(app, photographer.token, publicEvent.id);

    const likeResponse = await request(app)
      .post(`/api/media/${media.id}/likes`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    expect(likeResponse.body).toMatchObject({
      liked: true,
      likeCount: 1
    });
    expect(notificationService.emitInteraction).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: photographer.user.id,
        actorId: member.user.id,
        mediaId: media.id,
        interactionType: "like"
      })
    );

    await request(app)
      .post(`/api/media/${media.id}/likes`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    const favoriteResponse = await request(app)
      .post(`/api/media/${media.id}/favorites`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);
    expect(favoriteResponse.body).toMatchObject({
      favorited: true,
      favoriteCount: 1
    });

    const commentResponse = await request(app)
      .post(`/api/media/${media.id}/comments`)
      .set("Authorization", `Bearer ${member.token}`)
      .send({ body: "Beautiful album frame." })
      .expect(201);
    expect(commentResponse.body.comment).toMatchObject({
      body: "Beautiful album frame.",
      userId: member.user.id,
      mediaId: media.id
    });

    const commentsResponse = await request(app)
      .get(`/api/media/${media.id}/comments`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(200);
    expect(commentsResponse.body.comments).toHaveLength(1);

    await request(app)
      .post(`/api/media/${media.id}/comments`)
      .set("Authorization", `Bearer ${member.token}`)
      .send({ body: "" })
      .expect(400);

    await request(app)
      .delete(`/api/media/${media.id}/likes`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    await request(app)
      .delete(`/api/media/${media.id}/favorites`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    await request(app)
      .delete(`/api/media/${media.id}/comments/${commentResponse.body.comment.id}`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(204);
  });

  test("streams watermarked image downloads with event name and requesting role context", async () => {
    const media = await createUploadedMedia(app, photographer.token, publicEvent.id);

    const response = await request(app)
      .get(`/api/media/${media.id}/download`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    expect(response.headers["content-type"]).toMatch(/image\/png/);
    expect(response.headers["content-disposition"]).toContain("attachment");
    expect(response.body.length).toBeGreaterThan(100);
    expect(s3Service.getObjectBuffer).toHaveBeenCalledWith(
      expect.objectContaining({
        objectKey: media.s3Key
      })
    );
  });

  test("returns gateway errors when S3 image retrieval fails during watermark download", async () => {
    const media = await createUploadedMedia(app, photographer.token, publicEvent.id);
    s3Service.getObjectBuffer.mockRejectedValueOnce(new Error("getObject failed"));

    const response = await request(app)
      .get(`/api/media/${media.id}/download`)
      .set("Authorization", `Bearer ${member.token}`)
      .expect(502);

    expect(response.body.error.message).toBe("Unable to fetch media from S3");
  });

  test("blocks unauthorized social and download access to private media", async () => {
    const privateMedia = await createUploadedMedia(app, admin.token, privateEvent.id, {
      objectKey: `events/${privateEvent.id}/media/private-image-access.jpg`,
      s3Url: `https://event-media-test.s3.amazonaws.com/events/${privateEvent.id}/media/private-image-access.jpg`
    });

    await request(app)
      .post(`/api/media/${privateMedia.id}/likes`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(404);

    await request(app)
      .get(`/api/media/${privateMedia.id}/download`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(404);
  });
});
