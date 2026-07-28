"use client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
  }
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "OPERATOR" | "WORKER";
  workerId?: string;
};

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("cleanops_token");
}

export function getUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("cleanops_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    window.localStorage.removeItem("cleanops_user");
    window.localStorage.removeItem("cleanops_token");
    return null;
  }
}

function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("cleanops_token");
  window.localStorage.removeItem("cleanops_user");
}

function friendlyMessage(statusCode: number, body: string) {
  try {
    const parsed = JSON.parse(body) as { message?: string | string[]; error?: string; statusCode?: number };
    const message = Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message;
    if (statusCode === 401) return "Sessão expirada, faça login novamente.";
    return message || parsed.error || "Erro na API";
  } catch {
    if (statusCode === 401) return "Sessão expirada, faça login novamente.";
    return body || "Erro na API";
  }
}

export function getErrorMessage(error: unknown) {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return "Não foi possível concluir a operação.";
}

export function isUnauthorized(error: unknown) {
  return error instanceof ApiError && error.statusCode === 401;
}

export function redirectToLogin(message = "Sessão expirada, faça login novamente.") {
  if (typeof window === "undefined") return;
  clearSession();
  window.sessionStorage.setItem("cleanops_auth_message", message);
  window.location.assign("/login");
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  if (!response.ok) {
    const text = await response.text();
    const message = friendlyMessage(response.status, text);
    if (response.status === 401 && path !== "/auth/login") {
      redirectToLogin(message);
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function login(email: string, password: string) {
  const data = await api<{ accessToken: string; user: SessionUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  window.localStorage.setItem("cleanops_token", data.accessToken);
  window.localStorage.setItem("cleanops_user", JSON.stringify(data.user));
  return data.user;
}

export function logout() {
  clearSession();
  window.location.href = "/login";
}
