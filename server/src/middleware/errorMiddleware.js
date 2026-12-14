const multer = require("multer");
const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");

function notFound(_req, _res, next) {
  next(new ApiError(404, "route_not_found", "The requested API route was not found."));
}

function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);

  let normalized = error;
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    normalized = new ApiError(
      tooLarge ? 413 : 400,
      tooLarge ? "file_too_large" : "upload_error",
      tooLarge ? "The uploaded file exceeds the configured size limit." : "The file upload could not be processed."
    );
  } else if (error instanceof mongoose.Error.CastError) {
    normalized = new ApiError(400, "invalid_id", "A supplied resource ID is invalid.");
  } else if (error?.type === "entity.too.large") {
    normalized = new ApiError(413, "request_too_large", "The request body exceeds the configured size limit.");
  } else if (error?.type === "entity.parse.failed") {
    normalized = new ApiError(400, "invalid_json", "The request body contains invalid JSON.");
  } else if (error?.code === 11000) {
    normalized = new ApiError(409, "duplicate_resource", "A record with those details already exists.");
  } else if (!(error instanceof ApiError) && error instanceof mongoose.Error.ValidationError) {
    normalized = new ApiError(422, "database_validation_error", "The submitted data is not valid.");
  }

  const statusCode = normalized.statusCode || 500;
  if (statusCode >= 500) {
    console.error("Request failed:", error.stack || error.message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: normalized.code || "internal_error",
      message:
        normalized instanceof ApiError
          ? normalized.message
          : "The server could not complete the request. Check the server logs.",
      ...(normalized.details ? { details: normalized.details } : {}),
    },
  });
}

module.exports = { errorHandler, notFound };
