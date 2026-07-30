const TOKEN_KEY = "globalsoft_token";
const USER_KEY = "globalsoft_user";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  custom_role?: string;
  allowed_menus?: string; // JSON array string
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const res = await fetch(`/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "로그인에 실패했습니다.");
  }
  const data = await res.json();
  if (typeof window !== "undefined") {
    localStorage.setItem(TOKEN_KEY, data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    const isSecure = window.location.protocol === "https:";
    document.cookie = `token=${data.access_token}; path=/; max-age=86400${isSecure ? "; SameSite=None; Secure" : "; SameSite=Lax"}`;
  }
  return data.user;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    if (!payload.exp || !payload.sub) {
      forceCleanup();
      return null;
    }
    if (payload.exp * 1000 < Date.now()) {
      forceCleanup();
      return null;
    }
  } catch {
    forceCleanup();
    return null;
  }
  return token;
}

export function getUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  if (!getToken()) return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

/** 모든 인증 데이터를 완전히 제거 */
function forceCleanup() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.clear();
  } catch {}
  // 쿠키 완전 삭제
  const cookieKill = "=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  document.cookie = "token" + cookieKill;
  document.cookie = "token" + cookieKill + "; SameSite=Lax";
  try {
    document.cookie.split(";").forEach((c) => {
      const name = c.trim().split("=")[0];
      if (name) document.cookie = name + cookieKill;
    });
  } catch {}
}

// 다중 logout 호출 방지
let _isLoggingOut = false;

export function logout() {
  if (typeof window === "undefined") return;
  if (_isLoggingOut) return;
  _isLoggingOut = true;

  forceCleanup();

  // 캐시 API 제거
  if (typeof caches !== "undefined") {
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
  }

  // /login으로 직접 이동
  window.location.replace("/login");
}
