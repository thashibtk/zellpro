const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const INTERNAL_API_URL = process.env.INTERNAL_API_URL || PUBLIC_API_URL;

export function getApiBaseUrl(): string {
  return typeof window === "undefined" ? INTERNAL_API_URL : PUBLIC_API_URL;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("zellpro_access_token");
}

export function saveAuthSession(payload: { tokens: { access: string; refresh: string }; store?: unknown }) {
  if (typeof window === "undefined") return;
  localStorage.setItem("zellpro_access_token", payload.tokens.access);
  localStorage.setItem("zellpro_refresh_token", payload.tokens.refresh);
  if (payload.store) {
    localStorage.setItem("zellpro_store", JSON.stringify(payload.store));
  }
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("zellpro_access_token");
  localStorage.removeItem("zellpro_refresh_token");
  localStorage.removeItem("zellpro_store");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  if (!(rest.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      message = errBody.detail || JSON.stringify(errBody);
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
