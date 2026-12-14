import mongoose, { Schema, type HydratedDocument } from "mongoose";

export const ROOM_TYPES = ["single", "shared", "studio", "appartment"] as const;

export type RoomType = (typeof ROOM_TYPES)[number];

export const LISTING_STATUSES = ["draft", "published", "hidden"] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

export interface IListing {
  landlordId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  rent: number;
  deposit: number;
  area: string;
  city: string;
  address: string;
  lat?: number;
  lng?: number;
  roomType: RoomType;
  beds: number;
  amenities: string[];
  photos: string[];
  photoPublicIds: string[];
  availableFrom?: Date;
  status: ListingStatus;
  hiddenReason?: string;
  ratingAvg: number;
  ratingCount: number;
  lockVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ListingDocument = HydratedDocument<IListing>;

const listingSchema = new Schema<IListing>(
  {
    landlordId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: "",
    },
    rent: {
      type: Number,
      required: true,
      min: 0,
      max: 1_000_000,
    },
    deposit: {
      type: Number,
      required: true,
      min: 0,
      max: 1_000_000,
    },
    area: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Kathmandu",
    },
    address: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    lat: {
      type: Number,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      min: -180,
      max: 180,
    },
    roomType: {
      type: String,
      enum: ROOM_TYPES,
      required: true,
    },
    beds: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
    },
    amenities: {
      type: [String],
      default: [],
    },
    photos: {
      type: [String],
      default: [],
    },
    photoPublicIds: {
      type: [String],
      default: [],
    },
    availableFrom: Date,
    status: {
      type: String,
      enum: LISTING_STATUSES,
      default: "draft",
      index: true,
    },
    hiddenReason: String,
    ratingAvg: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockVersion: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

listingSchema.index({ status: 1, createdAt: -1 });
listingSchema.index({ area: 1, roomType: 1, rent: 1 });

const Listing = mongoose.model<IListing>("Listing", listingSchema);

export default Listing;
