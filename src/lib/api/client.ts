export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as {
      error?: string | { message?: string };
      message?: string;
    };
    const message =
      (typeof body.message === "string" ? body.message : undefined) ??
      (typeof body.error === "string"
        ? body.error
        : body.error?.message) ??
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status, body);
  }

  return res.json() as Promise<T>;
}

export function buildQuery(
  params: Record<string, string | number | boolean | undefined>
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
