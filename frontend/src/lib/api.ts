import { getToken, logout } from "./auth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

let _redirecting = false;

async function request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  // 이미 리다이렉트 중이면 요청 차단
  if (_redirecting) throw new Error("리다이렉트 중");

  const { params, ...init } = options;
  const token = getToken();

  // 토큰 없으면 로그인으로 (인증 API 제외)
  if (!token && typeof window !== "undefined" && !endpoint.includes("/auth/")) {
    _redirecting = true;
    logout();
    throw new Error("인증이 필요합니다.");
  }

  let url = `${BASE_URL}${endpoint}`;
  if (params) {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") sp.append(k, String(v));
    });
    const qs = sp.toString();
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (init.body && !(init.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    if (typeof window !== "undefined" && !_redirecting) {
      _redirecting = true;
      logout();
    }
    throw new Error("인증이 만료되었습니다.");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `요청 실패 (${res.status})`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

function extractItems<T>(response: any): T[] {
  if (Array.isArray(response)) return response;
  if (response?.items && Array.isArray(response.items)) return response.items;
  return [];
}

export const api = {
  get: <T = any>(url: string, params?: Record<string, any>) =>
    request<T>(url, { method: "GET", params }),
  post: <T = any>(url: string, body?: any) =>
    request<T>(url, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  put: <T = any>(url: string, body?: any) =>
    request<T>(url, { method: "PUT", body: body ? JSON.stringify(body) : undefined }),
  patch: <T = any>(url: string, body?: any) =>
    request<T>(url, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: <T = any>(url: string) =>
    request<T>(url, { method: "DELETE" }),
  getItems: <T>(url: string, params?: Record<string, any>) =>
    request<any>(url, { method: "GET", params }).then((r) => extractItems<T>(r)),
};
