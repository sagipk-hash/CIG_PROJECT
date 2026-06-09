const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const mediaRoutes = require("./routes/mediaRoutes");
const aiRoutes = require("./routes/aiRoutes");
const searchRoutes = require("./routes/searchRoutes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const { createS3Service } = require("./utils/s3Service");
const { createAiInferenceClient } = require("./services/aiInferenceClient");
const { createNoopNotificationService } = require("./services/notificationService");


function createApp(options = {}) {
  const jwtSecret = options.jwtSecret || process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is required");
  }

  const app = express();
  app.locals.db = options.db || require("./db/pool");
  app.locals.jwtSecret = jwtSecret;
  app.locals.s3Service = options.s3Service || createS3Service();
  app.locals.aiInferenceClient = options.aiInferenceClient || createAiInferenceClient();
  app.locals.notificationService =
    options.notificationService || createNoopNotificationService();
  
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
      crossOriginEmbedderPolicy: false
    })
  );
  app.use(
    cors({
      origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
      credentials: true
    })
  );
  // Let the Python AI view the saved photos!
// A more robust image viewer
app.use('/local-uploads', (req, res, next) => {
  req.url = decodeURIComponent(req.url);
  next();
});

app.use('/local-uploads', express.static(require('path').join(process.cwd(), 'uploads')));  // Local Upload Catcher

app.put('/local-uploads/*', require('express').raw({ type: '*/*', limit: '20mb' }), (req, res) => {
  const fs = require('fs');
  const path = require('path');
  
  // 1. Grab the full file path from the URL (including slashes)
  const fileKey = decodeURIComponent(req.params[0]);
  
  // 2. Figure out exactly where to save it
  const fullPath = path.join(process.cwd(), 'uploads', fileKey);
  const directoryPath = path.dirname(fullPath);
  
  // 3. Create any missing sub-folders automatically
  if (!fs.existsSync(directoryPath)) {
    fs.mkdirSync(directoryPath, { recursive: true });
  }
  
  // 4. Save the photo!
  try {
    fs.writeFileSync(fullPath, req.body);
    res.sendStatus(200);
  } catch (err) {
    console.error("Local upload failed:", err);
    res.sendStatus(500);
  }
});
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/events", eventRoutes);
  app.use("/api/media", mediaRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/search", searchRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp
};
