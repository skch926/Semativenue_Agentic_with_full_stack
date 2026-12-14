const mongoose = require("mongoose");

const conferenceSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 500 },
  description: { type: String, default: "", maxlength: 10000 },
  rawDocument: { type: String, default: "", maxlength: 12000 },
  score: { type: Number, default: null },
});

const analysisSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    paperId: { type: mongoose.Schema.Types.ObjectId, ref: "Paper", required: true, index: true },
    rankedConferences: { type: [conferenceSchema], default: [] },
    explanation: { type: String, default: "", maxlength: 30000 },
    metrics: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ["processing", "completed", "failed"],
      default: "processing",
      index: true,
    },
    error: {
      code: { type: String, default: null },
      message: { type: String, default: null },
    },
  },
  { timestamps: true }
);

analysisSchema.index({ userId: 1, createdAt: -1 });
analysisSchema.index({ userId: 1, paperId: 1, createdAt: -1 });

module.exports = mongoose.models.Analysis || mongoose.model("Analysis", analysisSchema);
