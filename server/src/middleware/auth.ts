import type { RequestHandler } from "express";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";
import User from "../models/User";
import { verifyAccessToken } from "../utils/tokens";
import type { UserRole } from "../models/User";

export const protect = catchAsync(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError("Please log in", 401);
  }

  let payload;
  try {
    payload = verifyAccessToken(header.split(" ")[1]);
  } catch {
    throw new AppError("Invalid or Expired token", 401);
  }

  const user = await User.findById(payload.id);

  if (!user) {
    throw new AppError("Account no longer exists", 401);
  }

  if (user.status === "suspended") {
    throw new AppError("Your account has been suspended", 403);
  }

  req.user = user;
  next();
});

export const restrictTo =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to do this", 403));
    }
    next();
  };

export const optionalAuth: RequestHandler = catchAsync(
  async (req, _res, next) => {
    const header = req.headers.authorization;

    // Public visitor: continue without authentication.
    if (!header?.startsWith("Bearer ")) {
      return next();
    }

    let payload;

    try {
      payload = verifyAccessToken(header.split(" ")[1]);
    } catch {
      throw new AppError("Invalid or Expired token", 401);
    }

    const user = await User.findById(payload.id);

    if (!user) {
      throw new AppError("Account no longer exists", 401);
    }

    req.user = user;
    next();
  },
);
