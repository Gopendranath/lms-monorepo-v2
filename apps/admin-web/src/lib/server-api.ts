import { cookies } from "next/headers";

type ApiResult<T> =
  { success: true; data: T } | { success: false; error: { message: string } };

export class ServerApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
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

export async function serverFetch<T>(
  path: string,
  options?: RequestInit & {
    params?: Record<string, string | number | boolean | undefined>;
  },
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured");
  }

  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const res = await fetch(
    `${baseUrl}/api/v1${path}${buildSearchParams(options?.params)}`,
    {
      ...options,
      headers: {
        Cookie: cookieHeader,
        "Content-Type": "application/json",
        ...options?.headers,
      },
    },
  );

  const body: ApiResult<T> = await res.json();

  if (!body.success) {
    throw new ServerApiError(body.error.message, res.status);
  }

  return body.data;
}
