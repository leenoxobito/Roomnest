// Reviews, notifications and the landlord dashboard summary.
const express = require("express");
const { z } = require("zod");
const {
  Booking,
  Listing,
  Notification,
  Payment,
  Review,
} = require("../models");
const { HttpError, auth, requireRole, validate } = require("../middleware");
const { tx, notify } = require("../services/notify");
const { completeFinishedStays } = require("../services/bookings");
const { objectId } = require("./listings");

const reviews = express.Router();
reviews.post(
  "/",
  auth,
  requireRole("student"),
  validate({
    body: z.object({
      bookingId: objectId,
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().max(1000).default(""),
    }),
  }),
  async (req, res) => {
    await completeFinishedStays();
    const { bookingId, rating, comment } = req.valid.body;
    const review = await tx(async (session) => {
      const booking = await Booking.findOne({
        _id: bookingId,
        studentId: req.user._id,
      }).session(session);
      if (!booking) throw new HttpError(404, "Booking not found");
      if (booking.status !== "completed")
        throw new HttpError(409, "You can review a stay once it is completed");
      if (booking.reviewed)
        throw new HttpError(409, "You already reviewed this stay");
      const [created] = await Review.create(
        [
          {
            bookingId,
            studentId: req.user._id,
            listingId: booking.listingId,
            rating,
            comment,
          },
        ],
        { session },
      );
      booking.reviewed = true;
      await booking.save({ session });
      const listing = await Listing.findById(booking.listingId).session(
        session,
      );
      listing.ratingAvg =
        (listing.ratingAvg * listing.ratingCount + rating) /
        (listing.ratingCount + 1);
      listing.ratingCount += 1;
      await listing.save({ session });
      await notify(listing.landlordId, {
        type: "review_added",
        message: `${req.user.name} left a ${rating}-star review on "${listing.title}".`,
        link: `/listings/${listing._id}`,
        session,
      });
      return created;
    });
    res.status(201).json({ review });
  },
);

const notifications = express.Router();
notifications.use(auth);
notifications.get("/", async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);
  res.json({ items, unread });
});
notifications.post("/read-all", async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { isRead: true },
  );
  res.json({ ok: true });
});
notifications.post(
  "/:id/read",
  validate({ params: z.object({ id: objectId }) }),
  async (req, res) => {
    await Notification.updateOne(
      { _id: req.valid.params.id, userId: req.user._id },
      { isRead: true },
    );
    res.json({ ok: true });
  },
);

// Landlord dashboard: listing/booking counts, revenue from verified deposits, occupancy and 6-month series.
const landlord = express.Router();
landlord.get("/stats", auth, requireRole("landlord"), async (req, res) => {
  await completeFinishedStays();
  const me = req.user._id;
  const now = new Date();
  const monthStart = (offset) =>
    new Date(now.getFullYear(), now.getMonth() + offset, 1);

  const [listings, pending, payments, bookings, occupied] = await Promise.all([
    Listing.find({ landlordId: me }, "status createdAt").lean(),
    Booking.countDocuments({ landlordId: me, status: "requested" }),
    Payment.find(
      { landlordId: me, status: "completed", paidAt: { $gte: monthStart(-5) } },
      "amount paidAt",
    ).lean(),
    Booking.find(
      { landlordId: me, createdAt: { $gte: monthStart(-5) } },
      "createdAt",
    ).lean(),
    Booking.distinct("listingId", {
      landlordId: me,
      status: { $in: ["confirmed", "completed"] },
      moveIn: { $lte: now },
      endDate: { $gt: now },
    }),
  ]);

  const months = Array.from({ length: 6 }, (_, i) => monthStart(i - 5));
  const bucket = (date) => months.findLastIndex((m) => date >= m);
  const revenue = months.map(() => 0);
  const bookingCounts = months.map(() => 0);
  payments.forEach((p) => (revenue[bucket(p.paidAt)] += p.amount));
  bookings.forEach((b) => (bookingCounts[bucket(b.createdAt)] += 1));

  const active = listings.filter((l) => l.status === "published").length;
  const newThisMonth = listings.filter(
    (l) => l.createdAt >= monthStart(0),
  ).length;
  const [prevRevenue, thisRevenue] = revenue.slice(-2);
  res.json({
    activeListings: active,
    newListingsThisMonth: newThisMonth,
    pendingRequests: pending,
    revenueThisMonth: thisRevenue,
    revenueChangePct: prevRevenue
      ? Math.round(((thisRevenue - prevRevenue) / prevRevenue) * 100)
      : null,
    occupancyPct: active ? Math.round((occupied.length / active) * 100) : 0,
    series: months.map((m, i) => ({
      month: m.toLocaleString("en-US", { month: "short" }),
      revenue: revenue[i],
      bookings: bookingCounts[i],
    })),
  });
});

module.exports = { reviews, notifications, landlord };
