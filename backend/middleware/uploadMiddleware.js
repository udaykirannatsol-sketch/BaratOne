
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "profiles"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (req, file, callback) => {
    const extension = allowedTypes[file.mimetype];
    const filename = `${crypto.randomUUID()}${extension}`;

    callback(null, filename);
  },
});

function fileFilter(req, file, callback) {
  if (!allowedTypes[file.mimetype]) {
    const error = new Error("Only JPG, PNG and WEBP images are allowed.");
    error.status = 400;
    return callback(error);
  }

  callback(null, true);
}

const uploadProfilePhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

module.exports = uploadProfilePhoto;
