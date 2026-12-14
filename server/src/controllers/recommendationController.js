const Analysis = require("../models/Analysis");
const SavedRecommendation = require("../models/SavedRecommendation");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const getRecommendations = asyncHandler(async (req, res) => {
  const saved = await SavedRecommendation.find({ userId: req.user._id })
    .sort({ savedAt: -1 })
    .populate({
      path: "analysisId",
      select: "paperId status createdAt",
      populate: { path: "paperId", select: "title inputType arxivId" },
    });

  res.json({
    success: true,
    data: {
      items: saved.map((item) => ({
        id: item.id,
        analysisId: item.analysisId?._id || item.analysisId,
        recommendationId: item.recommendationId,
        savedAt: item.savedAt,
        conference: item.conference,
        paper: item.analysisId?.paperId || null,
      })),
    },
  });
});

const saveRecommendation = asyncHandler(async (req, res) => {
  const analysis = await Analysis.findOne({
    userId: req.user._id,
    "rankedConferences._id": req.params.id,
  });
  if (!analysis) {
    throw new ApiError(404, "recommendation_not_found", "Recommendation was not found.");
  }
  const conference = analysis.rankedConferences.id(req.params.id);
  try {
    const saved = await SavedRecommendation.create({
      userId: req.user._id,
      analysisId: analysis._id,
      recommendationId: conference._id,
      conference: {
        name: conference.name,
        description: conference.description,
        rawDocument: conference.rawDocument,
        score: conference.score,
      },
    });
    return res.status(201).json({ success: true, data: { savedRecommendation: saved } });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, "recommendation_already_saved", "This recommendation is already saved.");
    }
    throw error;
  }
});

const deleteSavedRecommendation = asyncHandler(async (req, res) => {
  const result = await SavedRecommendation.deleteOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!result.deletedCount) {
    throw new ApiError(404, "saved_recommendation_not_found", "Saved recommendation was not found.");
  }
  res.json({ success: true, data: { deleted: true } });
});

module.exports = { deleteSavedRecommendation, getRecommendations, saveRecommendation };
