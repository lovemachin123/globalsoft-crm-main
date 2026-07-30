import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isTokenValid(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1]));
    if (!payload.exp || !payload.sub) return false;
    // 만료 확인
    if (payload.exp * 1000 < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === "/login";
  const isPublicAsset = pathname.startsWith("/images/");

  if (isPublicAsset) return NextResponse.next();

  // /login 페이지는 항상 접근 허용 (무한루프 방지)
  if (isLoginPage) {
    // 유효한 토큰이 있으면 무효 쿠키 정리만 하고 그대로 로그인 페이지 표시
    return NextResponse.next();
  }

  // 토큰 검증
  const valid = token && isTokenValid(token);

  if (!valid) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    // 무효/만료 토큰 쿠키 강제 삭제
    if (token) {
      response.cookies.delete("token");
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg|api).*)"],
};
