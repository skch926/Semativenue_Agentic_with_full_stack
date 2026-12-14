const Analysis = require("../models/Analysis");
const Paper = require("../models/Paper");
const SavedRecommendation = require("../models/SavedRecommendation");
const asyncHandler = require("../utils/asyncHandler");

const getStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [completedCount, savedCount, recent] = await Promise.all([
    Analysis.countDocuments({ userId, status: "completed" }),
    SavedRecommendation.countDocuments({ userId }),
    Analysis.find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("paperId", "title inputType"),
  ]);

  const distinctPaperIds = await Analysis.distinct("paperId", { userId, status: "completed" });
  const recentActivity = recent.map((analysis) => ({
    analysisId: analysis.id,
    paperId: analysis.paperId?._id || null,
    paperTitle: analysis.paperId?.title || "Deleted paper",
    status: analysis.status,
    recommendationCount: analysis.rankedConferences.length,
    createdAt: analysis.createdAt,
  }));

  // Keep the Paper model in the dashboard path as a consistency check: a deleted
  // paper should not be counted as an analyzed paper even if old data remains.
  const existingPaperCount = await Paper.countDocuments({ _id: { $in: distinctPaperIds }, userId });
  res.json({
    success: true,
    data: {
      totalPapersAnalyzed: existingPaperCount,
      totalAnalysesCompleted: completedCount,
      totalSavedRecommendations: savedCount,
      recentActivity,
    },
  });
});

module.exports = { getStats };
