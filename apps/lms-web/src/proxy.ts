import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
];

const PUBLIC_EXACT = new Set(["/", "/courses"]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/login")) return true;
  if (pathname.startsWith("/register")) return true;
  if (pathname === "/courses" || pathname.startsWith("/courses/")) return true;
  return false;
}

async function verifySession(request: NextRequest): Promise<boolean> {
  const cookie = request.headers.get("cookie");
  if (!cookie) return false;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return false;
  try {
    const res = await fetch(`${apiUrl}/api/auth/get-session`, {
      headers: { cookie, "X-App": "lms" },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { user?: unknown } | null;
    return Boolean(data?.user);
  } catch {
    return false;
  }
}

function clearAuthCookie(response: NextResponse) {
  for (const name of SESSION_COOKIE_NAMES) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      domain: "lms.64kbits.com",
    });
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const publicPath = isPublicPath(pathname);
  const hasValidSession = await verifySession(request);

  if (!hasValidSession && !publicPath) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("from", pathname + search);
    }
    const response = NextResponse.redirect(loginUrl);
    clearAuthCookie(response);
    return response;
  }

  if (hasValidSession && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname + search);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
