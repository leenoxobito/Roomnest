import type { RequestHandler, CookieOptions } from "express";
import catchAsync from "../utils/catchAsync";
import config from "../config/env";
import * as authService from '../services/auth.service';
import type { RegisterInput, LoginInput } from '../validators/auth.validators';
import { success } from "zod/v4";
import { signAccessToken } from "../utils/tokens";
import AppError from "../utils/AppError";

const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: config.nodeEnv === 'productuion' ? 'none': 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
}

export const register: RequestHandler = catchAsync ( async (req, res) => 
    { 
        await authService.register(req.body as RegisterInput);
        res.status(201).json({
            success: true,
            message: 'Registered. Check your email to verify your account.',
        });
    });

export const verifyEmail: RequestHandler = catchAsync(async (req, res) => {
    const { token } = req.body as { token?: string };
    if (!token) throw new AppError('Token is required', 400);
    await authService.verifyEmail(token);
    res.json({ 
        success: true,
        message: 'Email verified. Proceed to login'
    });
});

export const resendVerification: RequestHandler = catchAsync(async (req, res) => {
    await authService.resendVerification(req.body.email as string);
    res.json({ 
        success: true,
        message: 'If that account needs verifying, a new email has been sent'
    });
});

export const login: RequestHandler = catchAsync(async (req, res) => {
    const result = await authService.login(req.body as LoginInput);
    res.cookie('refreshToken', result.refreshToken, cookieOptions)
    res.json({ 
        success: true,
        accessToken: result.accessToken, user: result.user
    });
});

export const refresh: RequestHandler = catchAsync(async (req, res) => {
    const result = await authService.refresh(req.cookies.refreshToken as string | undefined);
    res.json({ 
        success: true,
        accessToken: result.accessToken
    });
});

export const logout: RequestHandler = catchAsync(async (req, res) => {
    if (!req.user) throw new Error('Authentication middleware did not set req.user');
    await authService.logout(req.user.id, req.cookies.refreshTOken as string | undefined);
    res.json({ 
        success: true,
        message: 'Email verifies. Proceed to login'
    });
});

export const forgotPassword: RequestHandler = catchAsync(async (req, res) => {
    await authService.forgotPassword(req.body.email as string);
    res.json({ 
        success: true,
        message: 'If that account exists, a reset email has been sent'
    });
});

export const resetPassword: RequestHandler = catchAsync(async (req, res) => {
  const { token, password } = req.body as { token?: string; password?: string };
  if (!token || !password) throw new AppError('Token and password are required', 400);
  await authService.resetPassword(token, password);
  res.json({ success: true, message: 'Password updated. Please log in' });
});