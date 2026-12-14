const { body, param, query } = require("express-validator");
const fs = require("node:fs/promises");
const ApiError = require("../utils/ApiError");

const arxivPattern = /^(?:\d{4}\.\d{4,5}|[A-Za-z][A-Za-z.-]*\/\d{7})(?:v\d+)?$/;

const analyzePaperRules = [
  body("arxivId").optional({ checkFalsy: true }).trim().matches(arxivPattern).withMessage("Enter a valid arXiv ID."),
];

function requirePaperInput(req, _res, next) {
  const arxivId = req.body?.arxivId;
  const hasArxivId = typeof arxivId === "string" && Boolean(arxivId.trim());
  if (hasArxivId === Boolean(req.file)) {
    const error = new ApiError(
      422,
      "invalid_input",
      "Provide exactly one of arxivId or a PDF file."
    );
    if (req.file?.path) {
      return fs.unlink(req.file.path).catch(() => {}).finally(() => next(error));
    }
    return next(error);
  }
  next();
}

const historyRules = [
  query("page").optional().isInt({ min: 1, max: 100000 }).withMessage("Page must be a positive integer."),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be between 1 and 50."),
  query("order").optional().isIn(["asc", "desc"]).withMessage("Order must be asc or desc."),
];

const mongoIdParam = (field = "id") =>
  param(field).isMongoId().withMessage("The resource ID is invalid.");

const searchRules = [
  query("q").optional().trim().isLength({ max: 200 }).withMessage("Search text is too long."),
  query("status").optional().isIn(["processing", "completed", "failed"]).withMessage("Status filter is invalid."),
];

module.exports = { analyzePaperRules, historyRules, mongoIdParam, requirePaperInput, searchRules };
