# Next.js Best Practices

Guidelines for building and maintaining the Next.js applications in this Turborepo monorepo.

## Project Structure

- Use the **App Router** (`app/`) for new features. Prefer `layout.tsx`, `page.tsx`, `loading.tsx`, and `error.tsx` conventions over legacy `pages/`.
- Keep route segments **cohesive**: colocate components, styles, tests, and utilities that are only used by a single route inside its folder.
- Place shared code under `apps/<app>/src/` or in `packages/` when it is reused across apps.

```text
apps/web/
  app/
    (marketing)/          # route groups for layout separation
      page.tsx
      layout.tsx
    dashboard/
      page.tsx
      loading.tsx
      error.tsx
      settings/
        page.tsx
    api/                  # route handlers only
      route.ts
  components/
    ui/                   # reusable presentational components
    features/             # domain-specific components
  lib/
    utils.ts
    api.ts
  styles/
    globals.css
```

## Server vs. Client Components

- Default to **Server Components**. They reduce client-side JavaScript and can access backend resources directly.
- Use a Client Component only when you need:
  - Browser-only APIs (`localStorage`, `window`, etc.)
  - React hooks (`useState`, `useEffect`, etc.)
  - Event listeners and DOM manipulation
  - Third-party client-only libraries
- Mark client components explicitly with `"use client"` at the top of the file.
- Keep Client Components as **leaf components** in the tree when possible. For example, wrap the interactive part of a page in a client component rather than making the entire page client-rendered.

## Data Fetching

- Fetch data in Server Components or Route Handlers, not in `useEffect`.
- Use Next.js cache semantics intentionally:
  - `fetch(..., { next: { revalidate: 60 } })` for ISR-style revalidation.
  - `unstable_cache` or `cache()` from React for deduplicating requests inside a render.
  - `revalidatePath` / `revalidateTag` after mutations.
- Avoid fetching the same data in multiple components. Lift data requirements to a shared Server Component or cache the request.
- Keep database/ORM calls out of Client Components. Use server actions or route handlers for mutations.

## Server Actions

- Place server actions in dedicated `actions.ts` files and mark them with `"use server"`.
- Validate all user input with Zod or a similar schema validator before mutating data.
- Never trust client-sent IDs or user IDs. Re-derive authorization context from the session on the server.
- Return plain objects or use `revalidatePath` / `redirect` instead of returning sensitive server errors to the client.

```ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

const schema = z.object({ title: z.string().min(1) });

export async function createPost(formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  // auth + mutation logic here

  revalidatePath("/posts");
  return { success: true };
}
```

## Performance

- Use `<Image />` from `next/image` for all images. Provide explicit `width`, `height`, and `alt` text. Prefer `priority` for above-the-fold images.
- Use `<Link />` from `next/link` for internal navigation to enable prefetching.
- Lazy load below-the-fold components with `next/dynamic` or `React.lazy`.
- Keep third-party scripts out of the critical path using `next/script` with the appropriate loading strategy (`lazyOnload`, `afterInteractive`, `beforeInteractive`).
- Minimize `"use client"` boundaries; each client boundary ships additional JavaScript to the browser.
- Prefer static rendering. Use `generateStaticParams` for dynamic routes that can be built ahead of time.

## TypeScript & Code Quality

- Keep strict mode enabled in every app/package `tsconfig.json`.
- Avoid `any`. Use `unknown` and narrow types explicitly.
- Use path aliases (`@/components`, `@/lib`) instead of deep relative imports (`../../../`).
- Run the repo-wide checks before pushing:

```sh
pnpm run verify
```

## Styling

- Use Tailwind CSS or CSS Modules for component styles. Avoid global CSS for component-level styling.
- If using Tailwind, rely on utility classes and extract patterns into component abstractions rather than arbitrary values.
- Keep theme tokens in a shared design-system package or in a single source of truth (e.g., `packages/ui`).

## Monorepo Considerations

- Put code reused by more than one app in `packages/` (e.g., `@lms/ui`, `@lms/utils`).
- Do not import app-specific code from another app. Shared packages must stay app-agnostic.
- Use workspace protocol imports (`@lms/ui`) instead of relative paths crossing package boundaries.
- Keep each app's `next.config.*` minimal. Share build tooling configuration via `packages/eslint-config` and `packages/typescript-config`.

## Testing

- Write unit tests for utilities and hooks using Vitest or Jest.
- Use Playwright or Cypress for end-to-end critical user flows.
- Test Server Components by rendering them on the server or by testing the data layer they depend on.

## Deployment & Build

- Treat build warnings as issues to fix; do not ignore them.
- Use `output: "standalone"` only when required by your deployment target.
- Keep environment variables explicit in `.env.example`. Never commit secrets.
- Use `next.config.*` `images.remotePatterns` to allow only trusted external image hosts.

## References

- [Next.js Documentation](https://nextjs.org/docs)
- [React Server Components](https://react.dev/reference/react/server-components)
- [Turborepo Documentation](https://turbo.build/repo/docs)
