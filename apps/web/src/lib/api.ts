/** Client API central: gestion du token, refresh automatique sur 401, erreurs typées. */
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const store = {
  get access() { return localStorage.getItem("w2c_token"); },
  get refresh() { return localStorage.getItem("w2c_refresh"); },
  set(access: string, refresh?: string) {
    localStorage.setItem("w2c_token", access);
    if (refresh) localStorage.setItem("w2c_refresh", refresh);
  },
  clear() { localStorage.removeItem("w2c_token"); localStorage.removeItem("w2c_refresh"); localStorage.removeItem("w2c_user"); },
};

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  if (!store.refresh) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: store.refresh }),
      });
      if (!r.ok) return false;
      const d = await r.json();
      store.set(d.accessToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(store.access ? { Authorization: `Bearer ${store.access}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Serveur injoignable — vérifiez que l'API est démarrée (port 4000).");
  }
  if (r.status === 401 && !retried && (await tryRefresh())) return request<T>(method, path, body, true);
  if (r.status === 401 && !path.startsWith("/auth/")) {
    store.clear();
    window.dispatchEvent(new Event("w2c:logout"));
  }
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new ApiError(r.status, data?.error ?? `Erreur ${r.status}`, data?.details);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  tokens: store,
};
