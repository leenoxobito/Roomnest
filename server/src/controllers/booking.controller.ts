import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";
import Booking, { BOOKING_STATUSES } from "../models/Booking";
import Payment from "../models/Payment";
import {
  createBooking,
  cancelBooking,
  decideBooking,
  completeFinishedStays,
} from "../services/booking.service";

export const createBookingHandler = catchAsync(async (req, res) => {
  const { listingId, moveIn, months, note } = req.body;

  const booking = await createBooking(req.user!, {
    listingId,
    moveIn: new Date(moveIn),
    months: Number(months),
    note: note || "",
  });

  res.status(201).json({ booking });
});

export const getBookings = catchAsync(async (req, res) => {
  await completeFinishedStays();

  const user = req.user!;
  const filter: Record<string, unknown> =
    user.role === "student"
      ? { studentId: user._id }
      : { landlordId: user._id };

  const status = req.query.status;

  if (typeof status === "string") {
    if (!(BOOKING_STATUSES as readonly string[]).includes(status)) {
      throw new AppError("Invalid booking status", 400);
    }
    filter.status = status;
  }

  const bookings = await Booking.find(filter)
    .sort({ createdAt: -1 })
    .populate("listingId", "title area city rent photos")
    .populate("studentId", "name email phone")
    .lean();

  const payments = await Payment.find({
    bookingId: { $in: bookings.map((booking) => booking._id) },
  })
    .sort({ createdAt: 1 })
    .lean();

  const latest = new Map(
    payments.map((payment) => [String(payment.bookingId), payment]),
  );

  res.json({
    items: bookings.map((booking) => ({
      ...booking,
      payment: latest.get(String(booking._id)) || null,
    })),
  });
});

export const cancelBookingHandler = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid booking ID", 400);
  }

  const booking = await cancelBooking(req.user!, id);

  res.json({ booking });
});

export const acceptBooking = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid booking ID", 400);
  }

  const booking = await decideBooking(req.user!, id, "accept");

  res.json({ booking });
});

export const declineBooking = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid booking ID", 400);
  }

  const booking = await decideBooking(req.user!, id, "decline");

  res.json({ booking });
});
