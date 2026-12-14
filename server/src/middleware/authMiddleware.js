const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { getConfig } = require("../config/env");

const requireAuth = asyncHandler(async (req, _res, next) => {
  const [scheme, token] = (req.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new ApiError(401, "authentication_required", "Sign in to continue.");
  }

  let payload;
  try {
    payload = jwt.verify(token, getConfig().jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw new ApiError(401, "invalid_token", "Your session is invalid or expired. Sign in again.");
  }

  if (!payload.sub) {
    throw new ApiError(401, "invalid_token", "Your session is invalid or expired. Sign in again.");
  }
  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user || user.tokenVersion !== (payload.tokenVersion || 0)) {
    throw new ApiError(401, "invalid_token", "Your session is invalid or expired. Sign in again.");
  }

  req.user = user;
  next();
});

module.exports = { requireAuth };
