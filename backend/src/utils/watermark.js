const sharp = require("sharp");

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampWatermarkFontSize(width) {
  if (width < 420) {
    return 16;
  }

  if (width < 900) {
    return 24;
  }

  return 34;
}

async function createWatermarkedImage(inputBuffer, context) {
  const baseImage = sharp(inputBuffer, { failOn: "none" }).rotate();
  const metadata = await baseImage.metadata();
  const width = metadata.width || 1200;
  const height = metadata.height || 800;
  const fontSize = clampWatermarkFontSize(width);
  const padding = Math.max(12, Math.round(width * 0.025));
  const watermarkText = `${context.eventName} | ${context.userRole}`;
  const watermarkHeight = Math.max(48, fontSize + padding * 2);

  const overlay = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect
        x="0"
        y="${height - watermarkHeight}"
        width="${width}"
        height="${watermarkHeight}"
        fill="rgba(24,33,47,0.58)"
      />
      <text
        x="${padding}"
        y="${height - Math.round(watermarkHeight / 2) + Math.round(fontSize / 3)}"
        font-family="Arial, Helvetica, sans-serif"
        font-size="${fontSize}"
        font-weight="700"
        fill="#ffffff"
      >${escapeXml(watermarkText)}</text>
    </svg>
  `);

  const buffer = await baseImage
    .composite([{ input: overlay, top: 0, left: 0 }])
    .png()
    .toBuffer();

  return {
    buffer,
    contentType: "image/png"
  };
}

module.exports = {
  createWatermarkedImage
};
