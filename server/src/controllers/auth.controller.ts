import type { Request, Response } from "express";
import * as authService from "../services/auth.service";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";
import { firebaseAdminAuth } from "./../config/firebase";
import config from "../config/env";

const getRefreshToken = (req: Request): string | undefined =>
  req.cookies?.refreshToken;

const setRefreshCookie = (res: Response, token: string, rememberMe = false) => {
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/api/auth",
    ...(rememberMe ? { maxAge: 30 * 24 * 60 * 60 * 1000 } : {}),
  });
};

export const register = catchAsync(async (req: Request, res: Response) => {
  const user = await authService.register(req.body);

  res.status(201).json({
    success: true,
    message: config.requireEmailVerification
      ? "Registration successful. Please verify your email."
      : "Registration successful. You can now log in.",
    user,
  });
});

export const verifyEmail = catchAsync(async (req: Request, res: Response) => {
  const { token } = req.body;

  if (typeof token !== "string" || !token) {
    throw new AppError("Verification token is required", 400);
  }

  await authService.verifyEmail(token);

  res.status(200).json({
    success: true,
    message: "Email verified successfully",
  });
});

export const resendVerification = catchAsync(
  async (req: Request, res: Response) => {
    const { email } = req.body;

    if (typeof email !== "string" || !email) {
      throw new AppError("Email is required", 400);
    }

    await authService.resendVerification(email);

    res.status(200).json({
      success: true,
      message:
        "If the account exists and is unverified, a verification email has been sent.",
    });
  },
);

export const login = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);

  setRefreshCookie(res, result.refreshToken, req.body.rememberMe === true);

  res.status(200).json({
    success: true,
    accessToken: result.accessToken,
    user: result.user,
  });
});

export const refresh = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.refresh(getRefreshToken(req));

  // Preserve the remember-me setting through token rotation.
  const payload = JSON.parse(
    Buffer.from(result.refreshToken.split(".")[1], "base64url").toString(),
  );

  setRefreshCookie(res, result.refreshToken, payload.rememberMe === true);

  res.status(200).json({
    success: true,
    accessToken: result.accessToken,
    user: result.user,
  });
});

export const logout = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError("Please log in", 401);
  }

  await authService.logout(req.user.id, getRefreshToken(req));

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/api/auth",
  });

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
});

export const forgotPassword = catchAsync(
  async (req: Request, res: Response) => {
    const { email } = req.body;

    if (typeof email !== "string" || !email) {
      throw new AppError("Email is required", 400);
    }

    await authService.forgotPassword(email);

    res.status(200).json({
      success: true,
      message: "If the account exists, a password reset email has been sent.",
    });
  },
);

export const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body;

  if (typeof token !== "string" || typeof newPassword !== "string") {
    throw new AppError("Token and new password are required", 400);
  }

  await authService.resetPassword(token, newPassword);

  res.status(200).json({
    success: true,
    message: "Password reset successfully",
  });
});

export const firebaseLogin = catchAsync(async (req: Request, res: Response) => {
  const { idToken } = req.body;

  if (typeof idToken !== "string" || !idToken) {
    throw new AppError("Firebase ID token is required", 400);
  }

  let decoded;

  try {
    decoded = await firebaseAdminAuth.verifyIdToken(idToken);
  } catch {
    throw new AppError("Invalid or expired Firebase token", 401);
  }

  const providerId = decoded.firebase?.sign_in_provider;

  let provider: "google" | "facebook";

  if (providerId === "google.com") {
    provider = "google";
  } else if (providerId === "facebook.com") {
    provider = "facebook";
  } else {
    throw new AppError("Unsupported authentication provider", 400);
  }

  if (!decoded.email || decoded.email_verified !== true) {
    throw new AppError(
      "A verified email address is required for social login",
      403,
    );
  }

  const result = await authService.loginWithFirebase({
    firebaseUid: decoded.uid,
    email: decoded.email,
    name: decoded.name || decoded.email.split("@")[0],
    photoURL: decoded.picture,
    provider,
  });

  setRefreshCookie(res, result.refreshToken, false);

  res.status(200).json({
    success: true,
    accessToken: result.accessToken,
    user: result.user,
  });
});
