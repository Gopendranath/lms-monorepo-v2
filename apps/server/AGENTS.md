# AGENTS.md — @lms/server

> Coding conventions, folder structure, and best practices for the Express.js 5 + TypeScript backend.

---

## Folder Structure

```text
src/
├── index.ts                  # Entry point: create app, start server, graceful shutdown
├── app.ts                    # Express app factory (register middleware + routes)
├── config/
│   └── env.ts                # Zod-validated environment variables (fail-fast)
├── middleware/
│   ├── error-handler.ts      # Centralized error-handling middleware
│   ├── not-found.ts          # 404 catch-all
│   ├── validate.ts           # Request validation middleware (Zod schemas)
│   └── auth.ts               # Authentication / authorization guards
├── routes/
│   ├── index.ts              # Mount all sub-routers under prefixes
│   ├── health.ts             # Health check endpoint
│   ├── users.ts              # /users routes
│   └── courses.ts            # /courses routes
├── controllers/
│   ├── user.controller.ts    # Parse request, call service, send response
│   └── course.controller.ts
├── services/
│   ├── user.service.ts       # Business logic, data access via @lms/db
│   └── course.service.ts
├── lib/
│   ├── errors.ts             # Custom error classes (AppError, NotFoundError, …)
│   ├── async-handler.ts      # Async route handler wrapper to forward errors
│   └── response.ts           # Standardized JSON response helpers
└── types/
    └── express.d.ts          # Express type augmentations (locals, user, etc.)
```

### Rules

- **One file per concern** — do not mix routes, controllers, and services in one file.
- **Thin controllers, fat services** — controllers only parse input / send output. All logic lives in services.
- **No index barrels in leaf directories** — only `routes/index.ts` and `config/env.ts` aggregate sub-modules.
- **File naming**: kebab-case (`user.controller.ts`, `not-found.ts`).

---

## Do's

### Environment & Config

- **Validate all env vars at startup** with Zod in `src/config/env.ts`. Fail immediately if required vars are missing or malformed.

  ```ts
  import { z } from "@lms/types";
  const envSchema = z.object({
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().url(),
  });
  export const env = envSchema.parse(process.env);
  ```

- Access env via the validated object (`env.PORT`), never via `process.env` directly after startup.
- Use `process.env["KEY"]` bracket notation only before validation in `env.ts`.

### Error Handling

- **Define custom error classes** with HTTP status codes — never throw raw strings or plain `Error`.

  ```ts
  export class AppError extends Error {
    constructor(
      message: string,
      public statusCode: number = 500,
    ) {
      super(message);
      this.name = this.constructor.name;
    }
  }
  export class NotFoundError extends AppError {
    constructor(msg = "Not found") {
      super(msg, 404);
    }
  }
  export class ValidationError extends AppError {
    constructor(msg = "Validation failed") {
      super(msg, 400);
    }
  }
  export class UnauthorizedError extends AppError {
    constructor(msg = "Unauthorized") {
      super(msg, 401);
    }
  }
  ```

- **Use an async handler wrapper** — never write `try-catch` in every route.

  ```ts
  import type { RequestHandler } from "express";
  export const asyncHandler =
    (fn: RequestHandler): RequestHandler =>
    (req, res, next) =>
      Promise.resolve(fn(req, res, next)).catch(next);
  ```

- **Use a centralized error handler** middleware (4-arg signature). It catches everything forwarded via `next(err)`.
- In the error handler, return a consistent shape:

  ```ts
  { success: false, error: { message, ...(isDev ? { stack } : {}) } }
  ```

### Request Validation

- **Validate request body, query, and params** with Zod via a reusable middleware:

  ```ts
  import { z, type Infer } from "@lms/types";
  import type { RequestHandler } from "express";

  export function validate<T extends z.ZodTypeAny>(schema: T): RequestHandler {
    return (req, _res, next) => {
      const result = schema.safeParse(req.body);
      if (!result.success) {
        return next(
          new ValidationError(
            result.error.issues.map((i) => i.message).join(", "),
          ),
        );
      }
      req.body = result.data as Infer<T>;
      next();
    };
  }
  ```

- **Declare typed request shapes** using `@lms/types` schemas (reuse schemas from the shared types package).
- Coerce route params (e.g. `z.coerce.number()` for `/users/:id`).

### Responses

