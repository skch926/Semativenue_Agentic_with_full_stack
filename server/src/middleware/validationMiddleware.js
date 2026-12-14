const { validationResult } = require("express-validator");
const fs = require("node:fs/promises");
const ApiError = require("../utils/ApiError");

async function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  if (req.file?.path) {
    await fs.unlink(req.file.path).catch(() => {});
  }
  const details = result.array().map(({ path, msg }) => ({ field: path, message: msg }));
  return next(new ApiError(422, "validation_error", "Check the submitted fields.", details));
}

module.exports = validateRequest;
