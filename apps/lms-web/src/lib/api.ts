type ApiResult<T> =
  { success: true; data: T } | { success: false; error: { message: string } };

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // `cache: "no-store"` prevents the browser from serving a stale
  // enrollment / payment status when the underlying row has just been
  // updated by a webhook. Without this the dashboard and course detail
  // pages can show `pending_payment` for minutes after a successful
  // payment because the GET response is being served from the HTTP cache.
  const res = await fetch(`/api/v1${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  const body: ApiResult<T> = await res.json();

  if (!body.success) {
    throw new ApiError(body.error.message, res.status);
  }

  return body.data;
}

function api(path: string) {
  return {
    get: <T>(
      params?: Record<string, string | number | boolean | undefined>,
    ) => {
      const search = params
        ? "?" +
          new URLSearchParams(
            Object.entries(params)
              .filter(([, v]) => v != null)
              .map(([k, v]) => [k, String(v)]),
          ).toString()
        : "";
      return request<T>(`${path}${search}`);
    },
    post: <T>(body?: unknown) =>
      request<T>(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      }),
    put: <T>(body?: unknown) =>
      request<T>(path, {
        method: "PUT",
        body: body ? JSON.stringify(body) : undefined,
      }),
    patch: <T>(body?: unknown) =>
      request<T>(path, {
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined,
      }),
    delete: <T>(body?: unknown) =>
      request<T>(path, {
        method: "DELETE",
        body: body ? JSON.stringify(body) : undefined,
      }),
  };
}

export { api, ApiError };
export type { ApiResult };
