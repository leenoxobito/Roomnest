import multer from "multer";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import AppError from "../utils/AppError";

// Upload directory
const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Only these image types are allowed.
const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,

    filename: (_req, file, cb) => {
      const extension = IMAGE_EXT[file.mimetype];

      cb(null, crypto.randomBytes(16).toString("hex") + extension);
    },
  }),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 8,
  },

  fileFilter: (_req, file, cb) => {
    if (!IMAGE_EXT[file.mimetype]) {
      return cb(new AppError("Only JPEG, PNG or WebP images are allowed", 400));
    }

    cb(null, true);
  },
});

// The frontend must send files using the "photos" field.
export const uploadListingPhotos = upload.array("photos", 8);
