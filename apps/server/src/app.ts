import express, { type Express } from "express";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { auth } from "./lib/auth.js";
import routes from "./routes/index.js";
import webhooks from "./routes/lms/webhooks.js";
import { notFound } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { cookieScopeByApp } from "./middleware/cookie-scope.js";

const app: Express = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => (req.url ?? "").startsWith("/api/v1/health"),
    },
    redact: {
      paths: [
        "req.headers.cookie",
        "req.headers.authorization",
        'res.headers["set-cookie"]',
      ],
      censor: "[REDACTED]",
    },
  }),
);

app.use(cookieScopeByApp());
app.all("/api/auth/*splat", toNodeHandler(auth));

// Stripe webhook MUST receive the raw body for signature verification.
// Mount it before any body parsers and skip pino-http autoLogging noise.
app.use(
  "/api/v1/lms/webhooks",
  pinoHttp({
    logger,
    autoLogging: false,
  }),
  express.raw({ type: "application/json", limit: "1mb" }),
  webhooks,
);

app.use(express.json());

app.use("/api/v1", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
