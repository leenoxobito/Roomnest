const express = require("express");
const { z } = require("zod");
const { User, Listing, Booking, Payment, Report } = require("../models");
const { HttpError, auth, requireRole, validate } = require("../middleware");
const { notify } = require("../services/notify");
const { objectId } = require("./listings");

const router = express.Router();
router.use(auth, requireRole("admin"));
const idParams = z.object({ id: objectId });

router.get("/stats", async (_req, res) => {
  const [users, listings, bookings, revenue, openReports, pendingLandlords] =
    await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Listing.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Report.countDocuments({ status: "open" }),
      User.countDocuments({ role: "landlord", landlordApproved: false }),
    ]);
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  res.json({
    users: toMap(users),
    listings: toMap(listings),
    bookings: toMap(bookings),
    depositsCollected: revenue[0]?.total || 0,
    openReports,
    pendingLandlords,
  });
});

router.get(
  "/users",
  validate({
    query: z.object({
      role: z.enum(["student", "landlord", "admin"]).optional(),
      pending: z.enum(["true"]).optional(),
    }),
  }),
  async (req, res) => {
    const { role, pending } = req.valid.query;
    const filter = {};
    if (role) filter.role = role;
    if (pending)
      Object.assign(filter, { role: "landlord", landlordApproved: false });
    res.json({
      items: await User.find(filter).sort({ createdAt: -1 }).limit(500),
    });
  },
);

router.patch(
  "/users/:id",
  validate({
    params: idParams,
    body: z.object({
      status: z.enum(["active", "suspended"]).optional(),
      landlordApproved: z.boolean().optional(),
    }),
  }),
  async (req, res) => {
    const user = await User.findById(req.valid.params.id);
    if (!user) throw new HttpError(404, "User not found");
    if (user._id.equals(req.user._id))
      throw new HttpError(400, "You cannot change your own account here");
    const { status, landlordApproved } = req.valid.body;
    if (status) {
      user.status = status;
      if (status === "suspended") user.tokenVersion += 1; // ends their sessions
    }
    if (landlordApproved !== undefined) {
      if (user.role !== "landlord")
        throw new HttpError(400, "Only landlords need approval");
      user.landlordApproved = landlordApproved;
    }
    await user.save();
    if (landlordApproved) {
      await notify(user._id, {
        type: "landlord_approved",
        message:
          "Your landlord account was approved. You can now publish listings.",
        link: "/my-listings",
        email: "Your RoomNest landlord account is approved",
      });
    }
    res.json({ user });
  },
);

router.get(
  "/listings",
  validate({
    query: z.object({
      status: z.enum(["draft", "published", "hidden"]).optional(),
    }),
  }),
  async (req, res) => {
    const filter = req.valid.query.status
      ? { status: req.valid.query.status }
      : {};
    const items = await Listing.find(filter)
      .sort({ createdAt: -1 })
      .limit(500)
      .populate("landlordId", "name email");
    res.json({ items });
  },
);

router.patch(
  "/listings/:id",
  validate({
    params: idParams,
    body: z.object({
      status: z.enum(["hidden", "published"]),
      hiddenReason: z.string().trim().max(300).optional(),
    }),
  }),
  async (req, res) => {
    const listing = await Listing.findById(req.valid.params.id);
    if (!listing) throw new HttpError(404, "Listing not found");
    const { status, hiddenReason } = req.valid.body;
    listing.status = status;
    listing.hiddenReason =
      status === "hidden" ? hiddenReason || "Hidden by moderation" : undefined;
    await listing.save();
    await notify(listing.landlordId, {
      type: status === "hidden" ? "listing_hidden" : "listing_restored",
      message:
        status === "hidden"
          ? `"${listing.title}" was hidden by an admin: ${listing.hiddenReason}`
          : `"${listing.title}" is visible again.`,
      link: "/my-listings",
      email: status === "hidden" ? "A listing was hidden" : undefined,
    });
    res.json({ listing });
  },
);

router.get("/reports", async (_req, res) => {
  const items = await Report.find()
    .sort({ createdAt: -1 })
    .limit(500)
    .populate("listingId", "title status")
    .populate("reporterId", "name email");
  res.json({ items });
});

router.patch(
  "/reports/:id",
  validate({
    params: idParams,
    body: z.object({ status: z.enum(["open", "resolved", "dismissed"]) }),
  }),
  async (req, res) => {
    const report = await Report.findByIdAndUpdate(
      req.valid.params.id,
      { status: req.valid.body.status },
      { new: true },
    );
    if (!report) throw new HttpError(404, "Report not found");
    res.json({ report });
  },
);

module.exports = router;
