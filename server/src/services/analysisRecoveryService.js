const Analysis = require("../models/Analysis");

const INTERRUPTED_ERROR = {
  code: "analysis_interrupted",
  message: "The analysis was interrupted because the server restarted. Run the analysis again.",
};

/**
 * Mark analyses that can never finish as failed.
 *
 * An analysis is created with status "processing" and updated by the same
 * request when FastAPI answers. If the Express process stops in between, that
 * request is gone and the record would stay "processing" forever. Any record
 * still "processing" that was created before this process started belongs to
 * such a lost request. Assumes a single Express instance per database.
 *
 * @param {Date} startedAt  when the current server process started
 * @param {object} [scope]  optional extra filter (used by tests)
 * @returns {Promise<number>} number of analyses marked as failed
 */
async function failInterruptedAnalyses(startedAt, scope = {}) {
  const result = await Analysis.updateMany(
    { ...scope, status: "processing", createdAt: { $lt: startedAt } },
    { $set: { status: "failed", error: INTERRUPTED_ERROR } }
  );
  return result.modifiedCount;
}

module.exports = { failInterruptedAnalyses, INTERRUPTED_ERROR };
