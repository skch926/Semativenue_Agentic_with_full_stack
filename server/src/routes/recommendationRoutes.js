const express = require("express");
const recommendationController = require("../controllers/recommendationController");
const { requireAuth } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const { mongoIdParam } = require("../validators/paperValidator");

const router = express.Router();
router.use(requireAuth);
router.get("/", recommendationController.getRecommendations);
router.post("/:id/save", mongoIdParam(), validateRequest, recommendationController.saveRecommendation);
router.delete("/:id/save", mongoIdParam(), validateRequest, recommendationController.deleteSavedRecommendation);

module.exports = router;
