
const express = require("express");
const rateLimit = require("express-rate-limit");
const authController = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many registration attempts. Please try later." },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many unsuccessful login attempts. Wait 15 minutes before trying again." },
});

router.post("/register", registerLimiter, authController.register);
router.post("/login", loginLimiter, authController.login);
router.get("/me", requireAuth, authController.currentUser);
router.put("/password", requireAuth, authController.changePassword);
router.put("/email", requireAuth, authController.updateEmail);

module.exports = router;
