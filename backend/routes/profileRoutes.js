
const express = require("express");
const router = express.Router();

const requireAuth = require("../middleware/requireAuth");
const uploadProfilePhoto = require("../middleware/uploadMiddleware");
const profileController = require("../controllers/profileController");

// Get logged-in user's profile
router.get("/", requireAuth, profileController.getProfile);

// Update profile details
router.put("/", requireAuth, profileController.updateProfile);

// Upload profile photo
router.post(
  "/avatar",
  requireAuth,
  uploadProfilePhoto.single("avatar"),
  profileController.uploadAvatar
);

module.exports = router;
