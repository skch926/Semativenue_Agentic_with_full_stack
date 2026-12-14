const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function getConfig() {
  return {
    nodeEnv: process.env.NODE_ENV || "development",
    port: Number.parseInt(process.env.PORT || "5000", 10),
    mongoUri: process.env.MONGODB_URI || "",
    jwtSecret: process.env.JWT_SECRET || "",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    aiServiceUrl: process.env.AI_SERVICE_URL || "http://127.0.0.1:8000",
    aiServiceTimeoutMs: Number.parseInt(
      process.env.AI_SERVICE_TIMEOUT_MS || "180000",
      10
    ),
    clientOrigins: (process.env.CLIENT_URL || "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    maxUploadSizeBytes: Number.parseInt(
      process.env.MAX_UPLOAD_SIZE_BYTES || String(20 * 1024 * 1024),
      10
    ),
  };
}

function assertRuntimeConfig(config = getConfig()) {
  const missing = [];
  if (!/^mongodb(?:\+srv)?:\/\//.test(config.mongoUri)) missing.push("MONGODB_URI (valid MongoDB URI)");
  if (
    !config.jwtSecret ||
    config.jwtSecret.length < 32 ||
    config.jwtSecret.toLowerCase().includes("replace-with")
  ) {
    missing.push("JWT_SECRET (at least 32 characters)");
  }
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    missing.push("PORT (1-65535)");
  }
  if (!Number.isInteger(config.aiServiceTimeoutMs) || config.aiServiceTimeoutMs < 1000) {
    missing.push("AI_SERVICE_TIMEOUT_MS (at least 1000)");
  }
  if (!Number.isInteger(config.maxUploadSizeBytes) || config.maxUploadSizeBytes < 1) {
    missing.push("MAX_UPLOAD_SIZE_BYTES (positive integer)");
  }
  if (missing.length) {
    throw new Error(`Invalid server configuration: ${missing.join(", ")}`);
  }
  return config;
}

module.exports = { assertRuntimeConfig, getConfig };
