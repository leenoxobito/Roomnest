import User, { type UserDocument, type UserRole } from "../models/User";
import AppError from "../utils/AppError";
import config from "../config/env";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  randomToken,
  hashToken,
} from "../utils/tokens";
import { sendEmail } from "../utils/email";
import {
  verifyEmailTemplate,
  resetPasswordTemplate,
} from "../utils/emailTemplates";
import type { RegisterInput, LoginInput } from "../validators/auth.validators";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_SESSIONS = 5;

const devLog = (label: string, link: string): void => {
  if (config.nodeEnv === "development") console.log(`[dev] ${label}: ${link}`);
};

async function sendVerification(user: UserDocument): Promise<void> {
  const token = randomToken();
  user.emailVerification = {
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + DAY),
  };
  await user.save();
  const link = `${config.clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  devLog("Verify link", link);
  await sendEmail({
    to: user.email,
    subject: "Verify your RoomNest account",
    html: verifyEmailTemplate(user.name, link),
  });
}

async function issueTokens(user: UserDocument, rememberMe = false) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, rememberMe);

  user.refreshTokens.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + (rememberMe ? 30 : 1) * DAY),
  });

  user.refreshTokens = user.refreshTokens.slice(-MAX_SESSIONS);

  await user.save();

  const publicUser = {
    _id: user.id,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    isVerified: user.isVerified,
    landlordApproved: user.isApproved,
    status: user.status,
    createdAt: user.createdAt,
  };

  return { user: publicUser, accessToken, refreshToken };
}

export async function register(input: RegisterInput): Promise<UserDocument> {
  if (await User.findOne({ email: input.email })) {
    throw new AppError("Email already registered", 409);
  }

  const role: UserRole = input.role;

  const user = await User.create({
    name: input.name,
    email: input.email,
    role,
    passwordHash: await User.hashPassword(input.password),
    isApproved: role !== "landlord",
    ...(role === "landlord" ? { landlordApprovalStatus: "pending" } : {}),
  });

  if (config.requireEmailVerification) {
    await sendVerification(user);
  } else {
    user.isVerified = true;
    user.emailVerification = undefined;
    await user.save();
  }

  return user;
}

export async function verifyEmail(token: string): Promise<void> {
  const user = await User.findOne({
    "emailVerification.tokenHash": hashToken(token),
    "emailVerification.expiresAt": { $gt: new Date() },
  });
  if (!user)
    throw new AppError("Verification link is invalid or has expired", 400);
  user.isVerified = true;
  user.emailVerification = undefined;
  await user.save();
}

export async function resendVerification(email: string): Promise<void> {
  const user = await User.findOne({ email });
  if (user && !user.isVerified) await sendVerification(user);
}

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email }).select(
    "+passwordHash",
  );
  if (!user || !(await user.comparePassword(input.password))) {
    throw new AppError("Invalid email or password", 401);
  }
  if (config.requireEmailVerification && !user.isVerified) {
    throw new AppError("Please verify your email first", 403);
  }

  if (user.status === "suspended") {
    throw new AppError("Your account has been suspended", 403);
  }

  return issueTokens(user, input.rememberMe ?? false);
}

export async function refresh(oldToken?: string) {
  if (!oldToken) {
    throw new AppError("Please log in again", 401);
  }

  let payload;

  try {
    payload = verifyRefreshToken(oldToken);
  } catch {
    throw new AppError("Please log in again", 401);
  }

  const user = await User.findById(payload.id);

  if (user?.status === "suspended") {
    user.refreshTokens = [];
    await user.save();

    throw new AppError("Your account has been suspended", 403);
  }

  const tokenHash = hashToken(oldToken);

  const known = user?.refreshTokens.some(
    (token) => token.tokenHash === tokenHash,
  );

  if (!user || !known) {
    if (user) {
      user.refreshTokens = [];
      await user.save();
    }

    throw new AppError("Please log in again", 401);
  }

  user.refreshTokens = user.refreshTokens.filter(
    (token) => token.tokenHash !== tokenHash,
  );

  return issueTokens(user, payload.rememberMe);
}

export async function logout(
  userId: string,
  refreshToken?: string,
): Promise<void> {
  if (!refreshToken) return;
  await User.updateOne(
    { _id: userId },
    { $pull: { refreshTokens: { tokenHash: hashToken(refreshToken) } } },
  );
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await User.findOne({ email });
  if (!user) return;

  const token = randomToken();
  user.passwordReset = {
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + HOUR),
  };
  await user.save();

  const link = `${config.clientUrl}/reset-password/${token}`;
  devLog("Reset link", link);
  await sendEmail({
    to: user.email,
    subject: "Reset your RoomNest password",
    html: resetPasswordTemplate(user.name, link),
  });
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<void> {
  const user = await User.findOne({
    "passwordReset.tokenHash": hashToken(token),
    "passwordReset.expiresAt": { $gt: new Date() },
  });
  if (!user) throw new AppError("Reset link is invalid or has expired", 400);

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordReset = undefined;
  user.refreshTokens = [];
  await user.save();
}

export type FirebaseLoginInput = {
  firebaseUid: string;
  email: string;
  name: string;
  photoURL?: string;
  provider: "google" | "facebook";
};

export async function loginWithFirebase(input: FirebaseLoginInput) {
  const email = input.email.trim().toLowerCase();

  // First, look for an existing account using this Firebase UID.
  let user = await User.findOne({
    firebaseUid: input.firebaseUid,
  });

  if (user) {
    // A Firebase UID must not silently switch providers.
    if (user.authProvider !== input.provider) {
      throw new AppError("Authentication provider mismatch", 403);
    }

    return issueTokens(user, false);
  }

  // Do not silently link a social account to an existing password account.
  const existingEmail = await User.findOne({ email });

  if (existingEmail) {
    throw new AppError(
      "An account already exists with this email. Log in using your existing method first.",
      409,
    );
  }

  try {
    user = await User.create({
      name: input.name.trim() || email.split("@")[0],
      email,
      firebaseUid: input.firebaseUid,
      authProvider: input.provider,
      role: "student",
      isVerified: true,
      isApproved: true,
      ...(input.photoURL ? { avatar: { url: input.photoURL } } : {}),
    });
  } catch (error: unknown) {
    // Handle simultaneous registration attempts or duplicate email/UID.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError(
        "An account with this email or Firebase identity already exists. Please try logging in again.",
        409,
      );
    }

    throw error;
  }

  return issueTokens(user, false);
}
