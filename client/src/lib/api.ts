/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const { json, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    "X-Requested-With": "SwagataDesk",
    ...(headers as Record<string, string>),
  };

  let body = rest.body;
  if (json !== undefined) {
    reqHeaders["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }

  const res = await fetch(path.startsWith("/") ? path : `/api/v1/${path}`, {
    ...rest,
    headers: reqHeaders,
    body,
    credentials: "include",
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();

  if (!res.ok) {
    const errObj = typeof data === "object" && data?.error ? data.error : null;
    throw new ApiError(
      res.status,
      errObj?.code || "REQUEST_FAILED",
      errObj?.message || `Request failed (${res.status})`,
      errObj?.fields
    );
  }

  return data as T;
}
