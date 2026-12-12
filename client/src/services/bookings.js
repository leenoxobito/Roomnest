const { Booking, Listing, Payment } = require("../models");
const { HttpError } = require("../middleware");
const { notify, tx } = require("./notify");

// Statuses that reserve the room's dates. payment_failed still holds them: the student may retry.
const HOLDING = ["accepted", "payment_pending", "payment_failed", "confirmed"];

function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

const overlaps = ({
  listingId,
  moveIn,
  endDate,
  excludeId,
  statuses,
  session,
}) =>
  Booking.exists({
    listingId,
    status: { $in: statuses },
    moveIn: { $lt: endDate },
    endDate: { $gt: moveIn },
    ...(excludeId && { _id: { $ne: excludeId } }),
  }).session(session || null);

// Writing the listing inside the transaction makes concurrent transactions on the same
// listing write-conflict, so one retries and sees the other's committed booking.
const lockListing = (listingId, session) =>
  Listing.updateOne(
    { _id: listingId },
    { $inc: { lockVersion: 1 } },
    { session },
  );

const fmt = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

async function createBooking(student, { listingId, moveIn, months, note }) {
  const listing = await Listing.findById(listingId);
  if (!listing || listing.status !== "published")
    throw new HttpError(404, "Listing not found");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (moveIn < today)
    throw new HttpError(400, "Move-in date cannot be in the past");
  const endDate = addMonths(moveIn, months);

  const duplicate = await Booking.exists({
    studentId: student._id,
    listingId,
    status: { $in: ["requested", ...HOLDING] },
  });
  if (duplicate)
    throw new HttpError(
      409,
      "You already have an active booking for this room",
    );
  if (await overlaps({ listingId, moveIn, endDate, statuses: ["confirmed"] })) {
    throw new HttpError(409, "The room is already booked for those dates");
  }

  return tx(async (session) => {
    const [booking] = await Booking.create(
      [
        {
          studentId: student._id,
          landlordId: listing.landlordId,
          listingId,
          moveIn,
          months,
          endDate,
          deposit: listing.deposit,
          note,
        },
      ],
      { session },
    );
    await notify(listing.landlordId, {
      type: "booking_requested",
      message: `${student.name} requested "${listing.title}" from ${fmt(moveIn)} for ${months} month(s).`,
      link: "/requests",
      email: "New booking request",
      session,
    });
    return booking;
  });
}

async function cancelBooking(student, bookingId) {
  return tx(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      studentId: student._id,
    }).session(session);
    if (!booking) throw new HttpError(404, "Booking not found");
    if (
      !["requested", "accepted", "payment_pending", "payment_failed"].includes(
        booking.status,
      )
    ) {
      throw new HttpError(
        409,
        `A ${booking.status} booking cannot be cancelled`,
      );
    }
    booking.status = "cancelled";
    await booking.save({ session });
    await Payment.updateMany(
      { bookingId, status: "initiated" },
      { status: "failed" },
      { session },
    );
    await notify(booking.landlordId, {
      type: "booking_cancelled",
      message: `${student.name} cancelled their booking request.`,
      link: "/requests",
      email: "Booking cancelled",
      session,
    });
    return booking;
  });
}

async function decideBooking(landlord, bookingId, decision) {
  return tx(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      landlordId: landlord._id,
    })
      .populate("listingId", "title")
      .session(session);
    if (!booking) throw new HttpError(404, "Booking not found");
    if (booking.status !== "requested")
      throw new HttpError(409, `Booking is already ${booking.status}`);
    const title = booking.listingId.title;

    if (decision === "accept") {
      await lockListing(booking.listingId._id, session);
      const clash = await overlaps({
        listingId: booking.listingId._id,
        moveIn: booking.moveIn,
        endDate: booking.endDate,
        excludeId: booking._id,
        statuses: HOLDING,
        session,
      });
      if (clash)
        throw new HttpError(
          409,
          "These dates overlap another accepted or confirmed booking",
        );
      booking.status = "accepted";
    } else {
      booking.status = "declined";
    }
    await booking.save({ session });
    await notify(booking.studentId, {
      type: `booking_${booking.status}`,
      message:
        decision === "accept"
          ? `Your request for "${title}" was accepted. Pay the NPR ${booking.deposit.toLocaleString("en-US")} deposit to confirm it.`
          : `Your request for "${title}" was declined.`,
      link: "/bookings",
      email:
        decision === "accept"
          ? "Your booking request was accepted"
          : "Your booking request was declined",
      session,
    });
    booking.listingId = booking.listingId._id;
    return booking;
  });
}

// Applies a verified Khalti lookup to the payment and its booking.
async function applyPaymentResult(paymentId, result) {
  return tx(async (session) => {
    const payment = await Payment.findById(paymentId).session(session);
    const booking = await Booking.findById(payment.bookingId)
      .populate("listingId", "title")
      .session(session);
    if (payment.status === "completed") return { payment, booking };
    const title = booking.listingId.title;
    const paidInFull = result.total_amount === Math.round(payment.amount * 100);

    if (result.status === "Completed" && paidInFull) {
      await lockListing(booking.listingId._id, session);
      const clash = await overlaps({
        listingId: booking.listingId._id,
        moveIn: booking.moveIn,
        endDate: booking.endDate,
        excludeId: booking._id,
        statuses: ["confirmed"],
        session,
      });
      if (clash)
        throw new HttpError(
          409,
          "Room was confirmed for another booking; contact support for a refund",
        );
      payment.status = "completed";
      payment.transactionId = result.transaction_id;
      payment.paidAt = new Date();
      booking.status = "confirmed";
      await notify(booking.studentId, {
        type: "booking_confirmed",
        message: `Deposit received. Your booking for "${title}" is confirmed.`,
        link: "/bookings",
        email: "Booking confirmed",
        session,
      });
      await notify(booking.landlordId, {
        type: "payment_received",
        message: `Deposit of NPR ${payment.amount.toLocaleString("en-US")} received for "${title}".`,
        link: "/requests",
        email: "Deposit received",
        session,
      });
    } else if (["Pending", "Initiated"].includes(result.status)) {
      return { payment, booking };
    } else {
      payment.status = "failed";
      if (booking.status === "payment_pending")
        booking.status = "payment_failed";
      await notify(booking.studentId, {
        type: "payment_failed",
        message: `Payment for "${title}" was not completed (${result.status}). You can retry or cancel.`,
        link: "/bookings",
        session,
      });
    }
    await payment.save({ session });
    await booking.save({ session });
    return { payment, booking };
  });
}

// Confirmed stays whose end date has passed become completed (and reviewable).
const completeFinishedStays = () =>
  Booking.updateMany(
    { status: "confirmed", endDate: { $lt: new Date() } },
    { status: "completed" },
  );

module.exports = {
  HOLDING,
  addMonths,
  createBooking,
  cancelBooking,
  decideBooking,
  applyPaymentResult,
  completeFinishedStays,
};
