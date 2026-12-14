const mongoose = require("mongoose");

const originalFileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true, enum: ["application/pdf"] },
    sizeBytes: { type: Number, required: true, min: 1 },
    storagePath: { type: String, required: true },
  },
  { _id: false }
);

const paperSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 500 },
    abstract: { type: String, default: "", maxlength: 20000 },
    inputType: { type: String, enum: ["pdf", "arxiv"], required: true },
    arxivId: { type: String, trim: true, default: null },
    originalFile: { type: originalFileSchema, default: null },
  },
  { timestamps: true }
);

paperSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.models.Paper || mongoose.model("Paper", paperSchema);
