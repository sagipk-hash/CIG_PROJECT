const express = require("express");
const mediaController = require("../controllers/mediaController");
const aiController = require("../controllers/aiController");
const { authenticate, optionalAuthenticate } = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { EVENT_CREATOR_ROLES } = require("../constants");

const router = express.Router();

router.post(
  "/presign",
  authenticate,
  authorizeRoles(...EVENT_CREATOR_ROLES),
  mediaController.createPresignedUpload
);
router.post(
  "/",
  authenticate,
  authorizeRoles(...EVENT_CREATOR_ROLES),
  mediaController.completeUpload
);
router.get("/photos-of-me", authenticate, aiController.listPhotosOfMe);
router.get("/:id/download", authenticate, mediaController.downloadWatermarkedMedia);
router.post("/:id/likes", authenticate, mediaController.likeMedia);
router.delete("/:id/likes", authenticate, mediaController.unlikeMedia);
router.post("/:id/favorites", authenticate, mediaController.favoriteMedia);
router.delete("/:id/favorites", authenticate, mediaController.unfavoriteMedia);
router.get("/:id/comments", optionalAuthenticate, mediaController.listComments);
router.post("/:id/comments", authenticate, mediaController.createComment);
router.delete("/:id/comments/:commentId", authenticate, mediaController.deleteComment);

module.exports = router;
