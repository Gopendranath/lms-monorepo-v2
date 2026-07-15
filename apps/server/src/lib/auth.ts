import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { prisma } from "@lms/db";
import { env } from "../config/env.js";
import { ac, roles } from "./permissions.js";

const isProd = env.NODE_ENV === "production";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  trustedOrigins: env.CORS_ORIGIN,
  emailAndPassword: {
    enabled: true,
  },
  advanced: {
    cookiePrefix: "better-auth",
    useSecureCookies: isProd,
    crossSubDomainCookies: isProd
      ? { enabled: true, domain: ".64kbits.com" }
      : { enabled: false },
    defaultCookieAttributes: {
      sameSite: isProd ? "none" : "lax",
      secure: isProd,
      httpOnly: true,
      path: "/",
    },
  },
  plugins: [
    admin({
      ac,
      roles,
      adminRoles: ["superadmin", "admin"],
      defaultRole: "user",
    }),
  ],
});
