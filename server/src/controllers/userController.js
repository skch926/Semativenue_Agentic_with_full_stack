const bcrypt = require("bcryptjs");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const publicUser = require("../utils/publicUser");

const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: publicUser(req.user) } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  if (Object.hasOwn(req.body, "name")) updates.name = req.body.name;
  if (Object.hasOwn(req.body, "email")) updates.email = req.body.email;

  if (updates.email && (await User.exists({ email: updates.email, _id: { $ne: req.user._id } }))) {
    throw new ApiError(409, "email_in_use", "An account with this email already exists.");
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });
  res.json({ success: true, data: { user: publicUser(user) } });
});

const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password +tokenVersion");
  const matches = await bcrypt.compare(req.body.currentPassword, user.password);
  if (!matches) {
    throw new ApiError(401, "invalid_current_password", "The current password is incorrect.");
  }

  user.password = await bcrypt.hash(req.body.newPassword, 12);
  user.tokenVersion += 1;
  await user.save();
  res.json({
    success: true,
    data: { message: "Password updated. Sign in again with your new password." },
  });
});

module.exports = { changePassword, getProfile, updateProfile };
