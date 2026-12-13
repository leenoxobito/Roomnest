import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Enter a valid email");

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z]/, "Password needs a letter")
  .regex(/[0-9]/, "Password needs a number");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    email,
    password,
    phone: z.string().trim().optional(),
    role: z.enum(["student", "landlord"]),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, "Password is required"),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

export const emailSchema = z.object({ email }).strict();

export const passwordSchema = z
  .object({
    token: z.string().min(1),
    password,
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
