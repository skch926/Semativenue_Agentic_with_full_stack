const { body } = require("express-validator");
const ApiError = require("../utils/ApiError");

const validPassword = (value) =>
  typeof value === "string" &&
  value.length >= 8 &&
  Buffer.byteLength(value, "utf8") <= 72 &&
  /[A-Za-z]/.test(value) &&
  /\d/.test(value);

const registerRules = [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Name must contain 2 to 100 characters."),
  body("email").trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
  body("password").custom(validPassword).withMessage("Password must be 8-72 characters and include a letter and a number."),
];

const loginRules = [
  body("email").trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
  body("password").isString().notEmpty().withMessage("Password is required."),
];

const profileRules = [
  body("name").optional().trim().isLength({ min: 2, max: 100 }).withMessage("Name must contain 2 to 100 characters."),
  body("email").optional().trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
];

function requireProfileUpdate(req, _res, next) {
  const bodyValue = req.body || {};
  if (!Object.hasOwn(bodyValue, "name") && !Object.hasOwn(bodyValue, "email")) {
    return next(new ApiError(422, "validation_error", "Provide a name or email to update."));
  }
  next();
}

const changePasswordRules = [
  body("currentPassword").isString().notEmpty().withMessage("Current password is required."),
  body("newPassword").custom(validPassword).withMessage("New password must be 8-72 characters and include a letter and a number."),
];

module.exports = {
  changePasswordRules,
  loginRules,
  profileRules,
  registerRules,
  requireProfileUpdate,
};
