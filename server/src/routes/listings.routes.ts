import { Router } from "express";
import type { Request, Response } from "express";
import fs from "fs/promises";
import path from "path";
import { z } from "zod";

import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";

import Listing from "../models/Listing";
import Booking from "../models/Booking";
import Review from "../models/Review";
import User from "../models/User";
import Report from "../models/Report";

import { protect, optionalAuth, restrictTo } from "../middleware/auth";

import validate from "../middleware/validate";
import { uploadListingPhotos } from "../middleware/upload";

import {
  listingBody,
  searchQuery,
  idParams,
  reportBody,
} from "../validators/listing.validators";
import cloudinary from "../config/cloudinary";

const router = Router();
const uploadToCloudinary = (file: Express.Multer.File) => {
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "roomnest/listings",
        resource_type: "image",
      },
      (error, result) => {
        if (error || !result) {
          const message =
            error instanceof Error
              ? error.message
              : JSON.stringify(error || "Cloudinary upload failed");

          return reject(new Error(message));
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(file.buffer);
  });
};
// Booking statuses that prevent listing deletion.
const HOLDING_STATUSES = [
  "accepted",
  "payment_pending",
  "payment_failed",
  "confirmed",
] as const;

// Prevent user input from being interpreted as regex syntax.
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Allowed sorting options.
const SORTS = {
  newest: { createdAt: -1 },
  rent_asc: { rent: 1, _id: 1 },
  rent_desc: { rent: -1, _id: 1 },
  rating: { ratingAvg: -1, ratingCount: -1, _id: 1 },
} as const;

// --------------------------------------------------
// GET /api/listings
// Public listing search and filtering
// --------------------------------------------------

