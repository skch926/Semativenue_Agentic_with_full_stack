const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const serverRoot = path.resolve(__dirname, "../..");
const uploadsRoot = path.resolve(serverRoot, "uploads");

async function validatePdfSignature(filePath) {
  const handle = await fs.open(filePath, "r");
  try {
    const signature = Buffer.alloc(5);
    const { bytesRead } = await handle.read(signature, 0, 5, 0);
    return bytesRead === 5 && signature.toString("ascii") === "%PDF-";
  } finally {
    await handle.close();
  }
}

async function persistUpload(tempFile, userId) {
  const userDirectory = path.resolve(uploadsRoot, String(userId));
  await fs.mkdir(userDirectory, { recursive: true });
  const destination = path.resolve(userDirectory, `${crypto.randomUUID()}.pdf`);
  await fs.rename(tempFile.path, destination);
  return path.relative(serverRoot, destination).split(path.sep).join("/");
}

async function deleteStoredFile(relativePath) {
  if (!relativePath) return;
  const absolutePath = path.resolve(serverRoot, relativePath);
  if (!absolutePath.startsWith(`${uploadsRoot}${path.sep}`)) {
    throw new Error("Refusing to delete a file outside the upload storage directory.");
  }
  await fs.unlink(absolutePath).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}

async function removeStagedUpload(file) {
  if (file?.path) {
    await fs.unlink(file.path).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

module.exports = { deleteStoredFile, persistUpload, removeStagedUpload, validatePdfSignature };
