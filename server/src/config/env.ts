import dotenv from "dotenv";

dotenv.config();

const required = [
  "MONGODB_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "CLIENT_URL",
] as const;

required.forEach((key) => {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
});

const smtpHost = process.env.SMTP_HOST;
const smtpPort = Number(process.env.SMTP_PORT) || 465;
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;

const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,

  // Email verification can be disabled for testing.
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION !== "false",

  mongoUri: process.env.MONGODB_URI!,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET!,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET!,
  clientUrl: process.env.CLIENT_URL!,
  resendApiKey: process.env.RESEND_API_KEY,
  khaltiSecret: process.env.KHALTI_SECRET_KEY,
  khaltiBase: process.env.KHALTI_BASE || "https://a.khalti.com/api/v2",

  smtp: {
    host: smtpHost,
    port: smtpPort,
    user: smtpUser,
    pass: smtpPass,
    from: process.env.EMAIL_FROM || "RoomNest <no-reply@roomnest.test>",
  },
};

export default config;
