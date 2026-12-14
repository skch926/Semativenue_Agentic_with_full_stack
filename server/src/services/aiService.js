const axios = require("axios");
const FormData = require("form-data");
const fs = require("node:fs");
const { getConfig } = require("../config/env");
const ApiError = require("../utils/ApiError");

function normalizeResult(payload, expectedType) {
  const valid =
    payload &&
    typeof payload.paper_title === "string" &&
    Array.isArray(payload.ranked_conferences) &&
    Array.isArray(payload.scores) &&
    payload.ranked_conferences.length === payload.scores.length &&
    payload.ranked_conferences.every((item) => typeof item === "string") &&
    payload.scores.every((score) => Number.isFinite(score)) &&
    typeof payload.explanation === "string" &&
    payload.metrics !== null &&
    typeof payload.metrics === "object" &&
    !Array.isArray(payload.metrics);

  if (!valid || payload.ranked_conferences.length === 0) {
    throw new ApiError(502, "invalid_ai_response", "The analysis service returned an incomplete result.");
  }

  return {
    inputType: expectedType,
    paperTitle: payload.paper_title,
    rankedConferences: payload.ranked_conferences,
    scores: payload.scores,
    explanation: payload.explanation,
    metrics: payload.metrics,
  };
}

async function postToAiService(form, config) {
  try {
    const response = await axios.post(
      `${config.aiServiceUrl.replace(/\/$/, "")}/analyze`,
      form,
      {
        headers: { ...form.getHeaders(), Accept: "application/json" },
        timeout: config.aiServiceTimeoutMs,
        maxBodyLength: config.maxUploadSizeBytes + 1024 * 1024,
        maxContentLength: 2 * 1024 * 1024,
      }
    );
    return response.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        throw new ApiError(504, "ai_service_timeout", "Paper analysis took too long. Please try again later.");
      }
      if (!error.response) {
        throw new ApiError(503, "ai_service_unavailable", "Paper analysis is temporarily unavailable.");
      }
      throw new ApiError(502, "ai_analysis_failed", "The paper could not be analyzed. Check the AI service and try again.");
    }
    throw error;
  }
}

async function analyzeArxiv(arxivId) {
  const config = getConfig();
  const form = new FormData();
  form.append("arxiv_id", arxivId);
  const payload = await postToAiService(form, config);
  return normalizeResult(payload, "arxiv");
}

async function analyzePdf(filePath, originalName) {
  const config = getConfig();
  const form = new FormData();
  form.append("file", fs.createReadStream(filePath), {
    filename: originalName,
    contentType: "application/pdf",
  });
  const payload = await postToAiService(form, config);
  return normalizeResult(payload, "pdf");
}

module.exports = { analyzeArxiv, analyzePdf, normalizeResult };
