const request = require("supertest");
const {
  buildTestApp,
  bootstrapAdmin,
  registerUser,
  createEvent,
  createUploadedMedia
} = require("./helpers/testApp");

function buildEmbedding(seed) {
  return Array.from({ length: 128 }, (_, index) => {
    if (index === seed) {
      return 1;
    }

    return 0;
  });
}

function createAiInferenceClientMock() {
  return {
    tagImage: jest.fn(async () => ({
      modelName: "stub-vit",
      tags: [
        { tagName: "concert", confidence: 0.982 },
        { tagName: "stage lighting", confidence: 0.873 }
      ]
    })),
    extractFace: jest.fn(async () => ({
      modelName: "stub-face-128d",
      faceCount: 1,
      embedding: buildEmbedding(0)
    }))
  };
}

function createS3ServiceMock() {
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
    getObjectBuffer: jest.fn()
  };
}

describe("AI orchestration API", () => {
  let app;
  let close;
  let aiInferenceClient;
  let s3Service;
  let admin;
  let photographer;
  let member;
  let viewer;
  let publicEvent;
  let privateEvent;
  let publicMedia;
  let privateMedia;

  beforeEach(async () => {
    aiInferenceClient = createAiInferenceClientMock();
    s3Service = createS3ServiceMock();
    const testContext = await buildTestApp({ aiInferenceClient, s3Service });
    app = testContext.app;
    close = testContext.close;

    admin = await bootstrapAdmin(app);
    photographer = await registerUser(app, admin.token, {
      name: "Mira Photographer",
      email: "mira.phase3@example.com",
      role: "Photographer"
    });
    member = await registerUser(app, admin.token, {
      name: "Dev Club",
      email: "dev.phase3@example.com",
      role: "Club Member"
    });
    viewer = await registerUser(app, admin.token, {
      name: "Vera Viewer",
      email: "vera.phase3@example.com",
      role: "Viewer"
    });

    publicEvent = await createEvent(app, admin.token, {
      name: "Open Gallery Night",
      visibility: "Public",
      category: "Gallery"
    });
    privateEvent = await createEvent(app, admin.token, {
      name: "Club Archive Review",
      visibility: "Private",
      category: "Archive"
    });
    publicMedia = await createUploadedMedia(app, photographer.token, publicEvent.id, {
      objectKey: `events/${publicEvent.id}/media/ai-public-photo.jpg`,
      s3Url: `https://event-media-test.s3.amazonaws.com/events/${publicEvent.id}/media/ai-public-photo.jpg`,
      originalFilename: "ai-public-photo.jpg"
    });
    privateMedia = await createUploadedMedia(app, admin.token, privateEvent.id, {
      objectKey: `events/${privateEvent.id}/media/ai-private-photo.jpg`,
      s3Url: `https://event-media-test.s3.amazonaws.com/events/${privateEvent.id}/media/ai-private-photo.jpg`,
      originalFilename: "ai-private-photo.jpg"
    });
  });

  afterEach(async () => {
    await close();
  });

  test("saves a user reference selfie URL and 128-dimensional face embedding from Python inference", async () => {
    const response = await request(app)
      .post("/api/ai/users/me/reference-face")
      .set("Authorization", `Bearer ${member.token}`)
      .send({
        referenceSelfieUrl: "https://event-media-test.s3.amazonaws.com/selfies/dev-club.jpg"
      })
      .expect(200);

    expect(response.body.user).toMatchObject({
      id: member.user.id,
      referenceSelfieUrl: "https://event-media-test.s3.amazonaws.com/selfies/dev-club.jpg",
      hasFaceEmbedding: true
    });
    expect(aiInferenceClient.extractFace).toHaveBeenCalledWith({
      imageUrl: "https://event-media-test.s3.amazonaws.com/selfies/dev-club.jpg"
    });
  });

  test("creates presigned S3 upload URLs for profile reference selfies", async () => {
    const response = await request(app)
      .post("/api/ai/users/me/reference-face/presign")
      .set("Authorization", `Bearer ${member.token}`)
      .send({
        fileName: "member-selfie.jpg",
        contentType: "image/jpeg",
        fileSize: 4096
      })
      .expect(200);

    expect(response.body).toMatchObject({
      uploadUrl: expect.stringContaining("https://event-media-test.s3.amazonaws.com/"),
      objectKey: expect.stringMatching(new RegExp(`^users/${member.user.id}/reference-selfies/`)),
      mediaType: "Image",
      headers: {
        "Content-Type": "image/jpeg"
      }
    });

    await request(app)
      .post("/api/ai/users/me/reference-face/presign")
      .set("Authorization", `Bearer ${member.token}`)
      .send({
        fileName: "member-selfie.mp4",
        contentType: "video/mp4",
        fileSize: 4096
      })
      .expect(400);
  });

  test("generates and persists media tags for a visible image media item", async () => {
    const response = await request(app)
      .post(`/api/ai/media/${publicMedia.id}/tags`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      mediaId: publicMedia.id,
      modelName: "stub-vit"
    });
    expect(response.body.tags).toEqual([
      { tagName: "concert", confidence: 0.982 },
      { tagName: "stage lighting", confidence: 0.873 }
    ]);
    expect(aiInferenceClient.tagImage).toHaveBeenCalledWith({
      imageUrl: publicMedia.s3Url
    });

    await request(app)
      .post(`/api/ai/media/${publicMedia.id}/tags`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(403);
  });

  test("returns gateway errors without persisting tags when Python tagging fails", async () => {
    aiInferenceClient.tagImage.mockRejectedValueOnce(new Error("AI service offline"));

    const response = await request(app)
      .post(`/api/ai/media/${publicMedia.id}/tags`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .expect(502);

    expect(response.body.error.message).toBe("AI image tagging service failed");
  });

  test("matches faces using cosine similarity and exposes the personalized photos-of-me gallery", async () => {
    aiInferenceClient.extractFace
      .mockResolvedValueOnce({
        modelName: "stub-face-128d",
        faceCount: 1,
        embedding: buildEmbedding(7)
      })
      .mockResolvedValueOnce({
        modelName: "stub-face-128d",
        faceCount: 1,
        embedding: buildEmbedding(7)
      });

    await request(app)
      .post("/api/ai/users/me/reference-face")
      .set("Authorization", `Bearer ${member.token}`)
      .send({
        referenceSelfieUrl: "https://event-media-test.s3.amazonaws.com/selfies/member.jpg"
      })
      .expect(200);

    const matchResponse = await request(app)
      .post(`/api/ai/media/${publicMedia.id}/face-matches`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .send({ threshold: 0.86 })
      .expect(200);

    expect(matchResponse.body.matches).toEqual([
      expect.objectContaining({
        userId: member.user.id,
        isAiDetected: true,
        similarity: 1
      })
    ]);

    const photosOfMeResponse = await request(app)
      .get("/api/media/photos-of-me")
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    expect(photosOfMeResponse.body.media.map((media) => media.id)).toEqual([publicMedia.id]);
  });

  test("searches media by AI tag and respects public/private event visibility", async () => {
    aiInferenceClient.tagImage
      .mockResolvedValueOnce({
        modelName: "stub-vit",
        tags: [{ tagName: "concert", confidence: 0.91 }]
      })
      .mockResolvedValueOnce({
        modelName: "stub-vit",
        tags: [{ tagName: "archive", confidence: 0.92 }]
      });

    await request(app)
      .post(`/api/ai/media/${publicMedia.id}/tags`)
      .set("Authorization", `Bearer ${photographer.token}`)
      .expect(200);

    await request(app)
      .post(`/api/ai/media/${privateMedia.id}/tags`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);

    const publicSearchResponse = await request(app)
      .get("/api/search/media?q=concert")
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(200);

    expect(publicSearchResponse.body.media.map((media) => media.id)).toEqual([publicMedia.id]);

    const hiddenPrivateResponse = await request(app)
      .get("/api/search/media?q=archive")
      .set("Authorization", `Bearer ${viewer.token}`)
      .expect(200);

    expect(hiddenPrivateResponse.body.media).toEqual([]);

    const memberPrivateResponse = await request(app)
      .get("/api/search/media?tag=archive")
      .set("Authorization", `Bearer ${member.token}`)
      .expect(200);

    expect(memberPrivateResponse.body.media.map((media) => media.id)).toEqual([privateMedia.id]);
  });
});
