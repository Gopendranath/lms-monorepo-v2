# LMS Monorepo v2

> A production-grade Learning Management System built as a TypeScript monorepo, with a serverless Python video pipeline running on Modal.

<p>
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A518-339933?logo=node.js&logoColor=white" />
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white" />
  <img alt="Turborepo" src="https://img.shields.io/badge/Turborepo-2-EF4444?logo=turborepo&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" />
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" />
  <img alt="Postgres" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white" />
  <img alt="Redis" src="https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white" />
  <img alt="Cloudflare" src="https://img.shields.io/badge/Cloudflare-R2%20%2B%20DNS-F38020?logo=cloudflare&logoColor=white" />
  <img alt="Modal" src="https://img.shields.io/badge/Modal-serverless-7C3AED?logo=modal&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-Proprietary-555555" />
</p>

---

## ✨ Highlights

- **Five deployable apps** in one repo: API, admin dashboard, learner frontend, plus a marketing site and a docs site (the latter two are scaffolded placeholders for now).
- **One Python pipeline** for the heavy lifting: FFmpeg + faster-whisper on Modal, billed per second of compute, $30/mo free tier is more than enough for a solo operator.
- **Server-driven permissions** with per-user overrides, cached for 60 s, gated by Better Auth.
- **Cloudflare everywhere**: R2 (zero-egress object storage), DNS, proxy, and a queue used for back-channel progress.
- **Single VPS** behind Caddy, four Node processes under `pm2`. No Kubernetes, no Docker swarm, no surprises on the bill.

---

## 📑 Table of Contents

