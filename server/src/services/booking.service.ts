import mongoose from "mongoose";
import Booking, { type IBooking, type BookingStatus } from "../models/Booking";
import Listing from "../models/Listing";
import Payment from "../models/Payment";
import type { UserDocument } from "../models/User";
import AppError from "../utils/AppError";
import runInTransaction from "../utils/transaction";
import notify from "../utils/notify";

export const HOLDING_STATUSES = [
  "accepted",
  "payment_pending",
  "payment_failed",
  "confirmed",
] as const;

const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
};

const formatDate = (date: Date): string =>
  date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const overlaps = async (
  listingId: mongoose.Types.ObjectId,
  moveIn: Date,
  endDate: Date,
  statuses: readonly BookingStatus[],
  session?: mongoose.ClientSession,
  excludeId?: mongoose.Types.ObjectId,
) => {
  return Booking.findOne({
    listingId,
    status: { $in: [...statuses] },
    moveIn: { $lt: endDate },
    endDate: { $gt: moveIn },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).session(session ?? null);
};

const lockListing = async (
  listingId: mongoose.Types.ObjectId,
  session: mongoose.ClientSession,
) => {
  await Listing.updateOne(
    { _id: listingId },
    { $inc: { lockVersion: 1 } },
    { session },
  );
};

export const createBooking = async (
  student: UserDocument,
  input: {
    listingId: string;
    moveIn: Date;
    months: number;
    note: string;
  },
) => {
  const listing = await Listing.findById(input.listingId);

  if (!listing || listing.status !== "published") {
    throw new AppError("Listing not found", 404);
  }

  if (listing.landlordId.equals(student._id)) {
    throw new AppError("You cannot book your own listing", 403);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (input.moveIn < today) {
    throw new AppError("Move-in date cannot be in the past", 400);
  }

  const endDate = addMonths(input.moveIn, input.months);

  const duplicate = await Booking.exists({
    studentId: student._id,
    listingId: input.listingId,
    status: {
      $in: ["requested", ...HOLDING_STATUSES],
    },
  });

  if (duplicate) {
    throw new AppError("You already have an active booking for this room", 409);
  }

  if (await overlaps(listing._id, input.moveIn, endDate, HOLDING_STATUSES)) {
    throw new AppError(
      "This room has already been booked for those dates",
      409,
    );
  }

  return runInTransaction(async (session) => {
    const [booking] = await Booking.create(
      [
        {
          studentId: student._id,
          landlordId: listing.landlordId,
          listingId: listing._id,
          moveIn: input.moveIn,
          months: input.months,
          endDate,
          deposit: listing.deposit,
          note: input.note,
        },
      ],
      { session },
    );

    await notify({
      userId: listing.landlordId,
      type: "booking_requested",
      message: `${student.name} requested "${listing.title}" from ${formatDate(input.moveIn)} for ${input.months} month(s).`,
      link: "/requests",
      session,
    });

    return booking;
  });
};

export const cancelBooking = async (
  student: UserDocument,
  bookingId: string,
) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      studentId: student._id,
    }).session(session);

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    const cancellable = [
      "requested",
      "accepted",
      "payment_pending",
      "payment_failed",
    ];

    if (!cancellable.includes(booking.status)) {
      throw new AppError(
        `A ${booking.status} booking cannot be cancelled`,
        409,
      );
    }

    booking.status = "cancelled";
    await booking.save({ session });

    await Payment.updateMany(
      { bookingId, status: "initiated" },
      { $set: { status: "failed" } },
      { session },
    );

    await notify({
      userId: booking.landlordId,
      type: "booking_cancelled",
      message: `${student.name} cancelled their booking request.`,
      link: "/requests",
      session,
    });

    return booking;
  });
};

export const decideBooking = async (
  landlord: UserDocument,
  bookingId: string,
  decision: "accept" | "decline",
) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      landlordId: landlord._id,
    }).session(session);

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    if (booking.status !== "requested") {
      throw new AppError(`Booking is already ${booking.status}`, 409);
    }

    const listing = await Listing.findById(booking.listingId).session(session);

    if (!listing) {
      throw new AppError("Listing not found", 404);
    }

    if (decision === "accept") {
      await lockListing(listing._id, session);

      const clash = await overlaps(
        listing._id,
        booking.moveIn,
        booking.endDate,
        HOLDING_STATUSES,
        session,
        booking._id,
      );

      if (clash) {
        throw new AppError(
          "These dates overlap another accepted or confirmed booking",
          409,
        );
      }

      booking.status = "accepted";
    } else {
      booking.status = "declined";
    }

    await booking.save({ session });

    await notify({
      userId: booking.studentId,
      type: `booking_${booking.status}`,
      message:
        decision === "accept"
          ? `Your request for "${listing.title}" was accepted. Pay the NPR ${booking.deposit.toLocaleString("en-US")} deposit to confirm it.`
          : `Your request for "${listing.title}" was declined.`,
      link: "/bookings",
      session,
    });

    return booking;
  });
};

type PaymentResult = {
  status: string;
  total_amount: number;
  transaction_id: string | null;
};

export const applyPaymentResult = async (
  paymentId: mongoose.Types.ObjectId,
  result: PaymentResult,
) => {
  return runInTransaction(async (session) => {
    const payment = await Payment.findById(paymentId).session(session);

    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    const booking = await Booking.findById(payment.bookingId).session(session);

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    if (payment.status === "completed") {
      return { payment, booking };
    }

    const listing = await Listing.findById(booking.listingId).session(session);

    if (!listing) {
      throw new AppError("Listing not found", 404);
    }

    const paidInFull = result.total_amount === Math.round(payment.amount * 100);

    if (result.status === "Completed" && paidInFull) {
      await lockListing(listing._id, session);

      const clash = await overlaps(
        listing._id,
        booking.moveIn,
        booking.endDate,
        ["confirmed"],
        session,
        booking._id,
      );

      if (clash) {
        throw new AppError(
          "Room was confirmed for another booking; contact support for a refund",
          409,
        );
      }

      payment.status = "completed";
      payment.transactionId = result.transaction_id ?? undefined;
      payment.paidAt = new Date();

      booking.status = "confirmed";

      await notify({
        userId: booking.studentId,
        type: "booking_confirmed",
        message: `Deposit received. Your booking for "${listing.title}" is confirmed.`,
        link: "/bookings",
        session,
      });

      await notify({
        userId: booking.landlordId,
        type: "payment_received",
        message: `Deposit of NPR ${payment.amount.toLocaleString("en-US")} received for "${listing.title}".`,
        link: "/requests",
        session,
      });
    } else if (["Pending", "Initiated"].includes(result.status)) {
      return { payment, booking };
    } else {
      payment.status = "failed";

      if (booking.status === "payment_pending") {
        booking.status = "payment_failed";
      }

      await notify({
        userId: booking.studentId,
        type: "payment_failed",
        message: `Payment for "${listing.title}" was not completed (${result.status}). You can retry or cancel.`,
        link: "/bookings",
        session,
      });
    }

    await payment.save({ session });
    await booking.save({ session });

    return { payment, booking };
  });
};

export const completeFinishedStays = async () =>
  Booking.updateMany(
    {
      status: "confirmed",
      endDate: { $lt: new Date() },
    },
    {
      $set: { status: "completed" },
    },
  );
