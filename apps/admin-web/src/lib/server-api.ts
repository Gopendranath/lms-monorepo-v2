import { headers } from "next/headers";

type ApiResult<T> =
  { success: true; data: T } | { success: false; error: { message: string } };

export class ServerApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ServerApiError";
  }
}

function buildSearchParams(
  params?: Record<string, string | number | boolean | undefined>,
) {
  if (!params) return "";
  const entries = Object.entries(params).filter(([, v]) => v != null);
  if (entries.length === 0) return "";
  return (
    "?" +
    new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
  );
}

async function selfOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3003";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_APP_URL ?? `${proto}://${host}`;
}

export async function serverFetch<T>(
  path: string,
  options?: RequestInit & {
    params?: Record<string, string | number | boolean | undefined>;
  },
): Promise<T> {
  const origin = await selfOrigin();
  const h = await headers();
  const cookie = h.get("cookie") ?? "";

  const res = await fetch(
    `${origin}/api/v1${path}${buildSearchParams(options?.params)}`,
    {
      ...options,
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        "X-App": "admin",
        ...options?.headers,
      },
      cache: "no-store",
    },
  );

  const body = (await res.json()) as ApiResult<T>;

  if (!body.success) {
    throw new ServerApiError(body.error.message, res.status);
  }

  return body.data;
}
