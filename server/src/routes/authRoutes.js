const express = require("express");
const { rateLimit } = require("express-rate-limit");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const { loginRules, registerRules } = require("../validators/authValidator");

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "rate_limit_exceeded", message: "Too many sign-in attempts. Try again later." },
  },
});

router.post("/register", authLimiter, registerRules, validateRequest, authController.register);
router.post("/login", authLimiter, loginRules, validateRequest, authController.login);
router.get("/me", requireAuth, authController.me);

module.exports = router;
