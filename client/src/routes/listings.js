const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const multer = require("multer");
const { z } = require("zod");
const {
  Listing,
  Review,
  Report,
  Booking,
  User,
  ROOM_TYPES,
} = require("../models");
const { HttpError, auth, requireRole, validate } = require("../middleware");
const { HOLDING } = require("../services/bookings");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const IMAGE_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(
        null,
        crypto.randomBytes(16).toString("hex") + IMAGE_EXT[file.mimetype],
      ),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) =>
    IMAGE_EXT[file.mimetype]
      ? cb(null, true)
      : cb(new HttpError(400, "Only JPEG, PNG or WebP images are allowed")),
});

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const idParams = z.object({ id: objectId });

const listingBody = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().max(3000).default(""),
  rent: z.coerce.number().int().min(0).max(1_000_000),
  deposit: z.coerce.number().int().min(0).max(1_000_000),
  area: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80).default("Kathmandu"),
  address: z.string().trim().max(200).default(""),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  roomType: z.enum(ROOM_TYPES),
  beds: z.coerce.number().int().min(1).max(20).default(1),
  amenities: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  availableFrom: z.coerce.date().optional(),
  status: z.enum(["draft", "published"]).default("draft"),
});

const searchQuery = z.object({
  q: z.string().trim().max(100).optional(),
  area: z.string().trim().max(80).optional(),
  roomType: z.enum(ROOM_TYPES).optional(),
  minRent: z.coerce.number().min(0).optional(),
  maxRent: z.coerce.number().min(0).optional(),
  sort: z.enum(["newest", "rent_asc", "rent_desc", "rating"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
const SORTS = {
  newest: { createdAt: -1 },
  rent_asc: { rent: 1, _id: 1 },
  rent_desc: { rent: -1, _id: 1 },
  rating: { ratingAvg: -1, ratingCount: -1, _id: 1 },
};
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const optionalAuth = (req, res, next) =>
  req.headers.authorization ? auth(req, res, next) : next();

async function ownListing(req) {
  const listing = await Listing.findById(req.valid.params.id);
  if (!listing || !listing.landlordId.equals(req.user._id))
    throw new HttpError(404, "Listing not found");
  return listing;
}

function assertCanPublish(user, status) {
  if (status === "published" && !user.landlordApproved) {
    throw new HttpError(
      403,
      "Your landlord account is awaiting admin approval before you can publish",
    );
  }
}

router.get("/", validate({ query: searchQuery }), async (req, res) => {
  const { q, area, roomType, minRent, maxRent, sort, page, limit } =
    req.valid.query;
  const filter = { status: "published" };
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { title: rx },
      { area: rx },
      { city: rx },
      { description: rx },
    ];
  }
  if (area) filter.area = new RegExp(`^${escapeRegex(area)}$`, "i");
  if (roomType) filter.roomType = roomType;
  if (minRent != null || maxRent != null) {
    filter.rent = {
      ...(minRent != null && { $gte: minRent }),
      ...(maxRent != null && { $lte: maxRent }),
    };
  }
  const [items, total] = await Promise.all([
    Listing.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Listing.countDocuments(filter),
  ]);
  res.json({
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.get("/areas", async (_req, res) => {
  res.json({
    areas: (await Listing.distinct("area", { status: "published" })).sort(),
  });
});

router.get("/mine", auth, requireRole("landlord"), async (req, res) => {
  const items = await Listing.find({ landlordId: req.user._id }).sort({
    createdAt: -1,
  });
  res.json({ items });
});

router.get(
  "/:id",
  optionalAuth,
  validate({ params: idParams }),
  async (req, res) => {
    const listing = await Listing.findById(req.valid.params.id);
    const canSeeUnpublished =
      req.user &&
      (req.user.role === "admin" || listing?.landlordId.equals(req.user._id));
    if (!listing || (listing.status !== "published" && !canSeeUnpublished))
      throw new HttpError(404, "Listing not found");
    const [reviews, landlord] = await Promise.all([
      Review.find({ listingId: listing._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("studentId", "name"),
      User.findById(listing.landlordId, "name"),
    ]);
    res.json({ listing, reviews, landlord });
  },
);

router.post(
  "/",
  auth,
  requireRole("landlord"),
  validate({ body: listingBody }),
  async (req, res) => {
    assertCanPublish(req.user, req.valid.body.status);
    const listing = await Listing.create({
      ...req.valid.body,
      landlordId: req.user._id,
    });
    res.status(201).json({ listing });
  },
);

router.patch(
  "/:id",
  auth,
  requireRole("landlord"),
  validate({ params: idParams, body: listingBody.partial() }),
  async (req, res) => {
    const listing = await ownListing(req);
    // .partial() keeps defaults, so only apply keys the client actually sent.
    const updates = Object.fromEntries(
      Object.entries(req.valid.body).filter(([k]) => k in req.body),
    );
    if (updates.status) {
      assertCanPublish(req.user, updates.status);
      if (listing.status === "hidden")
        throw new HttpError(403, "This listing was hidden by an admin");
    }
    Object.assign(listing, updates);
    await listing.save();
    res.json({ listing });
  },
);

router.delete(
  "/:id",
  auth,
  requireRole("landlord"),
  validate({ params: idParams }),
  async (req, res) => {
    const listing = await ownListing(req);
    if (
      await Booking.exists({ listingId: listing._id, status: { $in: HOLDING } })
    ) {
      throw new HttpError(
        409,
        "This listing has active bookings and cannot be removed",
      );
    }
    await listing.deleteOne();
    res.status(204).end();
  },
);

router.post(
  "/:id/photos",
  auth,
  requireRole("landlord"),
  validate({ params: idParams }),
  upload.array("photos", 8),
  async (req, res) => {
    const listing = await ownListing(req);
    const added = (req.files || []).map((f) => `/uploads/${f.filename}`);
    if (!added.length) throw new HttpError(400, "No photos uploaded");
    if (listing.photos.length + added.length > 12) {
      added.forEach((p) =>
        fs.rm(path.join(UPLOAD_DIR, path.basename(p)), () => {}),
      );
      throw new HttpError(400, "A listing can have at most 12 photos");
    }
    listing.photos.push(...added);
    await listing.save();
    res.json({ listing });
  },
);

router.delete(
  "/:id/photos",
  auth,
  requireRole("landlord"),
  validate({ params: idParams, body: z.object({ url: z.string().min(1) }) }),
  async (req, res) => {
    const listing = await ownListing(req);
    const { url } = req.valid.body;
    listing.photos = listing.photos.filter((p) => p !== url);
    await listing.save();
    if (url.startsWith("/uploads/"))
      fs.rm(path.join(UPLOAD_DIR, path.basename(url)), () => {});
    res.json({ listing });
  },
);

router.post(
  "/:id/report",
  auth,
  validate({
    params: idParams,
    body: z.object({ reason: z.string().trim().min(5).max(500) }),
  }),
  async (req, res) => {
    if (!(await Listing.exists({ _id: req.valid.params.id })))
      throw new HttpError(404, "Listing not found");
    await Report.create({
      listingId: req.valid.params.id,
      reporterId: req.user._id,
      reason: req.valid.body.reason,
    });
    res
      .status(201)
      .json({ message: "Thanks. An admin will review this listing." });
  },
);

module.exports = router;
module.exports.objectId = objectId;
