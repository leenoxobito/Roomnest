import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";
import Booking from "../models/Booking";
import Payment from "../models/Payment";
import { initiate, lookup, isMock } from "../services/khalti.service";
import { applyPaymentResult } from "../services/booking.service";

// GET /api/payments/config
export const getPaymentConfig = catchAsync(async (_req, res) => {
  res.json({ mock: isMock() });
});

// GET /api/payments
export const getPayments = catchAsync(async (req, res) => {
  const user = req.user!;

  const filter =
    user.role === "student"
      ? { studentId: user._id }
      : { landlordId: user._id };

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

// POST /api/payments/khalti/initiate
export const initiatePayment = catchAsync(async (req, res) => {
  const { bookingId } = req.body;

  if (
    typeof bookingId !== "string" ||
    !mongoose.Types.ObjectId.isValid(bookingId)
  ) {
    throw new AppError("Invalid booking ID", 400);
  }

  const booking = await Booking.findOne({
    _id: bookingId,
    studentId: req.user!._id,
  }).populate("listingId", "title");

  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  if (
    !["accepted", "payment_pending", "payment_failed"].includes(booking.status)
  ) {
    throw new AppError("Only accepted bookings can be paid", 409);
  }

  const listing = booking.listingId as unknown as {
    _id: mongoose.Types.ObjectId;
    title: string;
  };

  const result = await initiate({
    amount: booking.deposit,
    orderId: String(booking._id),
    orderName: `Deposit: ${listing.title}`.slice(0, 100),
    customer: {
      name: req.user!.name,
      email: req.user!.email,
      phone: req.user!.phone || undefined,
    },
  });

  await Payment.updateMany(
    { bookingId: booking._id, status: "initiated" },
    { $set: { status: "failed" } },
  );

  await Payment.create({
    bookingId: booking._id,
    studentId: req.user!._id,
    landlordId: booking.landlordId,
    amount: booking.deposit,
    providerRef: result.pidx,
  });

  booking.status = "payment_pending";
  await booking.save();

  res.json({
    paymentUrl: result.payment_url,
    pidx: result.pidx,
  });
});

// POST /api/payments/khalti/verify
export const verifyPayment = catchAsync(async (req, res) => {
  const { pidx } = req.body;

  if (typeof pidx !== "string" || !pidx.trim() || pidx.length > 100) {
    throw new AppError("Invalid payment reference", 400);
  }

  const payment = await Payment.findOne({
    providerRef: pidx,
    studentId: req.user!._id,
  });

  if (!payment) {
    throw new AppError("Payment not found", 404);
  }

  const result =
    payment.status === "completed" ? null : await lookup(payment.providerRef);

  const { payment: updatedPayment, booking } = result
    ? await applyPaymentResult(payment._id, result)
    : {
        payment,
        booking: await Booking.findById(payment.bookingId),
      };

  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  res.json({
    paymentStatus: updatedPayment.status,
    bookingStatus: booking.status,
    bookingId: booking._id,
  });
});

// POST /api/payments/mock/complete
export const completeMockPayment = catchAsync(async (req, res) => {
  if (!isMock()) {
    throw new AppError("Route not found", 404);
  }

  const { pidx, outcome } = req.body;

  if (
    typeof pidx !== "string" ||
    !["Completed", "User canceled"].includes(outcome)
  ) {
    throw new AppError("Invalid mock payment details", 400);
  }

  const payment = await Payment.findOneAndUpdate(
    {
      providerRef: pidx,
      studentId: req.user!._id,
      status: "initiated",
    },
    { $set: { mockStatus: outcome } },
    { new: true },
  );

  if (!payment) {
    throw new AppError("Payment not found", 404);
  }

  res.json({ amount: payment.amount });
});

// GET /api/payments/mock/:pidx
export const getMockPayment = catchAsync(async (req, res) => {
  if (!isMock()) {
    throw new AppError("Route not found", 404);
  }

  const pidx = req.params.pidx;

  if (typeof pidx !== "string") {
    throw new AppError("Invalid payment reference", 400);
  }

  const payment = await Payment.findOne({
    providerRef: pidx,
    studentId: req.user!._id,
  }).populate({
    path: "bookingId",
    select: "listingId",
    populate: { path: "listingId", select: "title" },
  });

  if (!payment) {
    throw new AppError("Payment not found", 404);
  }

  const booking = payment.bookingId as unknown as {
    listingId: { title: string };
  };

  res.json({
    amount: payment.amount,
    status: payment.status,
    title: booking.listingId.title,
  });
});
