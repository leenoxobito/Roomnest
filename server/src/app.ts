import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import routes from "./routes";
import type { Request, Response } from "express";

import config from "./config/env";
import swaggerDocument from "./docs";
import errorHandler from "./middleware/errorHandler";
import AppError from "./utils/AppError";

const app = express();

app.set("trust proxy", 1);

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:", "https:"],
        "frame-src": ["https://www.openstreetmap.org"],
      },
    },
  }),
);

const allowedOrigins = config.clientUrl
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""));

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    skip: () => config.nodeEnv === "test",
  }),
);

app.use("/api", routes);

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Handle unknown routes
app.use((_req, _res, next) => {
  next(new AppError("Route not found", 404));
});

// Global error handler — must be last
app.use(errorHandler);

export default app;
