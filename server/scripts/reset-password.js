/*
 * One-off admin tool: set a new password for ONE existing account.
 *
 * Run from the `server` folder:
 *   node scripts/reset-password.js
 *
 * - Uses MONGODB_URI from server/.env (the application database).
 * - Asks for the email and the new password; the password is typed hidden.
 * - Changes only that user's `password` (bcrypt, cost 12, same as registration)
 *   and increments `tokenVersion`, which signs out any old sessions.
 * - Papers, analyses, saved recommendations and uploaded PDFs are not touched.
 * - Never prints the password, the hash or the connection string.
 */
const readline = require("node:readline");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { normalizeEmail } = require("validator");
const { getConfig } = require("../src/config/env");
const User = require("../src/models/User");

// Same rule as src/validators/authValidator.js (registration).
const validPassword = (value) =>
  value.length >= 8 &&
  Buffer.byteLength(value, "utf8") <= 72 &&
  /[A-Za-z]/.test(value) &&
  /\d/.test(value);

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

// Reads a line without echoing the typed characters.
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error("Run this script in an interactive terminal."));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          stdin.setRawMode(false); stdin.pause(); stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (char === "\u0003") { // Ctrl+C
          stdin.setRawMode(false); stdout.write("\nCancelled.\n");
          process.exit(1);
        }
        if (char === "\u0008" || char === "\u007f") value = value.slice(0, -1); // Backspace
        else value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const { mongoUri } = getConfig();
  if (!mongoUri) throw new Error("MONGODB_URI is not set in server/.env.");

  const rawEmail = (await ask("Account email: ")).trim();
  const email = normalizeEmail(rawEmail); // same normalization as login/registration
  if (!email) throw new Error("That is not a valid email address.");

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
  console.log(`Connected to database "${mongoose.connection.name}".`);

  const user = await User.findOne({ email }).select("+tokenVersion");
  if (!user) throw new Error("No account exists with that email. Nothing was changed.");

  const first = await askHidden("New password (hidden): ");
  if (!validPassword(first)) {
    throw new Error("Password must be 8-72 bytes and include a letter and a number. Nothing was changed.");
  }
  const second = await askHidden("Type it again (hidden): ");
  if (first !== second) throw new Error("The two passwords do not match. Nothing was changed.");

  const confirm = (await ask(`Reset the password for user ${user._id}? Type YES to continue: `)).trim();
  if (confirm !== "YES") throw new Error("Cancelled. Nothing was changed.");

  user.password = await bcrypt.hash(first, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  console.log(`Password updated for user ${user._id}. Sign in with the new password.`);
}

main()
  .catch((error) => {
    console.error(`Error: ${error.message.replace(/mongodb(\+srv)?:\/\/\S+/g, "[redacted]")}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
