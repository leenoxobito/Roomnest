import multer from "multer";
import AppError from "../utils/AppError";

const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 8,
  },

  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return cb(new AppError("Only JPEG, PNG or WebP images are allowed", 400));
    }

    cb(null, true);
  },
});

export const uploadListingPhotos = upload.array("photos", 8);
