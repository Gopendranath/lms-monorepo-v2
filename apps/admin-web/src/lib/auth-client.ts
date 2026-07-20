import type { ReactAuthClient } from "better-auth/react";
import type { BetterAuthClientOptions } from "better-auth";
import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

export const authClient: ReactAuthClient<BetterAuthClientOptions> =
  createAuthClient({
    baseURL: "",
    fetchOptions: {
      credentials: "include",
      headers: { "X-App": "admin" },
    },
    plugins: [adminClient()],
  });
