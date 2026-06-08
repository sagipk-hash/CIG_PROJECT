const express = require("express");
const authController = require("../controllers/authController");
const { optionalAuthenticate } = require("../middleware/authenticate");

const router = express.Router();

router.post("/register", optionalAuthenticate, authController.register);
router.post("/login", authController.login);

module.exports = router;
