import jwt, { type JwtPayload } from "jsonwebtoken";
import crypto from "crypto";
import config from "../config/env";
import type { UserDocument, UserRole } from "../models/User";

type TokenUser = Pick<UserDocument, "_id" | "role">;

export interface AccessPayload extends JwtPayload {
  id: string;
  role: UserRole;
}

export interface RefreshPayload extends JwtPayload {
  id: string;
  jti: string;
  rememberMe: boolean;
}

export const signAccessToken = (user: TokenUser): string =>
  jwt.sign(
    { id: user._id.toString(), role: user.role },
    config.jwtAccessSecret,
    { expiresIn: "15m" },
  );

export const signRefreshToken = (user: TokenUser, rememberMe = false): string =>
  jwt.sign(
    {
      id: user._id.toString(),
      jti: crypto.randomBytes(16).toString("hex"),
      rememberMe,
    },
    config.jwtRefreshSecret,
    { expiresIn: rememberMe ? "30d" : "1d" },
  );

export const verifyAccessToken = (token: string): AccessPayload =>
  jwt.verify(token, config.jwtAccessSecret) as AccessPayload;

export const verifyRefreshToken = (token: string): RefreshPayload =>
  jwt.verify(token, config.jwtRefreshSecret) as RefreshPayload;

export const randomToken = (): string => crypto.randomBytes(32).toString("hex");

export const hashToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");
