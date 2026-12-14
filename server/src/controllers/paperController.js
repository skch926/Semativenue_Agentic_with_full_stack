const mongoose = require("mongoose");
const path = require("node:path");
const Analysis = require("../models/Analysis");
const Paper = require("../models/Paper");
const SavedRecommendation = require("../models/SavedRecommendation");
const aiService = require("../services/aiService");
const {
  deleteStoredFile,
  persistUpload,
  removeStagedUpload,
  validatePdfSignature,
} = require("../services/fileStorageService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

function conferenceName(rawDocument) {
  const match = rawDocument.match(/^Conference:\s*(.+)$/m);
  return match ? match[1].trim() : rawDocument.split(/\r?\n/, 1)[0].slice(0, 500);
}

function paperResponse(paper) {
  const result = paper.toObject ? paper.toObject() : paper;
  if (result.originalFile) delete result.originalFile.storagePath;
  return result;
}

function analysisResponse(analysis) {
  return analysis.toObject ? analysis.toObject() : analysis;
}

function escapedRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const analyzePaper = asyncHandler(async (req, res) => {
  const arxivId = req.body?.arxivId?.trim() || null;
  let storedPath = null;
  let originalFile = null;

  if (req.file) {
    const validPdf = await validatePdfSignature(req.file.path).catch(() => false);
    if (!validPdf) {
      await removeStagedUpload(req.file).catch((error) => console.error("Could not remove invalid upload:", error.message));
      throw new ApiError(422, "invalid_pdf", "The uploaded file is not a valid PDF.");
    }

    try {
      storedPath = await persistUpload(req.file, req.user.id);
    } catch (error) {
      await removeStagedUpload(req.file).catch(() => {});
      throw error;
    }
    originalFile = {
      originalName: (req.file.originalname || "paper.pdf").split(/[\\/]/).pop().slice(0, 255),
      mimeType: "application/pdf",
      sizeBytes: req.file.size,
      storagePath: storedPath,
    };
  }

  let paper;
  let analysis;
  try {
    paper = await Paper.create({
      userId: req.user._id,
      title: arxivId || originalFile.originalName.replace(/\.pdf$/i, "") || "Untitled paper",
      inputType: arxivId ? "arxiv" : "pdf",
      arxivId,
      originalFile,
    });
    analysis = await Analysis.create({
      userId: req.user._id,
      paperId: paper._id,
      status: "processing",
    });
  } catch (error) {
    if (paper) await Paper.deleteOne({ _id: paper._id }).catch(() => {});
    if (storedPath) await deleteStoredFile(storedPath).catch(() => {});
    throw error;
  }

  let result;
  try {
    result = arxivId
      ? await aiService.analyzeArxiv(arxivId)
      : await aiService.analyzePdf(
          path.resolve(__dirname, "../../", storedPath),
          originalFile.originalName
        );
  } catch (error) {
    analysis.status = "failed";
    analysis.error = {
      code: error.code || "analysis_failed",
      message:
        error.statusCode && error.statusCode < 500
          ? error.message
          : "Analysis could not be completed. Check the AI service and try again.",
    };
    await analysis.save();
    throw error;
  }

  paper.title = result.paperTitle.slice(0, 500);
  await paper.save();
  analysis.rankedConferences = result.rankedConferences.map((rawDocument, index) => ({
    name: conferenceName(rawDocument),
    description: rawDocument,
    rawDocument,
    score: result.scores[index],
  }));
  analysis.explanation = result.explanation;
  analysis.metrics = result.metrics;
  analysis.status = "completed";
  analysis.error = { code: null, message: null };
  await analysis.save();

  res.status(201).json({
    success: true,
    data: { paper: paperResponse(paper), analysis: analysisResponse(analysis) },
  });
});

const getHistory = asyncHandler(async (req, res) => {
  const page = Number.parseInt(req.query.page || "1", 10);
  const limit = Number.parseInt(req.query.limit || "10", 10);
  const order = req.query.order === "asc" ? 1 : -1;
  const filter = { userId: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const search = new RegExp(escapedRegex(req.query.q), "i");
    const matchingPapers = await Paper.find({
      userId: req.user._id,
      $or: [{ title: search }, { arxivId: search }],
    }).select("_id");
    filter.paperId = { $in: matchingPapers.map((paper) => paper._id) };
  }

  const [analyses, total] = await Promise.all([
    Analysis.find(filter)
      .populate("paperId", "title inputType arxivId originalFile.originalName")
      .sort({ createdAt: order, _id: order })
      .skip((page - 1) * limit)
      .limit(limit),
    Analysis.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items: analyses.map((analysis) => ({
        id: analysis.id,
        status: analysis.status,
        recommendationCount: analysis.rankedConferences.length,
        createdAt: analysis.createdAt,
        paper: analysis.paperId,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    },
  });
});

const getPaper = asyncHandler(async (req, res) => {
  const paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id });
  if (!paper) throw new ApiError(404, "paper_not_found", "Paper was not found.");
  const analyses = await Analysis.find({ paperId: paper._id, userId: req.user._id }).sort({ createdAt: -1 });
  res.json({
    success: true,
    data: { paper: paperResponse(paper), analyses: analyses.map(analysisResponse) },
  });
});

const deletePaper = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let paper;
  try {
    await session.withTransaction(async () => {
      paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
      if (!paper) throw new ApiError(404, "paper_not_found", "Paper was not found.");
      const analyses = await Analysis.find({ paperId: paper._id, userId: req.user._id })
        .select("_id")
        .session(session);
      const analysisIds = analyses.map((analysis) => analysis._id);
      await SavedRecommendation.deleteMany({ userId: req.user._id, analysisId: { $in: analysisIds } }).session(session);
      await Analysis.deleteMany({ userId: req.user._id, paperId: paper._id }).session(session);
      await Paper.deleteOne({ _id: paper._id, userId: req.user._id }).session(session);
    });
  } finally {
    await session.endSession();
  }

  if (paper.originalFile?.storagePath) {
    await deleteStoredFile(paper.originalFile.storagePath).catch((error) => {
      console.error("Paper records were deleted, but its local file could not be removed:", error.message);
    });
  }
  res.json({ success: true, data: { deleted: true } });
});

module.exports = { analyzePaper, deletePaper, getHistory, getPaper };
