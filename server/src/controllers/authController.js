const bcrypt = require("bcryptjs");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");
const publicUser = require("../utils/publicUser");

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ApiError(409, "email_in_use", "An account with this email already exists.");
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, password: hashedPassword });
  res.status(201).json({
    success: true,
    data: { user: publicUser(user), token: generateToken(user) },
  });
});

const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select("+password +tokenVersion");
  const passwordMatches = user && (await bcrypt.compare(req.body.password, user.password));
  if (!passwordMatches) {
    throw new ApiError(401, "invalid_credentials", "Email or password is incorrect.");
  }

  res.json({ success: true, data: { user: publicUser(user), token: generateToken(user) } });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: publicUser(req.user) } });
});

module.exports = { login, me, register };
