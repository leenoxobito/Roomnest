const express = require("express");
const { z } = require("zod");
const { Booking, Payment, BOOKING_STATUSES } = require("../models");
const { auth, requireRole, validate } = require("../middleware");
const svc = require("../services/bookings");
const { objectId } = require("./listings");

const router = express.Router();
router.use(auth);
const idParams = z.object({ id: objectId });

router.post(
  "/",
  requireRole("student"),
  validate({
    body: z.object({
      listingId: objectId,
      moveIn: z.coerce.date(),
      months: z.coerce.number().int().min(1).max(24),
      note: z.string().trim().max(500).default(""),
    }),
  }),
  async (req, res) => {
    res
      .status(201)
      .json({ booking: await svc.createBooking(req.user, req.valid.body) });
  },
);

// Students see their bookings; landlords see bookings on their listings. Each carries its latest payment.
router.get(
  "/",
  requireRole("student", "landlord"),
  validate({
    query: z.object({ status: z.enum(BOOKING_STATUSES).optional() }),
  }),
  async (req, res) => {
    await svc.completeFinishedStays();
    const filter =
      req.user.role === "student"
        ? { studentId: req.user._id }
        : { landlordId: req.user._id };
    if (req.valid.query.status) filter.status = req.valid.query.status;
    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .populate("listingId", "title area city rent photos")
      .populate("studentId", "name email phone")
      .lean();
    const payments = await Payment.find({
      bookingId: { $in: bookings.map((b) => b._id) },
    })
      .sort({ createdAt: 1 })
      .lean();
    const latest = new Map(payments.map((p) => [String(p.bookingId), p]));
    res.json({
      items: bookings.map((b) => ({
        ...b,
        payment: latest.get(String(b._id)) || null,
      })),
    });
  },
);

router.post(
  "/:id/cancel",
  requireRole("student"),
  validate({ params: idParams }),
  async (req, res) => {
    res.json({
      booking: await svc.cancelBooking(req.user, req.valid.params.id),
    });
  },
);

router.post(
  "/:id/accept",
  requireRole("landlord"),
  validate({ params: idParams }),
  async (req, res) => {
    res.json({
      booking: await svc.decideBooking(req.user, req.valid.params.id, "accept"),
    });
  },
);

router.post(
  "/:id/decline",
  requireRole("landlord"),
  validate({ params: idParams }),
  async (req, res) => {
    res.json({
      booking: await svc.decideBooking(
        req.user,
        req.valid.params.id,
        "decline",
      ),
    });
  },
);

module.exports = router;
