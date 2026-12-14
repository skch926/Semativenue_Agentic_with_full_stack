const express = require("express");
const paperController = require("../controllers/paperController");
const { requireAuth } = require("../middleware/authMiddleware");
const { uploadPdf } = require("../middleware/uploadMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const {
  analyzePaperRules,
  historyRules,
  mongoIdParam,
  requirePaperInput,
  searchRules,
} = require("../validators/paperValidator");

const router = express.Router();
router.use(requireAuth);

router.post(
  "/analyze",
  uploadPdf,
  analyzePaperRules,
  validateRequest,
  requirePaperInput,
  paperController.analyzePaper
);
router.get("/history", [...historyRules, ...searchRules], validateRequest, paperController.getHistory);
router.get("/:id", mongoIdParam(), validateRequest, paperController.getPaper);
router.delete("/:id", mongoIdParam(), validateRequest, paperController.deletePaper);

module.exports = router;
