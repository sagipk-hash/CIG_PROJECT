export const AUTH_STORAGE_KEY = "eventMediaAuth";
// Replace your old export with this:
export const API_BASE_URL = import.meta.env.VITE_API_URL || "https://cig-project-backend.onrender.com";

export function readStoredAuth() {
  const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);

  if (!rawAuth) {
    return null;
  }

  try {
    const parsedAuth = JSON.parse(rawAuth);

    if (!parsedAuth.token || !parsedAuth.user) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    return parsedAuth;
  } catch (error) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function storeAuth(auth) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const contentType = response.headers && response.headers.get
    ? response.headers.get("content-type")
    : "";
  const payload = contentType && contentType.includes("application/json")
    ? await response.json()
    : response.status === 204
      ? {}
      : await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = payload && payload.error && payload.error.message
      ? payload.error.message
      : "Request failed";
    throw new Error(message);
  }

  return payload;
}
