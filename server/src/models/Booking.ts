import mongoose, { Schema, type HydratedDocument } from "mongoose";

export const BOOKING_STATUSES = [
  "requested",
  "accepted",
  "payment_pending",
  "payment_failed",
  "confirmed",
  "completed",
  "declined",
  "cancelled",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface IBooking {
  studentId: mongoose.Types.ObjectId;
  landlordId: mongoose.Types.ObjectId;
  listingId: mongoose.Types.ObjectId;
  moveIn: Date;
  months: number;
  endDate: Date;
  deposit: number;
  note: string;
  status: BookingStatus;
  reviewed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type BookingDocument = HydratedDocument<IBooking>;

const bookingSchema = new Schema<IBooking>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    landlordId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    listingId: {
      type: Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
      index: true,
    },
    moveIn: {
      type: Date,
      required: true,
    },
    months: {
      type: Number,
      required: true,
      min: 1,
      max: 24,
    },
    endDate: {
      type: Date,
      required: true,
    },
    deposit: {
      type: Number,
      required: true,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "requested",
      index: true,
    },
    reviewed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

bookingSchema.index({ studentId: 1, createdAt: -1 });
bookingSchema.index({ landlordId: 1, createdAt: -1 });
bookingSchema.index({ listingId: 1, status: 1, moveIn: 1, endDate: 1 });

const Booking = mongoose.model<IBooking>("Booking", bookingSchema);

export default Booking;
