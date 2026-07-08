import type { ReactAuthClient } from "better-auth/react";
import type { BetterAuthClientOptions } from "better-auth";
import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

export const authClient: ReactAuthClient<BetterAuthClientOptions> =
  createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "",
    fetchOptions: {
      credentials: "include",
    },
    plugins: [adminClient()],
  });
