const express = require("express");
const { z } = require("zod");
const { Booking, Payment } = require("../models");
const { HttpError, auth, requireRole, validate } = require("../middleware");
const khalti = require("../services/khalti");
const { applyPaymentResult } = require("../services/bookings");
const { objectId } = require("./listings");

const router = express.Router();
router.use(auth);

router.get("/config", (_req, res) => res.json({ mock: khalti.isMock() }));

// Landlord payment view / student payment history.
router.get("/", requireRole("student", "landlord"), async (req, res) => {
  const filter =
    req.user.role === "student"
      ? { studentId: req.user._id }
      : { landlordId: req.user._id };
  const items = await Payment.find(filter)
    .sort({ createdAt: -1 })
    .select("-mockStatus")
    .populate({
      path: "bookingId",
      select: "moveIn months status listingId",
      populate: { path: "listingId", select: "title" },
    })
    .populate("studentId", "name");
  res.json({ items });
});

router.post(
  "/khalti/initiate",
  requireRole("student"),
  validate({ body: z.object({ bookingId: objectId }) }),
  async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.valid.body.bookingId,
      studentId: req.user._id,
    }).populate("listingId", "title");
    if (!booking) throw new HttpError(404, "Booking not found");
    if (
      !["accepted", "payment_pending", "payment_failed"].includes(
        booking.status,
      )
    ) {
      throw new HttpError(409, "Only accepted bookings can be paid");
    }
    const result = await khalti.initiate({
      amount: booking.deposit,
      orderId: String(booking._id),
      orderName: `Deposit: ${booking.listingId.title}`.slice(0, 100),
      customer: {
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || undefined,
      },
    });
    // Earlier unfinished attempts are superseded by this one.
    await Payment.updateMany(
      { bookingId: booking._id, status: "initiated" },
      { status: "failed" },
    );
    await Payment.create({
      bookingId: booking._id,
      studentId: req.user._id,
      landlordId: booking.landlordId,
      amount: booking.deposit,
      providerRef: result.pidx,
    });
    booking.status = "payment_pending";
    await booking.save();
    res.json({ paymentUrl: result.payment_url, pidx: result.pidx });
  },
);

// Called by the client after Khalti redirects back. The server looks the payment up itself;
// nothing the browser reports about the payment outcome is trusted.
router.post(
  "/khalti/verify",
  requireRole("student"),
  validate({ body: z.object({ pidx: z.string().min(1).max(100) }) }),
  async (req, res) => {
    const payment = await Payment.findOne({
      providerRef: req.valid.body.pidx,
      studentId: req.user._id,
    });
    if (!payment) throw new HttpError(404, "Payment not found");
    const result =
      payment.status === "completed"
        ? null
        : await khalti.lookup(payment.providerRef);
    const { payment: p, booking } = result
      ? await applyPaymentResult(payment._id, result)
      : { payment, booking: await Booking.findById(payment.bookingId) };
    res.json({
      paymentStatus: p.status,
      bookingStatus: booking.status,
      bookingId: booking._id,
    });
  },
);

// Local stand-in for Khalti's hosted checkout; only active when no Khalti key is configured.
router.post(
  "/mock/complete",
  requireRole("student"),
  validate({
    body: z.object({
      pidx: z.string().min(1),
      outcome: z.enum(["Completed", "User canceled"]),
    }),
  }),
  async (req, res) => {
    if (!khalti.isMock()) throw new HttpError(404, "Route not found");
    const payment = await Payment.findOneAndUpdate(
      {
        providerRef: req.valid.body.pidx,
        studentId: req.user._id,
        status: "initiated",
      },
      { mockStatus: req.valid.body.outcome },
      { new: true },
    );
    if (!payment) throw new HttpError(404, "Payment not found");
    res.json({ amount: payment.amount });
  },
);

router.get("/mock/:pidx", requireRole("student"), async (req, res) => {
  if (!khalti.isMock()) throw new HttpError(404, "Route not found");
  const payment = await Payment.findOne({
    providerRef: String(req.params.pidx),
    studentId: req.user._id,
  }).populate({
    path: "bookingId",
    select: "listingId",
    populate: { path: "listingId", select: "title" },
  });
  if (!payment) throw new HttpError(404, "Payment not found");
  res.json({
    amount: payment.amount,
    status: payment.status,
    title: payment.bookingId.listingId.title,
  });
});

module.exports = router;
