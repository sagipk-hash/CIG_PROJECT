const express = require("express");
const aiController = require("../controllers/aiController");
const { authenticate } = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { EVENT_CREATOR_ROLES } = require("../constants");

const router = express.Router();

router.post(
  "/users/me/reference-face/presign",
  authenticate,
  aiController.createReferenceSelfiePresign
);
router.post("/users/me/reference-face", authenticate, aiController.updateMyReferenceFace);
router.post(
  "/media/:id/tags",
  authenticate,
  authorizeRoles(...EVENT_CREATOR_ROLES),
  aiController.generateMediaTags
);
router.post(
  "/media/:id/face-matches",
  authenticate,
  authorizeRoles(...EVENT_CREATOR_ROLES),
  aiController.matchMediaFaces
);

module.exports = router;