router.get(
  "/",
  catchAsync(async (req: Request, res: Response) => {
    const result = searchQuery.safeParse(req.query);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      throw new AppError("Invalid search parameters", 400, errors);
    }

    const { q, area, roomType, minRent, maxRent, sort, page, limit } =
      result.data;

    const filter: Record<string, unknown> = {
      status: "published",
    };

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");

      filter.$or = [
        { title: regex },
        { area: regex },
        { city: regex },
        { description: regex },
      ];
    }

    if (area) {
      filter.area = new RegExp(`^${escapeRegex(area)}$`, "i");
    }

    if (roomType) {
      filter.roomType = roomType;
    }

    if (minRent !== undefined || maxRent !== undefined) {
      filter.rent = {
        ...(minRent !== undefined && { $gte: minRent }),
        ...(maxRent !== undefined && { $lte: maxRent }),
      };
    }

    const [items, total] = await Promise.all([
      Listing.find(filter)
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit),

      Listing.countDocuments(filter),
    ]);

    const bookedListingIds = await Booking.distinct("listingId", {
      listingId: { $in: items.map((item) => item._id) },
      status: { $in: HOLDING_STATUSES },
    });

    const bookedIds = new Set(bookedListingIds.map((id) => String(id)));

    res.json({
      items: items.map((item) => ({
        ...item.toObject(),
        isBooked: bookedIds.has(String(item._id)),
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  }),
);

// --------------------------------------------------
// GET /api/listings/areas
// Get all areas with published listings
// --------------------------------------------------

router.get(
  "/areas",
  catchAsync(async (_req, res) => {
    const areas = await Listing.distinct("area", {
      status: "published",
    });

    res.json({
      areas: areas.sort(),
    });
  }),
);

// --------------------------------------------------
// POST /api/listings
// Create a listing
// --------------------------------------------------

router.post(
  "/",
  protect,
  restrictTo("landlord"),
  validate(listingBody),
  catchAsync(async (req, res) => {
    if (req.body.status === "published" && !req.user!.isApproved) {
      throw new AppError(
        "Your landlord account is awaiting admin approval before you can publish",
        403,
      );
    }

    const listing = await Listing.create({
      ...req.body,
      landlordId: req.user!._id,
    });

    res.status(201).json({ listing });
  }),
);

// --------------------------------------------------
// GET /api/listings/mine
// Get listings belonging to the logged-in landlord
// --------------------------------------------------

router.get(
  "/mine",
  protect,
  restrictTo("landlord"),
  catchAsync(async (req, res) => {
    const items = await Listing.find({
      landlordId: req.user!._id,
    }).sort({ createdAt: -1 });

    res.json({ items });
  }),
);

// --------------------------------------------------
// PATCH /api/listings/:id
// Update an existing listing
// --------------------------------------------------

router.patch(
  "/:id",
  protect,
  restrictTo("landlord"),
  catchAsync(async (req, res) => {
    const params = idParams.safeParse(req.params);

    if (!params.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const body = listingBody.partial().safeParse(req.body);

    if (!body.success) {
      const errors = body.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      throw new AppError("Validation Failed", 400, errors);
    }

    const listing = await Listing.findById(params.data.id);

    if (!listing || !listing.landlordId.equals(req.user!._id)) {
      throw new AppError("Listing not found", 404);
    }

    // Only update fields actually sent by the client.
    const updates = Object.fromEntries(
      Object.entries(body.data).filter(([key]) =>
        Object.prototype.hasOwnProperty.call(req.body, key),
      ),
    );

    if (updates.status === "published") {
      if (!req.user!.isApproved) {
        throw new AppError(
          "Your landlord account is awaiting admin approval",
          403,
        );
      }

      if (listing.status === "hidden") {
        throw new AppError("This listing was hidden by an admin", 403);
      }
    }

    Object.assign(listing, updates);

    await listing.save();

    res.json({ listing });
  }),
);

// --------------------------------------------------
// DELETE /api/listings/:id
// Delete a listing
// --------------------------------------------------

router.delete(
  "/:id",
  protect,
  restrictTo("landlord"),
  catchAsync(async (req, res) => {
    const params = idParams.safeParse(req.params);

    if (!params.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const listing = await Listing.findById(params.data.id);

    if (!listing || !listing.landlordId.equals(req.user!._id)) {
      throw new AppError("Listing not found", 404);
    }

    const activeBooking = await Booking.exists({
      listingId: listing._id,
      status: { $in: HOLDING_STATUSES },
    });

    if (activeBooking) {
      throw new AppError(
        "This listing has active bookings and cannot be removed",
        409,
      );
    }

    await listing.deleteOne();

    res.status(204).send();
  }),
);

// --------------------------------------------------
// POST /api/listings/:id/photos
// Upload listing photos
// --------------------------------------------------

router.post(
  "/:id/photos",
  protect,
  restrictTo("landlord"),
  catchAsync(async (req, res) => {
    const params = idParams.safeParse(req.params);

    if (!params.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const listing = await Listing.findById(params.data.id);

    if (!listing || !listing.landlordId.equals(req.user!._id)) {
      throw new AppError("Listing not found", 404);
    }

    await new Promise<void>((resolve, reject) => {
      uploadListingPhotos(req, res, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    const files = (req.files || []) as Express.Multer.File[];

    if (!files.length) {
      throw new AppError("No photos uploaded", 400);
    }

    if (listing.photos.length + files.length > 12) {
      throw new AppError("A listing can have at most 12 photos", 400);
    }

    const uploaded: { url: string; publicId: string }[] = [];

    try {
      for (const file of files) {
        uploaded.push(await uploadToCloudinary(file));
      }

      // Keep IDs aligned with the existing photos.
      if (listing.photoPublicIds.length !== listing.photos.length) {
        listing.photoPublicIds = listing.photos.map(() => "");
      }

      listing.photos.push(...uploaded.map((photo) => photo.url));

      listing.photoPublicIds.push(...uploaded.map((photo) => photo.publicId));

      await listing.save();
    } catch (error) {
      await Promise.allSettled(
        uploaded.map((photo) => cloudinary.uploader.destroy(photo.publicId)),
      );

      throw error;
    }

    res.json({ listing });
  }),
);

// --------------------------------------------------
// DELETE /api/listings/:id/photos
// Remove a listing photo
// --------------------------------------------------

router.delete(
  "/:id/photos",
  protect,
  restrictTo("landlord"),
  catchAsync(async (req, res) => {
    const params = idParams.safeParse(req.params);

    if (!params.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const body = z
      .object({
        url: z.string().min(1),
      })
      .safeParse(req.body);

    if (!body.success) {
      throw new AppError("Invalid photo URL", 400);
    }

    const listing = await Listing.findById(params.data.id);

    if (!listing || !listing.landlordId.equals(req.user!._id)) {
      throw new AppError("Listing not found", 404);
    }

    const { url } = body.data;

    const photoIndex = listing.photos.indexOf(url);

    if (photoIndex === -1) {
      throw new AppError("Photo not found", 404);
    }

    const publicId = listing.photoPublicIds[photoIndex];

    listing.photos.splice(photoIndex, 1);
    listing.photoPublicIds.splice(photoIndex, 1);

    await listing.save();

    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
    }

    res.json({ listing });
  }),
);

// --------------------------------------------------
// POST /api/listings/:id/report
// Report a listing
// --------------------------------------------------

router.post(
  "/:id/report",
  protect,
  validate(reportBody),
  catchAsync(async (req, res) => {
    const params = idParams.safeParse(req.params);

    if (!params.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const listingExists = await Listing.exists({
      _id: params.data.id,
    });

    if (!listingExists) {
      throw new AppError("Listing not found", 404);
    }

    await Report.create({
      listingId: params.data.id,
      reporterId: req.user!._id,
      reason: req.body.reason,
    });

    res.status(201).json({
      message: "Thanks. An admin will review this listing.",
    });
  }),
);

// --------------------------------------------------
// GET /api/listings/:id
// Get listing details, reviews and landlord
// --------------------------------------------------

router.get(
  "/:id",
  optionalAuth,
  catchAsync(async (req, res) => {
    const result = idParams.safeParse(req.params);

    if (!result.success) {
      throw new AppError("Invalid listing ID", 400);
    }

    const listing = await Listing.findById(result.data.id);

    if (!listing) {
      throw new AppError("Listing not found", 404);
    }

    const user = req.user;

    const canSeeUnpublished =
      !!user && (user.role === "admin" || listing.landlordId.equals(user._id));

    if (listing.status !== "published" && !canSeeUnpublished) {
      throw new AppError("Listing not found", 404);
    }

    const [reviews, landlord] = await Promise.all([
      Review.find({ listingId: listing._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("studentId", "name"),

      User.findById(listing.landlordId).select("name"),
    ]);

    const isBooked = await Booking.exists({
      listingId: listing._id,
      status: { $in: HOLDING_STATUSES },
    });

    res.json({
      listing: {
        ...listing.toObject(),
        isBooked: Boolean(isBooked),
      },
      reviews,
      landlord,
    });
  }),
);

export default router;
