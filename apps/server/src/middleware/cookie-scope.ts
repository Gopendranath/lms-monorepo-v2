import type { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env.js";

type CookieScope = {
  domain: string;
  secure: boolean;
  sameSite: "none" | "lax";
};

const APP_COOKIE_SCOPES: Record<string, CookieScope> = {
  admin: { domain: "admin-lms.64kbits.com", secure: true, sameSite: "none" },
  lms: { domain: "lms.64kbits.com", secure: true, sameSite: "none" },
};

function resolveAppScope(req: Request): CookieScope | null {
  if (env.NODE_ENV !== "production") return null;

  const headerApp = req.headers["x-app"];
  if (typeof headerApp === "string") {
    const scope = APP_COOKIE_SCOPES[headerApp.toLowerCase()];
    if (scope) return scope;
  }

  const origin = req.headers.origin;
  if (typeof origin === "string") {
    if (origin.includes("admin-lms.64kbits.com"))
      return APP_COOKIE_SCOPES.admin!;
    if (origin.includes("lms.64kbits.com")) return APP_COOKIE_SCOPES.lms!;
  }

  return null;
}

function rewriteSetCookie(raw: string, scope: CookieScope): string {
  const parts = raw
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return raw;

  const [nameValue, ...rest] = parts;
  const attrs = new Map<string, string>();
  for (const attr of rest) {
    const eq = attr.indexOf("=");
    const key = (eq === -1 ? attr : attr.slice(0, eq)).trim().toLowerCase();
    const value = eq === -1 ? "" : attr.slice(eq + 1).trim();
    attrs.set(key, value);
  }

  attrs.set("domain", scope.domain);
  attrs.set("path", "/");
  attrs.set("samesite", scope.sameSite);
  attrs.set("httponly", "");
  if (scope.secure) attrs.set("secure", "");

  const rebuilt = [nameValue];
  for (const [k, v] of attrs) {
    rebuilt.push(v ? `${k}=${v}` : k);
  }
  return rebuilt.join("; ");
}

export function cookieScopeByApp(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith("/api/auth/")) return next();

    const scope = resolveAppScope(req);
    if (!scope) return next();

    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = ((name: string, value: unknown) => {
      if (name.toLowerCase() !== "set-cookie") {
        return origSetHeader(name, value as never);
      }
      const cookies = Array.isArray(value)
        ? (value as string[])
        : value
          ? [value as string]
          : [];
      const rewritten = cookies.map((c) => rewriteSetCookie(c, scope));

      const cleared: string[] = [];
      for (const raw of cookies) {
        const namePart = raw.split(";")[0]?.split("=")[0]?.trim();
        if (!namePart) continue;
        const isSecurePrefix = namePart.startsWith("__Secure-");
        const attrs = [
          "max-age=0",
          "path=/",
          "domain=.64kbits.com",
          isSecurePrefix ? "Secure" : "",
          "HttpOnly",
          "SameSite=None",
        ].filter(Boolean);
        cleared.push(`${namePart}=; ${attrs.join("; ")}`);
      }
      return origSetHeader("Set-Cookie", [...rewritten, ...cleared] as never);
    }) as typeof res.setHeader;

    next();
  };
}
