const mongoose = require("mongoose");

const savedRecommendationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    analysisId: { type: mongoose.Schema.Types.ObjectId, ref: "Analysis", required: true },
    recommendationId: { type: mongoose.Schema.Types.ObjectId, required: true },
    conference: {
      name: { type: String, required: true, maxlength: 500 },
      description: { type: String, default: "", maxlength: 10000 },
      rawDocument: { type: String, default: "", maxlength: 12000 },
      score: { type: Number, default: null },
    },
    savedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

savedRecommendationSchema.index(
  { userId: 1, analysisId: 1, recommendationId: 1 },
  { unique: true }
);
savedRecommendationSchema.index({ userId: 1, savedAt: -1 });

module.exports =
  mongoose.models.SavedRecommendation ||
  mongoose.model("SavedRecommendation", savedRecommendationSchema);
