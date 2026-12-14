const app = require("./app");
const { assertRuntimeConfig } = require("./config/env");
const { connectDatabase } = require("./config/db");
const { failInterruptedAnalyses } = require("./services/analysisRecoveryService");

async function startServer() {
  const startedAt = new Date();
  const config = assertRuntimeConfig();
  await connectDatabase(config.mongoUri);
  try {
    const interrupted = await failInterruptedAnalyses(startedAt);
    if (interrupted > 0) {
      console.info(`Marked ${interrupted} interrupted analysis record(s) as failed.`);
    }
  } catch (error) {
    // Recovery is housekeeping; never stop the API from starting because of it.
    console.error("Could not check for interrupted analyses:", error.name);
  }
  const server = app.listen(config.port, () => {
    console.info(`SemantiVenue API listening on port ${config.port}`);
  });

  const shutdown = (signal) => {
    console.info(`${signal} received; closing server.`);
    server.close(async (error) => {
      if (error) {
        console.error("HTTP server shutdown failed:", error);
        process.exitCode = 1;
      }
      const mongoose = require("mongoose");
      await mongoose.disconnect();
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    if (error.message.startsWith("Invalid server configuration:")) {
      console.error(error.message);
    } else {
      console.error("Could not start the API server. Check MongoDB configuration and connectivity.", error.name);
    }
    process.exitCode = 1;
  });
}

module.exports = { startServer };
