import mongoose, { Schema, type HydratedDocument } from "mongoose";

export const PAYMENT_STATUSES = ["initiated", "completed", "failed"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IPayment {
  bookingId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  landlordId: mongoose.Types.ObjectId;
  amount: number;
  providerRef: string;
  transactionId?: string;
  status: PaymentStatus;
  paidAt?: Date;
  mockStatus?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentDocument = HydratedDocument<IPayment>;

const paymentSchema = new Schema<IPayment>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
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
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    providerRef: {
      type: String,
      required: true,
      unique: true,
    },
    transactionId: String,
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "initiated",
      index: true,
    },
    paidAt: Date,
    mockStatus: String,
  },
  { timestamps: true },
);

paymentSchema.index({ bookingId: 1, createdAt: -1 });

const Payment = mongoose.model<IPayment>("Payment", paymentSchema);

export default Payment;
