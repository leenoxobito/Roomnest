import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";

import User from "../models/User";
import Listing from "../models/Listing";
import Report from "../models/Report";
import Booking from "../models/Booking";
import Payment from "../models/Payment";

// --------------------------------------------------
// GET /api/admin/stats
// Platform overview
// --------------------------------------------------

export const getAdminStats = catchAsync(async (_req, res) => {
  const [users, listings, bookings, deposits, openReports, pendingLandlords] =
    await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Listing.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Report.countDocuments({ status: "open" }),
      User.countDocuments({
        role: "landlord",
        isApproved: false,
      }),
    ]);

  const toRecord = (rows: { _id: string; count: number }[]) =>
    Object.fromEntries(rows.map((row) => [row._id, row.count]));

  res.json({
    users: toRecord(users),
    listings: toRecord(listings),
    bookings: toRecord(bookings),
    depositsCollected: deposits[0]?.total ?? 0,
    openReports,
    pendingLandlords,
  });
});

// --------------------------------------------------
// GET /api/admin/users
// List and filter users
// --------------------------------------------------

export const getAdminUsers = catchAsync(async (req, res) => {
  const filter: Record<string, unknown> = {};

  const role = req.query.role;
  const pending = req.query.pending;

  if (typeof role === "string" && role) {
    if (!["student", "landlord", "admin"].includes(role)) {
      throw new AppError("Invalid user role", 400);
    }

    filter.role = role;
  }

  if (pending === "true") {
    filter.role = "landlord";
    filter.isApproved = false;
    filter.$or = [
      { landlordApprovalStatus: "pending" },
      { landlordApprovalStatus: { $exists: false } },
    ];
  }

  const users = await User.find(filter)
    .select("name email role isVerified isApproved status createdAt")
    .sort({ createdAt: -1 });

  const items = users.map((user) => ({
    ...user.toJSON(),
    landlordApproved: user.isApproved,
    status: user.status,
  }));

  res.json({ items });
});

// --------------------------------------------------
// PATCH /api/admin/users/:id
// Approve landlord, suspend or reactivate account
// --------------------------------------------------

export const updateAdminUser = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid user ID", 400);
  }

  const user = await User.findById(id);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (user.role === "admin") {
    throw new AppError("Admin accounts cannot be modified here", 403);
  }

  const { landlordApproved, rejectionReason, status } = req.body;

  if (landlordApproved !== undefined) {
    if (user.role !== "landlord" || typeof landlordApproved !== "boolean") {
      throw new AppError("Invalid landlord approval update", 400);
    }

    if (landlordApproved) {
      user.isApproved = true;
      user.landlordApprovalStatus = "approved";
      user.rejectionReason = undefined;
    } else {
      throw new AppError("Use the rejection action and provide a reason", 400);
    }
  }

  if (rejectionReason !== undefined) {
    if (
      user.role !== "landlord" ||
      typeof rejectionReason !== "string" ||
      rejectionReason.trim().length < 5
    ) {
      throw new AppError(
        "A rejection reason of at least 5 characters is required",
        400,
      );
    }

    user.isApproved = false;
    user.landlordApprovalStatus = "rejected";
    user.rejectionReason = rejectionReason.trim();
  }

  if (status !== undefined) {
    if (status !== "active" && status !== "suspended") {
      throw new AppError("Invalid account status", 400);
    }

    user.status = status;

    if (status === "suspended") {
      user.refreshTokens = [];
    }
  }

  if (
    landlordApproved === undefined &&
    rejectionReason === undefined &&
    status === undefined
  ) {
    throw new AppError("No valid user updates provided", 400);
  }

  await user.save();

  res.json({
    user: {
      ...user.toJSON(),
      landlordApproved: user.isApproved,
    },
  });
});

// --------------------------------------------------
// GET /api/admin/listings
// List and filter listings
// --------------------------------------------------

export const getAdminListings = catchAsync(async (req, res) => {
  const filter: Record<string, unknown> = {};

  const status = req.query.status;

  if (typeof status === "string" && status) {
    if (!["draft", "published", "hidden"].includes(status)) {
      throw new AppError("Invalid listing status", 400);
    }

    filter.status = status;
  }

  const items = await Listing.find(filter)
    .populate("landlordId", "name email")
    .sort({ createdAt: -1 });

  res.json({ items });
});

// --------------------------------------------------
// PATCH /api/admin/listings/:id
// Hide or restore a listing
// --------------------------------------------------

export const updateAdminListing = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid report ID", 400);
  }

  const listing = await Listing.findById(id);

  if (!listing) {
    throw new AppError("Listing not found", 404);
  }

  const { status, hiddenReason } = req.body;

  if (status !== "hidden" && status !== "published") {
    throw new AppError("Invalid listing status", 400);
  }

  if (status === "hidden") {
    if (typeof hiddenReason !== "string" || hiddenReason.trim().length === 0) {
      throw new AppError("A reason is required to hide a listing", 400);
    }

    listing.hiddenReason = hiddenReason.trim();
  } else {
    listing.hiddenReason = undefined;
  }

  listing.status = status;

  await listing.save();

  res.json({ listing });
});

// --------------------------------------------------
// GET /api/admin/reports
// List reports
// --------------------------------------------------

export const getAdminReports = catchAsync(async (_req, res) => {
  const items = await Report.find()
    .populate("listingId", "title status")
    .populate("reporterId", "name email")
    .sort({ createdAt: -1 });

  res.json({ items });
});

// --------------------------------------------------
// PATCH /api/admin/reports/:id
// Resolve or dismiss a report
// --------------------------------------------------

export const updateAdminReport = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid report ID", 400);
  }

  const { status } = req.body;

  if (status !== "resolved" && status !== "dismissed") {
    throw new AppError("Invalid report status", 400);
  }

  const report = await Report.findById(id);

  if (!report) {
    throw new AppError("Report not found", 404);
  }

  report.status = status;
  await report.save();

  res.json({ report });
});