1. [Live Deployment](#-live-deployment)
2. [Why a Monorepo](#-why-a-monorepo)
3. [Repository Layout](#-repository-layout)
4. [Applications](#-applications)
5. [Shared Packages](#-shared-packages)
6. [Role & Permission Model](#-role--permission-model)
7. [Tech Stack — Full Inventory](#-tech-stack--full-inventory)
8. [Infrastructure & Hosting](#-infrastructure--hosting)
9. [Local Development](#-local-development)
10. [Deployment](#-deployment)
11. [Scripts](#-scripts)
12. [API Conventions](#-api-conventions)
13. [Background Jobs](#-background-jobs)
14. [Video Processing Pipeline](#-video-processing-pipeline)
15. [Future Improvements](#-future-improvements)
16. [Contributing](#-contributing)
17. [License](#-license)

---

## 🌍 Live Deployment

| Subdomain               | App         | Description                                     |
| ----------------------- | ----------- | ----------------------------------------------- |
| `lms.64kbits.com`       | `lms-web`   | Learner-facing LMS frontend (auth required)     |
| `admin-lms.64kbits.com` | `admin-web` | Operator console (superadmin/admin only)        |
| `api-lms.64kbits.com`   | `server`    | Express 5 REST API                              |
| `64kbits.com`           | `web`       | Public marketing site (scaffolded, placeholder) |
| `docs.64kbits.com`      | `docs`      | Documentation site (scaffolded, placeholder)    |

> ℹ️ `web` and `docs` are **dummy apps** — they exist to reserve the subdomains and the ports in the deploy graph, and to give the monorepo a complete shape. They currently render the default Next.js starter and are not in active use.

---

## 🧱 Why a Monorepo

A monorepo is one Git repository hosting many logically separate projects. For a solo or small-team LMS this is the right shape:

- **One `git pull` updates everything.** No version drift between the API the admin calls and the API the learner calls.
- **Refactors are atomic.** Rename a Zod schema in `packages/types` and the change lands in `server`, `admin-web`, and `lms-web` in the same commit.
- **Shared types end shared bugs.** A single source of truth for request shapes, role enums, and DB models.
- **One CI pipeline, one deploy graph.** Turborepo understands which apps depend on which packages and only rebuilds what changed.
- **No publish dance.** Packages are linked via the `workspace:*` protocol — no npm publish, no version bump, no `npm link` symlink drift.
- **Tooling is centralized.** ESLint, TypeScript, Prettier, and Husky hooks live at the root and inherit downward.

The cost is a slightly heavier initial setup, but Turborepo's content-hash cache makes the day-to-day cost zero — after the first full build, incremental rebuilds are sub-second.

---

## 🗂 Repository Layout

```text
lms-monorepo-v2/
├── apps/
│   ├── server/         # Express 5 REST API               (port 4000)
│   ├── admin-web/      # Next.js 16 admin dashboard       (port 3003)
│   ├── lms-web/        # Next.js 16 learner frontend      (port 3002)
│   ├── web/            # Next.js 16 public site — dummy   (port 3000)
│   ├── docs/           # Next.js 16 docs site — dummy     (port 3001)
│   └── modal/          # Python video processing (Modal + uv)
│
├── packages/
│   ├── db/             # Prisma 7 client + schema
│   ├── types/          # Zod v4 schemas + TypeScript types
│   ├── redis/          # ioredis singleton
│   ├── queue/          # BullMQ factories on top of Redis
│   ├── object/         # Cloudflare R2 S3-compatible client
│   ├── stripe/         # Stripe v22 SDK wrapper
│   ├── ui/             # shadcn/ui + Base UI components
│   ├── eslint-config/  # Shared ESLint flat config
│   └── typescript-config/  # Shared tsconfig presets
│
├── turbo.json          # Turborepo task orchestration
├── pnpm-workspace.yaml # pnpm workspace declaration
├── package.json        # Root scripts + dev tooling
└── AGENTS.md           # AI agent conventions
```

> ℹ️ `apps/modal` is intentionally a **Python project** — it does not participate in the pnpm workspace and is managed by [`uv`](https://docs.astral.sh/uv/). It lives under `apps/` for proximity to the deployable services, not because it joins the TypeScript toolchain.

---

## 🧩 Applications

### `apps/server` — Express 5 REST API

The single backend. Every frontend, every worker, every webhook hits this.

- **Runtime:** Node 18+, Express 5 (`"module": "NodeNext"`, ESM, `.js` import extensions)
- **Language:** TypeScript 5.9 strict mode
- **Auth:** Better Auth 1.6 with email/password and GitHub OAuth, Prisma adapter
- **Validation:** Zod v4 via reusable `validate(schema)` middleware
- **Logging:** Pino structured logger + pino-http request logger
- **Process manager:** `tsx watch` in dev, `pm2` in prod
- **Port:** 4000

Architecture follows the strict `routes → controllers → services` split. Controllers are thin (parse input, send output). All business logic and Prisma queries live in services. Errors are caught by a centralized 4-arg Express error handler and returned in a consistent envelope. See `apps/server/AGENTS.md` for the full folder contract.

**Response envelope:**

```jsonc
// Success
{ "success": true,  "data":   { "...": "..." } }
// Error
{ "success": false, "error":  { "message": "..." } }
```

### `apps/admin-web` — Next.js 16 Admin Dashboard

The operator console. `superadmin` and `admin` only — `maintainer` and `user` are blocked at the auth proxy.

- **Next.js 16** App Router, React 19
- **Auth proxy:** `src/proxy.ts` (Next.js middleware) checks the session cookie, then `requirePermission` + `requireSuperadmin` enforce per-resource access server-side
- **Data layer:** TanStack React Query v5 for client-side mutations and stale-while-revalidate reads
- **UI:** `@lms/ui` (shadcn/ui + Base UI primitives, `base-nova` style) + Tailwind v4
- **Animation / icons / toasts:** `motion` (Framer Motion), `lucide-react`, `sonner`
- **Port:** 3003

Pages live under `src/app/`: `users`, `roles`, `permissions`, `courses`, `enrollments`, `reports`, `settings`. The **Permissions** page is gated behind `requireSuperadmin`.

### `apps/lms-web` — Next.js 16 Learner Frontend

The student-facing app. All four authenticated roles can reach it.

- Same Next 16 / React 19 / `@lms/ui` / Tailwind v4 stack as admin-web
- **State:** TanStack Query v5 for server state, **Zustand v5** for client state (cart, player preferences, draft notes)
- **Video player:** `@vidstack/react` with `hls.js` for HLS playback
- **Markdown:** `react-markdown` + `remark-gfm` for course content rendering
- **Port:** 3002

### `apps/web` — Public Marketing Site _(dummy)_

Scaffolded Next 16 app at `64kbits.com`. Currently the default starter. Reserved subdomain + port; no real content yet.

### `apps/docs` — Documentation Site _(dummy)_

Scaffolded Next 16 app at `docs.64kbits.com`. Same status as `web` — placeholder, not in active use.

### `apps/modal` — Python Video Processing Pipeline

A standalone Python service deployed on [Modal](https://modal.com) that turns a raw uploaded MP4 into:

1. A main poster thumbnail (JPEG)
2. A 10×10 hover-scrub sprite sheet + WebVTT cue file
3. A multi-rendition **HLS ladder** (480p / 720p / 1080p / 4K) using `libx264` preset=slow
4. `faster-whisper` transcription (CPU, CTranslate2) producing a WebVTT captions file and a plain-text transcript

See [Video Processing Pipeline](#-video-processing-pipeline) below and `apps/modal/README.md` for the full contract.

---

## 📦 Shared Packages

| Package                  | Purpose                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@lms/types`             | Zod v4 schemas + inferred TS types. Foundation — every other package depends on it.                                                                                |
| `@lms/db`                | Prisma 7 client. Schema split into `auth.prisma` and `domain.prisma`. Singleton export, `@prisma/adapter-pg` for Postgres.                                         |
| `@lms/redis`             | ioredis 5 singleton. Caching, rate limiting, BullMQ broker, pub/sub.                                                                                               |
| `@lms/queue`             | BullMQ factories (`createQueue`, `createWorker`) on top of `@lms/redis`.                                                                                           |
| `@lms/object`            | Cloudflare R2 client via AWS SDK v3 + presigner.                                                                                                                   |
| `@lms/stripe`            | Stripe v22 SDK wrapper with normalized errors.                                                                                                                     |
| `@lms/ui`                | shadcn/ui on top of **Base UI** primitives, Tailwind v4 merge, `sonner`, `recharts`, `cmdk`, `embla-carousel-react`, `react-day-picker`, `react-resizable-panels`. |
| `@lms/eslint-config`     | Shared ESLint flat-config presets.                                                                                                                                 |
| `@lms/typescript-config` | Shared `tsconfig` presets (base, nextjs, library).                                                                                                                 |

Every app is a TypeScript ESM package; every package is consumed via the `workspace:*` protocol — no `npm publish`, no version drift, just direct source imports.

---

## 🔐 Role & Permission Model

There are **exactly four roles**. There is no `instructor` role.

| Role        | Slug         | Access                                                       |
| ----------- | ------------ | ------------------------------------------------------------ |
| Super Admin | `superadmin` | Full access to everything. Bypasses all permission checks.   |
| Admin       | `admin`      | Manages users, courses, content, enrollments, platform data. |
| Maintainer  | `maintainer` | Limited operational access (bug reports, video timestamps).  |
| User        | `user`       | Standard platform user. No administrative access.            |

Defined in:

- `packages/types/src/schemas/user.ts` — `userRoles` const, `UserRole` type, Zod schemas
- `apps/server/src/lib/permissions.ts` — Better Auth `createAccessControl` role definitions
- `apps/admin-web/src/lib/permissions.ts` — Display-only metadata for the permission UI

**App access:**

- `admin-web` (3003) → `superadmin`, `admin` only. `maintainer` and `user` are blocked at the proxy.
- `lms-web` (3002) → all four authenticated roles.
- `web` (3000) → public, no auth. _(scaffolded)_
- `docs` (3001) → public, no auth. _(scaffolded)_

**Permission system** is server-driven: Better Auth `createAccessControl` defines allowed statements per role, per-user overrides live in the `UserPermission` DB table (cached in-memory for 60 s), and `requirePermission(resource, action)` middleware checks both. Superadmin-only operations (permission management) go through a hardened `requireSuperadmin` guard that bypasses the DB permission table.

---

## 🛠 Tech Stack — Full Inventory

### Monorepo & Tooling

| Tool                    | Version | Why                                                                                                                       |
| ----------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| **pnpm**                | 11.10   | Fast, disk-efficient, strict workspace isolation. `workspace:*` protocol for cross-package imports.                       |
| **Turborepo**           | 2.10    | Task orchestration with content-hash caching. Only rebuilds what changed. `turbo run build` is the canonical verify step. |
| **TypeScript**          | 5.9.2   | Strict mode across the board. `any` is banned; use `unknown` + type guards.                                               |
| **ESLint**              | 9.39    | Flat config, shared via `@lms/eslint-config`. Max warnings = 0 in CI.                                                     |
| **Prettier**            | 3.9     | Formatter. `pnpm format` rewrites `**/*.{ts,tsx,md}`.                                                                     |
| **Husky + lint-staged** | 9 / 17  | Pre-commit hook runs Prettier on staged files.                                                                            |
| **tsx**                 | 4.21    | Runs TypeScript ESM directly in dev (`tsx watch src/index.ts`).                                                           |

### Backend (`apps/server`)

| Tool                 | Version | Why                                                                                |
| -------------------- | ------- | ---------------------------------------------------------------------------------- |
| **Express 5**        | 5.2     | Mature, minimal HTTP framework. The 5.x line brings native `async` error handling. |
| **TypeScript**       | 5.9     | ESM, `"module": "NodeNext"`, `.js` import suffixes.                                |
| **Better Auth**      | 1.6     | Email/password + GitHub OAuth, Prisma adapter, role-based access control.          |
| **Zod**              | 4.4     | Runtime validation at every boundary. Schemas live in `@lms/types`.                |
| **Pino + pino-http** | 10 / 11 | Structured JSON logging, no console noise.                                         |
| **cors**             | 2.8     | CORS for the dev cross-origin proxy.                                               |
| **dotenv**           | 17.4    | Loads `.env` once at startup.                                                      |
| **morgan**           | 1.11    | Dev-only HTTP logger.                                                              |

### Database & ORM

| Tool                     | Version | Why                                                                                                   |
| ------------------------ | ------- | ----------------------------------------------------------------------------------------------------- |
| **PostgreSQL**           | 16+     | Production-grade relational DB. Hosted on a separate machine behind a private network.                |
| **Prisma**               | 7.8     | Typed client, schema-first migrations, great DX. Schema split into `auth.prisma` and `domain.prisma`. |
| **`@prisma/adapter-pg`** | 7.8     | Native `pg` driver adapter for connection pooling.                                                    |
| **bcryptjs**             | 3.0     | Password hashing (Better Auth).                                                                       |

### Caching & Background Jobs

| Tool        | Version | Why                                                                                              |
| ----------- | ------- | ------------------------------------------------------------------------------------------------ |
| **Redis**   | 7+      | BullMQ broker, cache, pub/sub. Hosted as a managed instance.                                     |
| **ioredis** | 5.11    | Battle-tested Redis client. Used as the singleton in `@lms/redis`.                               |
| **BullMQ**  | 5.0     | Redis-backed job queue. Retries, concurrency, stalled-job recovery, repeatable jobs, priorities. |

### Object Storage

| Tool              | Version | Why                                                                                                                                                        |
| ----------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare R2** | —       | S3-compatible, **zero egress fees**, global edge cache. CDN bucket serves HLS segments, thumbnails, transcripts; the private bucket holds raw MP4 uploads. |
| **AWS SDK v3**    | 3.1079  | `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`. R2 speaks the S3 wire protocol.                                                                    |

### Payments

| Tool       | Version | Why                                                                                                                            |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Stripe** | 22.3    | Industry standard. The `stripe-webhook` worker runs as a separate pm2 process to isolate signature verification and DB writes. |

### Frontend

| Tool                           | Version | Why                                                                                                                                   |
| ------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js**                    | 16.2    | App Router, RSC, streaming, route handlers, image optimization.                                                                       |
| **React**                      | 19.2    | Server Components, `use()` hook, optimistic transitions.                                                                              |
| **TypeScript**                 | 5.9     | Shared across every frontend.                                                                                                         |
| **Tailwind CSS**               | 4.1     | PostCSS pipeline, `@tailwindcss/postcss`, no `tailwind.config.js` (config in CSS).                                                    |
| **shadcn/ui + Base UI**        | latest  | shadcn CLI generates components on top of **Base UI** primitives (`@base-ui/react`) — accessible, unstyled, fast. Style: `base-nova`. |
| **TanStack React Query**       | 5.100   | Server-state cache, mutations, optimistic updates, devtools.                                                                          |
| **Zustand**                    | 5.0     | Tiny client-state store (lms-web only).                                                                                               |
| **`@vidstack/react`**          | 1.15    | Headless video player framework. HLS-capable, a11y-correct, framework-agnostic.                                                       |
| **`hls.js`**                   | 1.6     | HLS playback engine for browsers that don't ship native HLS.                                                                          |
| **`react-markdown`**           | 10.1    | Render course content markdown.                                                                                                       |
| **`remark-gfm`**               | 4.0     | GitHub-flavored markdown (tables, task lists, autolinks).                                                                             |
| **`motion`**                   | 12.42   | Framer Motion successor. Page transitions, list staggers, micro-interactions.                                                         |
| **`lucide-react`**             | 0.544   | Icon set.                                                                                                                             |
| **`sonner`**                   | 2.0     | Toast notifications.                                                                                                                  |
| **`recharts`**                 | 3.8     | Charts on the admin dashboard.                                                                                                        |
| **`cmdk`**                     | 1.1     | Command-palette component.                                                                                                            |
| **`embla-carousel-react`**     | 8.6     | Carousels.                                                                                                                            |
| **`react-day-picker`**         | 10.0    | Date picker.                                                                                                                          |
| **`react-resizable-panels`**   | 4.12    | Resizable panel layouts (admin shell).                                                                                                |
| **`input-otp`**                | 1.4     | One-time-password input.                                                                                                              |
| **`next-themes`**              | 0.4     | Theme switching.                                                                                                                      |
| **`class-variance-authority`** | 0.7     | Variant API for component styling.                                                                                                    |
| **`tailwind-merge`**           | 3.4     | Merge Tailwind classes without conflicts.                                                                                             |
| **`clsx`**                     | 2.1     | Conditional className builder.                                                                                                        |
| **`date-fns`**                 | 4.4     | Date math.                                                                                                                            |
| **`tw-animate-css`**           | 1.4     | Tailwind v4 animation utilities.                                                                                                      |

### Video Processing (`apps/modal`)

| Tool                        | Version      | Why                                                                                                                                                                                             |
| --------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Modal**                   | 1.5+         | Serverless CPU/GPU containers. Pay only for compute time. The free tier gives **$30/month** — more than enough for a solo operator. Cold start ≈ Whisper model download (~1.5 GB for `medium`). |
| **`uv`**                    | 0.5+         | Drop-in replacement for pip+venv+pip-tools written in Rust. ~100× faster installs, lockfile-based, single binary. Manages Python 3.12 via `.python-version`.                                    |
| **Python**                  | 3.12         | Pinned via `.python-version`. CTranslate2 wheels available.                                                                                                                                     |
| **FastAPI + Uvicorn**       | 0.139 / 0.51 | The Modal function exposes an ASGI FastAPI app. `uv run lms-modal-dev` runs the same app locally without Modal.                                                                                 |
| **Pydantic**                | 2.13         | Request/response schemas.                                                                                                                                                                       |
| **boto3 + botocore**        | 1.43         | R2 client.                                                                                                                                                                                      |
| **faster-whisper**          | 1.2+         | CTranslate2-backed Whisper inference. CPU, int8, ~2–5× realtime on 16 cores.                                                                                                                    |
| **Pillow**                  | 12.0         | Sprite sheet composition.                                                                                                                                                                       |
| **httpx**                   | 0.28         | HTTP client for Cloudflare Queue progress pings.                                                                                                                                                |
| **ffmpeg / ffprobe**        | system       | Bundled in the Modal image. Multi-rendition HLS encode in one pass via `-filter_complex` split.                                                                                                 |
| **Ruff**                    | 0.6          | Linter.                                                                                                                                                                                         |
| **mypy**                    | 1.11         | Type checker, strict mode.                                                                                                                                                                      |
| **pytest / pytest-asyncio** | 8.3 / 0.24   | Test runner.                                                                                                                                                                                    |

### Why these choices?

> **Modal + `uv`** — a Python video pipeline with FFmpeg, Whisper, and multi-gigabyte model downloads is the wrong shape for a $5 VPS. Modal spins up a 16-core / 32 GB container on demand, runs the job, and tears it down. You pay cents per video. `uv` makes the project setup instant: `uv sync` resolves and installs everything in a single deterministic step, no pip cache thrash, no virtualenv activation dance. The combination is the cheapest possible way to run heavy video work for a small platform.

> **Cloudflare services** — R2 has **zero egress fees**, which matters once you start serving HLS segments to a real audience. Cloudflare DNS + proxy hide the VPS origin IP, give you a free CDN in front of every domain, and let you cut traffic at the edge when something goes wrong. The free plan covers all of this for a single site.

> **Redis + BullMQ** — durable, retryable, observable job queues without paying for a managed service. The same Redis instance serves as cache, BullMQ broker, and pub/sub for cross-process signals (e.g. progress updates from the Modal worker back into the API).

> **Next.js 16 + React 19 + RSC** — server components mean most pages ship zero JavaScript. The admin and learner frontends feel instant on slow networks because the data round-trip is a single RSC payload, not a `useEffect` waterfall.

> **TanStack Query + Zustand** — Query owns server state (refetch, invalidation, mutations, optimistic updates). Zustand owns client state (UI prefs, draft notes, player settings). They don't overlap. Zustand is ~1 KB; Redux Toolkit would be 100× the weight for the same job.

> **shadcn/ui + Base UI** — components are copied into your repo, not installed as a black-box dependency. You can read the source, change the variant, swap the icon set. Base UI primitives give you the accessibility behavior (focus management, keyboard nav, ARIA) for free; shadcn layers the Tailwind styling on top.

> **Vidstack + hls.js** — Vidstack is the player framework (controls, captions, a11y, theming). hls.js is the engine. The split means the player is the same in any framework and the engine is the same on any browser.

> **Better Auth** — batteries-included auth that ships with the role/permission model we need. Replacing the email/password flow or adding GitHub OAuth is a one-line config change.

> **Prisma 7** — schema-first, typed client, first-class migrations. The schema split (`auth.prisma` + `domain.prisma`) keeps the auth tables physically separate from the LMS tables, which makes future work like read-replica routing or schema-level sharding easier.

> **PostgreSQL** — the most boring, most powerful, most portable relational DB. Hosted separately from the VPS so the database survives a VPS rebuild.

> **Caddy** — automatic HTTPS via Let's Encrypt, zero-config reverse proxy, sane defaults. The Caddyfile is ten lines; nginx would be fifty.

> **PM2** — four Node processes (`server`, `admin-web`, `lms-web`, `stripe-webhook`), auto-restart on crash, log rotation, zero-downtime reloads. One process supervisor instead of four systemd units.

> **REST Client (VS Code)** — the API is exercised by hand during development via a `.http` file in the repo. No Postman, no Insomnia, no extra app to keep in sync.

> **Git** — the only VCS that matters. Trunk-based development, conventional commits, PRs reviewed by humans (and by AI agents, when asked).

> **ExCloud VPS** — a single Linux VM with a public IP. The whole stack — API, three Next apps, docs site, marketing site, Redis, Caddy — runs on one box. Caddy terminates TLS and reverse-proxies to each port.

> **Squarespace domain + Cloudflare DNS** — the domain is registered at Squarespace for convenience, but the nameservers point to Cloudflare so all DNS, proxying, and TLS live in one place.

> **FFmpeg + faster-whisper** — the canonical open-source stack for video transcoding and ASR. Both are CPU-only at the resolutions and qualities we need, which keeps the Modal bill low.

---

## 🌐 Infrastructure & Hosting

```text
                                 ┌──────────────────┐
                                 │  Cloudflare DNS  │
                                 │  (proxy + CDN)   │
                                 └────────┬─────────┘
                                          │  HTTPS
            ┌─────────────────────────────┼─────────────────────────────┐
            │                             │                             │
   lms.64kbits.com          admin-lms.64kbits.com          api-lms.64kbits.com
   docs.64kbits.com         64kbits.com
            │                             │                             │
            ▼                             ▼                             ▼
   ┌──────────────────────────────────────────────────────────────────────────┐
   │                  ExCloud VPS  (Ubuntu 24.04)                            │
   │                                                                          │
   │   ┌────────┐   ┌────────┐   ┌────────┐   ┌────────┐   ┌──────────────┐  │
   │   │ Caddy  │──▶│:3000  │   │:3001  │   │:3002  │   │:3003  │       │  │
   │   │ :80/443│   │  web  │   │ docs  │   │lms-web│   │admin-web│    │  │
   │   └────┬───┘   └────────┘   └────────┘   └────────┘   └──────────────┘  │
   │        │                                                              │
   │        ▼                                                              │
   │   ┌────────┐   ┌──────────┐   ┌──────────────┐    ┌──────────────┐   │
   │   │ :4000  │──▶│  Redis   │   │  BullMQ jobs │    │  stripe-     │   │
   │   │ server │   │          │   │  (workers)   │    │  webhook     │   │
   │   └────┬───┘   └──────────┘   └──────────────┘    └──────────────┘   │
   │        │                                                              │
   └────────┼──────────────────────────────────────────────────────────────┘
            │ private network
            ▼
   ┌────────────────────┐
   │  PostgreSQL 16     │   (managed DB, separate host)
   └────────────────────┘
            │
            │ outbound HTTPS
            ▼
   ┌────────────────────┐    ┌────────────────────────────────────┐
   │  Cloudflare R2     │    │  Modal (serverless containers)     │
   │  private + CDN     │    │  • FFmpeg HLS encode               │
   │  buckets           │    │  • faster-whisper transcription    │
   └────────────────────┘    │  • Pillow sprite composition       │
                             │  • Cloudflare Queue progress pings │
                             └────────────────────────────────────┘
```

- **Domain:** registered at Squarespace, nameservers pointed to Cloudflare.
- **DNS + Proxy:** Cloudflare. Free plan. Proxies the origin to hide the VPS IP.
- **TLS:** Let's Encrypt certificates issued automatically by Caddy.
- **VPS:** ExCloud (Ubuntu 24.04, Node 24 via `fnm`).
- **Database:** PostgreSQL 16 on a separate host behind a private network.
- **Cache + queue broker:** managed Redis.
- **Object storage:** Cloudflare R2 (two buckets: `lms-private` for raw uploads, `lms-cdn` for public assets).
- **Background work:** `pm2`-managed Node processes on the VPS, plus ephemeral Modal containers for video processing.
- **CI / CD:** `pnpm run verify` (check-types + lint + build) is the canonical pre-push check. Deployment is `git pull && pnpm install && pnpm build && pm2 reload all`.

---

## 💻 Local Development

### Prerequisites

- **Node** ≥ 18 (we test on Node 24)
- **pnpm** 11
- **Python** 3.12 _(only for `apps/modal`)_
- **uv** 0.5+ _(only for `apps/modal`)_
- **PostgreSQL** 16 reachable from your machine
- **Redis** 7+ reachable from your machine
- A **Modal** account _(only if you want to run the video pipeline against a Modal container)_

### First-run

```bash
git clone <repo>
cd lms-monorepo-v2
pnpm install
cp apps/server/.env.example apps/server/.env
cp packages/db/.env.example packages/db/.env
# ... fill in DATABASE_URL, REDIS_URL, R2_*, STRIPE_*, etc.
pnpm db:migrate
pnpm dev
```

`pnpm dev` starts every app in parallel via Turborepo. Each app is on its own port:

| App         | Port | Status |
| ----------- | ---- | ------ |
| `web`       | 3000 | dummy  |
| `docs`      | 3001 | dummy  |
| `lms-web`   | 3002 | active |
| `admin-web` | 3003 | active |
| `server`    | 4000 | active |

### Modal pipeline (optional)

```bash
cd apps/modal
uv sync
cp .env.example .env   # fill in R2_*
uv run lms-modal-dev   # → http://localhost:8000/process
# or
uv run modal serve src/lms_modal/app.py
```

### API exploration

A `requests.http` (or `.rest`) file at the repo root lets you hit the API with the **REST Client** VS Code extension. No Postman required.

---

## 🚀 Deployment

Single-VPS deploy via `pm2`:

```bash
# On the VPS, as the deploy user
cd ~/lms-monorepo-v2
git pull
pnpm install --frozen-lockfile
pnpm build
pm2 reload all
```

`pm2` is configured (via `ecosystem.config.cjs`) to run four processes:

| Name             | Command                                           |
| ---------------- | ------------------------------------------------- |
| `server`         | `node apps/server/dist/index.js`                  |
| `admin-web`      | `next start -p 3003 -H 0.0.0.0`                   |
| `lms-web`        | `next start -p 3002 -H 0.0.0.0`                   |
| `stripe-webhook` | `node apps/server/dist/workers/stripe-webhook.js` |

Caddy sits in front, terminates TLS, and reverse-proxies each subdomain to the matching port. See `infra/Caddyfile`.

Modal deploy:

```bash
cd apps/modal
uv run modal deploy -m src/lms_modal/app.py
```

Database migrations:

```bash
pnpm db:migrate       # dev
pnpm db:deploy        # CI / prod
```

---

## 📜 Scripts

Run from the repo root.

| Script             | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `pnpm dev`         | Starts every app in watch mode.                              |
| `pnpm build`       | Builds every app and package.                                |
| `pnpm lint`        | Runs ESLint across the whole repo.                           |
| `pnpm format`      | Runs Prettier with `--write` on `**/*.{ts,tsx,md}`.          |
| `pnpm check-types` | Runs `tsc --noEmit` in every package and app.                |
| `pnpm verify`      | `check-types && lint && build`. Run before pushing.          |
| `pnpm db:generate` | Runs `prisma generate`.                                      |
| `pnpm db:migrate`  | Runs `prisma migrate dev` against the configured DB.         |
| `pnpm db:push`     | Pushes the schema without a migration (dev only).            |
| `pnpm db:reset`    | Drops and recreates the dev DB.                              |
| `pnpm db:studio`   | Opens Prisma Studio in the browser.                          |
| `pnpm prepare`     | Installs Husky hooks (runs automatically on `pnpm install`). |

---

## 🌐 API Conventions

- **Versioned from day one:** all routes live under `/api/v1/...`.
- **Auth:** Better Auth session cookie. The Express middleware loads the session and attaches `req.user` and `req.session`.
- **Authorization:** every protected route uses `requirePermission(resource, action)` middleware. Superadmin-only operations use `requireSuperadmin`.
- **Validation:** every request body, query, and params is parsed through a Zod schema via the `validate(schema)` middleware.
- **Errors:** all thrown errors are `AppError` subclasses (`NotFoundError`, `ValidationError`, `UnauthorizedError`, `ForbiddenError`, `ConflictError`, ...). The centralized error handler returns `{ success: false, error: { message } }` with the correct HTTP status.
- **Pagination:** list endpoints return `{ success: true, data: { items: [...], nextCursor: "..." | null } }`.
- **Idempotency:** mutations accept an `Idempotency-Key` header for safe retries.

---

## ⚙️ Background Jobs

Two workers run as `pm2` processes on the VPS, plus a Modal function for the heavy video work:

| Worker                      | Queue            | Concurrency | Responsibility                                                                   |
| --------------------------- | ---------------- | ----------- | -------------------------------------------------------------------------------- |
| `video`                     | BullMQ `video`   | 10          | Calls the Modal `/process` endpoint, mirrors progress back via Cloudflare Queue. |
| `cloudflare-queue-consumer` | Cloudflare Queue | n/a         | Polls the CF Queue, writes progress to the BullMQ job, triggers completion.      |
| `stripe-webhook`            | BullMQ `webhook` | 5           | Processes Stripe events, updates payments, fulfills enrollments.                 |

The Modal function itself is a long-running FastAPI app hosted on a 16-core / 32 GB CPU container. Concurrency is capped at 10 simultaneous containers; cold start is dominated by the ~1.5 GB Whisper model download.

---

## 🎬 Video Processing Pipeline

The pipeline is triggered when an admin uploads a new course video:

1. The browser uploads the raw MP4 to the server, which streams it to the **private** R2 bucket under `videos/source/{id}/source.mp4`.
2. The server enqueues a BullMQ `video` job.
3. The `video` worker calls `POST https://<app>.modal.run/process` with the source key.
4. Modal:
   - Downloads the source.
   - Probes with `ffprobe`.
   - Generates the main poster at ~10% of the timeline.
   - Generates a 10×10 hover-scrub sprite + WebVTT cue file.
   - Extracts 16 kHz mono audio and runs `faster-whisper` (int8) for transcription.
   - Encodes a multi-rendition HLS ladder (480p / 720p / 1080p / 4K) in a single `ffmpeg` pass with `libx264 preset=slow`.
   - Uploads all artifacts to the private R2 bucket.
   - POSTs progress checkpoints (5, 10, 15, 25, 35, 60, 80, 88, 100) to a **Cloudflare Queue**.
5. The `cloudflare-queue-consumer` worker polls the queue every 1 s and writes the latest progress into the BullMQ job.
6. When Modal returns the final response, the server **lazy-fills** the public CDN bucket (HEAD the CDN, copy from the private bucket on 404) and writes the public URLs to the `Content` row.
7. The admin dashboard sees the job complete; the learner sees the new content on `lms-web`.

**HLS ladder:**

| Rendition | Resolution | Video bitrate | Audio |
| --------- | ---------- | ------------- | ----- |
| 480p      | 854×480    | 800 kbps      | 96 k  |
| 720p      | 1280×720   | 2.5 Mbps      | 128 k |
| 1080p     | 1920×1080  | 5 Mbps        | 192 k |
| 4K        | 3840×2160  | 15 Mbps       | 192 k |

Codec: `libx264 preset=slow, crf=20, yuv420p`, 6-second segments, `independent_segments` flag. All variant playlists reference segments with flat relative paths — the player resolves them against the CDN base with no URL rewriting.

**Cache headers:**

- Thumbnails, sprites, segments: `public, max-age=31536000, immutable`
- Transcripts, captions: `public, max-age=3600`
- Playlists: `public, max-age=60` (so re-encodes propagate quickly)

---

## 🚧 Future Improvements

A backlog of work that's on the radar but not yet in the repo. Pull requests welcome.

### 1. SSE-based pub/sub for client state updates

Replace the current `GET /job/:id` polling with **Server-Sent Events** streamed from the API.

- New endpoint: `GET /api/v1/events/stream` — keeps a long-lived `text/event-stream` open, authenticated via the session cookie.
- Server uses Redis pub/sub internally: workers (BullMQ, Cloudflare Queue consumer, Stripe webhook) publish state changes to a per-tenant channel; the SSE handler subscribes and forwards each event to the matching client.
- Topics: `job.progress`, `enrollment.updated`, `payment.completed`, `content.published`, `notification.created`.
- Frontend hook `useSse<T>(topic)` wraps `EventSource` with auto-reconnect, last-event-id replay, and React Query cache invalidation.
- Benefits: zero polling traffic, near-instant UI updates, no WebSocket infrastructure to run, and Cloudflare's edge proxies SSE cleanly without the buffering tricks WebSockets need.

### 2. R2 object verification step

Add a deterministic post-upload integrity check before kicking off the video job.

- Compute **MD5** of the streamed upload server-side and compare against the R2 `ETag` for single-part uploads (S3-compatible multipart ETags are not raw MD5, so use the `Content-MD5` header for single-part and skip verification for multipart for now).
- After the upload completes, issue a `HEAD` against the just-written object — fail the upload if the size or `Last-Modified` doesn't match what we wrote.
- For multipart uploads, store the per-part MD5 list in the DB and use `CompleteMultipartUpload` with the full part-MD5 list so R2 itself rejects the upload on a hash mismatch.
- Add a periodic background re-verifier (`@lms/queue` job) that re-HEADs every content object once a month and flags missing/corrupt keys for repair.

### 3. In-browser video processing (FFmpeg.wasm)

Move the lighter transcoding tasks into the browser to slash the Modal bill.

- Use **`@ffmpeg/ffmpeg`** (FFmpeg.wasm) loaded as a Web Worker in `lms-web` and `admin-web`.
- Pre-processing use cases the browser can do for free (no GPU/CPU bill on us):
  - **Trim** before upload: pick a sub-range of a long recording.
  - **Re-encode** to a sane bitrate / H.264 baseline profile so the server gets a friendly source.
  - **Generate a low-res preview** for instant admin review while the full HLS ladder encodes on Modal.
- Constraints: 4 GB max WASM heap, single thread by default. For long videos, stream chunks to the server in parallel and let the browser do the _decision_ (trim points, preview) while the heavy lift still happens on Modal.
- Fallback: a feature-detect for `SharedArrayBuffer` — if the response headers don't include the right COOP/COEP, fall back to a "process on server" CTA.

### 4. Cross-platform native app

A single first-party client for iOS, Android, desktop (Windows, macOS, Linux), and the web, sharing one codebase.

- **Stack:** [Tauri 2](https://tauri.app/) (Rust + system webview) for desktop + mobile, plus the existing `lms-web` for the browser. One Rust core, one TypeScript UI layer, four targets from one repo.
- **Why Tauri over Electron:** ~10 MB install vs ~150 MB, ~1/10 the RAM, no Chromium, no V8 — just the OS webview (WebKit, Blink, WebView2).
- **Offline mode:** cache HLS segments (with the **AES** key handling described below) for the most recent N lessons per course; expose them through the same `@vidstack/react` player.
- **Push:** APNs / FCM via a small `@lms/queue` worker that bridges to each device token. Web push for the browser variant.
- **Download for offline:** HLS segments + decrypted sidecar, with `getRandomValues`-encrypted local storage, scoped to the device.

### 5. DRM / AES-128 segment encryption

Right now the HLS `.ts` segments are public on the CDN. Anyone with the master playlist URL can download the whole course. Two layered defenses:

- **AES-128 (HLS native, no DRM overhead):**
  - At encode time, FFmpeg's HLS muxer writes a 16-byte key per rendition and an `EXT-X-KEY:METHOD=AES-128` line in the variant playlists.
  - The key file is uploaded to the **private** R2 bucket and never linked to the CDN.
  - A new authenticated endpoint `GET /api/v1/content/:id/key` returns the key only if the requesting user has an active `Enrollment` for the course **and** the request comes from a referrer matching the CDN host (anti-leech). Response has `Cache-Control: private, no-store`.
  - Frontend: hls.js `loader` override or `xhrSetup` swaps the key URL to the authenticated endpoint. Key rotation is supported (`EXT-X-KEY` with a new `IV` per N segments).
- **Widevine / FairPlay / PlayReady (DRM, for premium content):**
  - Server-side shaka-packager integration packs each HLS rendition into **CENC-encrypted DASH** + **HLS with `EXT-X-SESSION-KEY`** using a ContentEncryptionKey.
  - License server: a small FastAPI app on Modal that validates the user's enrollment, signs a short-lived license, and returns the CEK wrapped to the device's DRM client. CEK rotates per-content and per-window.
  - Player: switch from hls.js to **shaka-player** for content with `drmSystems: ['com.widevine.alpha', 'com.microsoft.playready', 'com.apple.fps']`. The license URL is per-user and short-lived.
- **Decision matrix:**
  | Content tier          | Protection                             | Cost / complexity       |
  | --------------------- | -------------------------------------- | ----------------------- |
  | Free preview clip     | Public CDN                             | None                    |
  | Standard course       | AES-128                                | Low                     |
  | Premium / paid course | Widevine + FairPlay + PlayReady (CENC) | Medium (license server) |

### 6. Auth: OAuth + mandatory 2FA for admins

Strengthen the admin surface from "email + password" to "OAuth + TOTP 2FA, no exceptions".

- **OAuth providers:** GitHub and Google for all roles, linked to the existing Better Auth accounts table. Email/password stays as a fallback for `user` only.
- **TOTP 2FA (RFC 6238):** mandatory for any account with `role >= admin` (so `admin` and `superadmin`). Enforced in `requirePermission` middleware: any request to an admin route without a `twoFactorVerified: true` session flag is bounced to `/2fa`. `user` and `maintainer` can opt in but are not forced.
- **Backup codes:** 10 single-use recovery codes generated at enrollment, hashed and stored in `UserTwoFactorBackupCode`. Used once, then invalidated.
- **WebAuthn (passkeys) as a higher tier:** admins can register a platform authenticator (Touch ID, Windows Hello) instead of TOTP. The session cookie gets a `webauthnVerified: true` claim that satisfies the same gate.
- **Audit:** every 2FA enrollment, disable, and recovery-code use writes an `AuditLog` row with the actor, IP, and user agent.

### 7. Device login & session management

Make "where am I logged in" a first-class feature.

- **Device sessions:** every session record (already in Better Auth's `Session` table) is enriched with a parsed `User-Agent` (browser, OS, version) and the GeoIP country from the request IP at login. Display name derived from UA (e.g. "Chrome on macOS").
- **Active sessions UI:** `/settings/sessions` lists every active session for the current user — device, browser, IP, country, last-active timestamp, "this device" badge.
- **Revoke:** any session can be revoked from the list. Revocation invalidates the session row and writes a "session revoked" entry to the audit log. The current session cannot be revoked from the same UI (use logout instead).
- **New-device alert:** on a session creation from a new IP/device, enqueue a notification (`@lms/queue`) that emails the user with a "was this you? revoke if not" link. The link is single-use, signed, and expires in 1 hour.
- **Step-up auth for sensitive actions:** changing email, password, 2FA settings, or revoking sessions requires a fresh 2FA challenge (TOTP or WebAuthn) within the last 5 minutes — the session claim is updated on success.

### 8. Smaller wins

- **Replace Morgan with Pino-HTTP in production** (dev-only today).
- **OpenTelemetry** spans from `server` → BullMQ → Modal → Cloudflare Queue, exported to a self-hosted Tempo or to Cloudflare's analytics engine.
- **Rate limiting** via `@lms/redis`: token bucket per IP and per user, surfaced as `429` with `Retry-After`.
- **S3-compatible multipart upload** from the browser to R2 directly, bypassing the VPS for the bandwidth hop.
- **Storybook** for `@lms/ui` components.

---

## 🤝 Contributing

1. Create a feature branch from `main`.
2. Make small, focused commits. Conventional Commits style (`feat: …`, `fix: …`, `chore: …`).
3. Run `pnpm verify` before pushing. CI runs the same.
4. Open a PR. Self-review by your favorite AI agent is encouraged before review.
5. See `AGENTS.md` at the repo root and the per-app `AGENTS.md` files for conventions.

**Commit style:** imperative mood, ≤50 char subject, body only when the _why_ is non-obvious. Example:

```text
fix(admin): use https scheme in NEXT_PUBLIC_API_URL

Mixed content blocked the auth fetch on the login page.
```

---

## 📄 License

Proprietary. All rights reserved.
