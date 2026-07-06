import express, { type Express } from "express";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import routes from "./routes/index.js";
import { notFound } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";

const app: Express = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());
app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => (req.url ?? "").startsWith("/api/v1/health"),
    },
  }),
);

app.use("/api/v1", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
