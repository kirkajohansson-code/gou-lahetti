/**
 * Honkio-compatible API client.
 * - Stores short-lived access token ONLY in memory (never localStorage).
 * - Refresh token lives in an HttpOnly + Secure cookie managed by `/auth/refresh`.
 * - Automatically refreshes and retries once on HTTP 401.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

let inMemoryAccessToken: string | null = null;

export const isApiConfigured = Boolean(API_BASE);

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export async function refreshAccessToken(): Promise<boolean> {
  if (!API_BASE) return false;
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) {
    inMemoryAccessToken = null;
    return false;
  }
  const data = await res.json();
  inMemoryAccessToken = data.access_token ?? null;
  return Boolean(inMemoryAccessToken);
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  retryOn401 = true
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (inMemoryAccessToken) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && retryOn401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch(path, init, false);
    }
  }

  return res;
}
