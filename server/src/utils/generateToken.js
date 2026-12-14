const jwt = require("jsonwebtoken");
const { getConfig } = require("../config/env");

function generateToken(user) {
  const config = getConfig();
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  return jwt.sign(
    { tokenVersion: user.tokenVersion || 0 },
    config.jwtSecret,
    { subject: user.id, expiresIn: config.jwtExpiresIn, algorithm: "HS256" }
  );
}

module.exports = generateToken;
