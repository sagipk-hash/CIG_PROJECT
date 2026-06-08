const sharp = require("sharp");
const { createWatermarkedImage } = require("../src/utils/watermark");

describe("watermark utility", () => {
  test("burns event and role text into an image buffer", async () => {
    const sourceBuffer = await sharp({
      create: {
        width: 96,
        height: 64,
        channels: 3,
        background: "#f7f3ee"
      }
    })
      .png()
      .toBuffer();

    const result = await createWatermarkedImage(sourceBuffer, {
      eventName: "Open Gallery Night",
      userRole: "Club Member"
    });

    const metadata = await sharp(result.buffer).metadata();

    expect(result.contentType).toBe("image/png");
    expect(Buffer.isBuffer(result.buffer)).toBe(true);
    expect(result.buffer.length).toBeGreaterThan(sourceBuffer.length);
    expect(metadata.width).toBe(96);
    expect(metadata.height).toBe(64);
  });
});
