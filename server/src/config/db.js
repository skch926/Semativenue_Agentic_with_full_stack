const mongoose = require("mongoose");

async function connectDatabase(uri) {
  if (!uri) throw new Error("A MongoDB connection string is required.");
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
}

module.exports = { connectDatabase };
