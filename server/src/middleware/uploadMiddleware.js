const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const multer = require("multer");
const { getConfig } = require("../config/env");
const ApiError = require("../utils/ApiError");

const uploadDirectory = path.resolve(__dirname, "../../uploads/.staging");
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, _file, callback) => callback(null, `${crypto.randomUUID()}.pdf`),
});

const upload = multer({
  storage,
  limits: { fileSize: getConfig().maxUploadSizeBytes, files: 1, fields: 2 },
  fileFilter: (_req, file, callback) => {
    const hasPdfExtension = path.extname(file.originalname || "").toLowerCase() === ".pdf";
    if (!hasPdfExtension || !["application/pdf", "application/octet-stream"].includes(file.mimetype)) {
      return callback(new ApiError(422, "invalid_file_type", "Upload a PDF file."));
    }
    callback(null, true);
  },
});

module.exports = { uploadPdf: upload.single("file") };
