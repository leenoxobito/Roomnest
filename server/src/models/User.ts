import mongoose, { Schema, Model, HydratedDocument } from "mongoose";
import bcrypt from "bcrypt";

export type UserRole = "student" | "landlord" | "admin";
export type AuthProvider = "password" | "google" | "facebook";
export type LandlordApprovalStatus = "pending" | "approved" | "rejected";

type TokenRecord = {
  tokenHash: string;
  expiresAt: Date;
};

export interface IUser {
  name: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  authProvider: AuthProvider;
  firebaseUid?: string;
  isVerified: boolean;
  isApproved: boolean;
  status: "active" | "suspended";
  phone?: string;
  avatar?: {
    url?: string;
    publicId?: string;
  };
  emailVerification?: TokenRecord;
  passwordReset?: TokenRecord;
  refreshTokens: TokenRecord[];
  createdAt: Date;
  updatedAt: Date;
  landlordApprovalStatus?: LandlordApprovalStatus;
  rejectionReason?: string;
}

export interface UserMethods {
  comparePassword(plain: string): Promise<boolean>;
}

export interface UserModel extends Model<IUser, {}, UserMethods> {
  hashPassword(plain: string): Promise<string>;
}

export type UserDocument = HydratedDocument<IUser, UserMethods>;

const tokenSchema = new Schema<TokenRecord>(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser, UserModel, UserMethods>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    passwordHash: {
      type: String,
      required: false,
      select: false,
    },

    role: {
      type: String,
      enum: ["student", "landlord", "admin"],
      default: "student",
    },

    authProvider: {
      type: String,
      enum: ["password", "google", "facebook"],
      default: "password",
      required: true,
    },

    firebaseUid: {
      type: String,
      sparse: true,
      unique: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isApproved: {
      type: Boolean,
      default: false,
    },
    landlordApprovalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: false,
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },

    phone: String,

    avatar: {
      url: String,
      publicId: String,
    },

    emailVerification: tokenSchema,
    passwordReset: tokenSchema,

    refreshTokens: {
      type: [tokenSchema],
      default: [],
    },
  },
  { timestamps: true },
);

userSchema.static("hashPassword", (plain: string) => bcrypt.hash(plain, 12));

userSchema.method(
  "comparePassword",
  function (plain: string): Promise<boolean> {
    if (!this.passwordHash) {
      return Promise.resolve(false);
    }

    return bcrypt.compare(plain, this.passwordHash);
  },
);

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const out = ret as unknown as Record<string, unknown>;

    delete out.passwordHash;
    delete out.firebaseUid;
    delete out.emailVerification;
    delete out.passwordReset;
    delete out.refreshTokens;
    delete out.__v;

    return out;
  },
});

const User = mongoose.model<IUser, UserModel>("User", userSchema);

export default User;
