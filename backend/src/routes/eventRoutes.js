const express = require("express");
const eventController = require("../controllers/eventController");
const mediaController = require("../controllers/mediaController");
const { authenticate, optionalAuthenticate } = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { EVENT_CREATOR_ROLES } = require("../constants");

const router = express.Router();

router.get("/", optionalAuthenticate, eventController.listEvents);
router.get("/:eventId/media", optionalAuthenticate, mediaController.listEventMedia);
router.get("/:id", optionalAuthenticate, eventController.getEvent);
router.post(
  "/",
  authenticate,
  authorizeRoles(...EVENT_CREATOR_ROLES),
  eventController.createEvent
);
router.patch("/:id", authenticate, eventController.updateEvent);
router.delete("/:id", authenticate, eventController.deleteEvent);

module.exports = router;