- **Always return JSON** — never `res.send()` raw strings.
- **Use a consistent envelope**:

  ```ts
  // Success
  { success: true, data: { ... } }
  // Error
  { success: false, error: { message: "..." } }
  ```

- **Use helper functions** in `lib/response.ts`:

  ```ts
  import type { Response } from "express";
  export function ok<T>(res: Response, data: T, status = 200) {
    res.status(status).json({ success: true, data });
  }
  export function created<T>(res: Response, data: T) {
    ok(res, data, 201);
  }
  export function noContent(res: Response) {
    res.status(204).send();
  }
  ```

- Set appropriate HTTP status codes (201 for created, 204 for no-content, 400/404/409/422 for client errors).

### Middleware & App Setup

- **Separate app creation from server start**: `app.ts` creates the Express app; `index.ts` calls `app.listen()` + graceful shutdown.
- Register middleware in this order: security (helmet, cors) → parsing (json, urlencoded) → logging (morgan) → routes → not-found → error-handler.
- Use `morgan("dev")` (already configured). For production, switch to `morgan("combined")` or a structured logger.
- **Graceful shutdown**: handle `SIGTERM` / `SIGINT` to close the HTTP server, disconnect Prisma, and quit Redis.

### TypeScript

- **No `any`** — the project uses `"strict": true`. If you truly can't type it, use `unknown` and narrow with a type guard.
- **Type imported as `type`**: `import type { Request, Response } from "express";` for type-only imports.
- **Import with `.js` extension** (required by `"module": "NodeNext"`):

  ```ts
  import { env } from "./config/env.js";
  ```

- **Unused variables**: prefix with `_` (e.g. `_req`), or configure the linter rule.
- Extend `Express.Request` for typed auth/user injection via module augmentation in `src/types/express.d.ts`:

  ```ts
  declare global {
    namespace Express {
      interface Request {
        userId?: string;
      }
    }
  }
  export {};
  ```

### Shared Packages

- **Reuse schemas from `@lms/types`** — define shared Zod schemas there, import them here.
- **Use `@lms/db`** via the singleton `prisma` client — never create a new `PrismaClient` instance.
- **Use `@lms/redis`** via the singleton `redis` client for caching / rate limiting / sessions.
- **Use `@lms/object`** for R2 storage operations.
- **Use `@lms/stripe`** for payment operations.

### General

- Use named exports. Default exports only for the Express app instance (`export default app`).
- Keep route handlers focused: match pattern `/resource/:id/action` with RESTful semantics.
- Version the API from day one (`/api/v1/...`).
- Add validation middleware at the route level, not inside controllers.
- Keep Prisma queries in services, never in controllers.

---

## Don'ts

- **Don't use `console.log`** for logging — use `morgan` for HTTP logs and a structured logger for application logs.
- **Don't put business logic in route handlers or controllers** — controllers delegate to services.
- **Don't use `try-catch` in every route** — use the `asyncHandler` wrapper. Errors propagate to the centralized error handler automatically.
- **Don't throw raw errors** (e.g. `throw new Error("something")`) — throw custom `AppError` subclasses with HTTP status codes.
- **Don't use `any`** — use `unknown` + type guards, or properly typed generics.
- **Don't hardcode configuration values** — all config comes from Zod-validated env vars.
- **Don't access `process.env` outside `config/env.ts`** — use the validated `env` object.
- **Don't use callback-style middleware patterns** — use `async/await` with the `asyncHandler` wrapper.
- **Don't return inconsistent response shapes** — always use the `{ success, data }` / `{ success, error }` envelope.
- **Don't leak stack traces to the client** in production — only include them when `NODE_ENV !== "production"`.
- **Don't call `next()` after sending a response** — it causes "headers already sent" errors.
- **Don't start the server without validating the database connection** — perform a health check at startup.
- **Don't mutate `req.body` or `req.query` directly** — use validated and typed replacements.
- **Don't create `index.ts` barrel files in leaf directories** (controllers, services, middleware) — import directly from the file.
- **Don't use `res.json()` with unknown/generic payload** — always type the response data.
- **Don't ignore unhandled promise rejections** — the `asyncHandler` + centralized error handler cover these.
- **Don't define Prisma models or Zod schemas inline in services** — they belong in shared packages or a dedicated `schemas/` directory.
- **Don't mix `await` and `.then().catch()`** — use `async/await` consistently.
