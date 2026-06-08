const express = require("express");
const searchController = require("../controllers/searchController");
const { optionalAuthenticate } = require("../middleware/authenticate");

const router = express.Router();

router.get("/media", optionalAuthenticate, searchController.searchMedia);

module.exports = router;
