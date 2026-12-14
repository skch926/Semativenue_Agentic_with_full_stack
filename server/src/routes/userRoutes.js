const express = require("express");
const userController = require("../controllers/userController");
const { requireAuth } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const {
  changePasswordRules,
  profileRules,
  requireProfileUpdate,
} = require("../validators/authValidator");

const router = express.Router();
router.use(requireAuth);
router.get("/profile", userController.getProfile);
router.put(
  "/profile",
  profileRules,
  validateRequest,
  requireProfileUpdate,
  userController.updateProfile
);
router.put("/change-password", changePasswordRules, validateRequest, userController.changePassword);

module.exports = router;
