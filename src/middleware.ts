import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig, getHomeRouteForRole } from "@/lib/auth-config";

const { auth } = NextAuth(authConfig);

const AUTH_ROUTES = ["/login", "/register"];
const CUSTOMER_ONLY_PREFIXES = ["/dashboard", "/booking", "/bookings", "/packages"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const session = req.auth;
  const role = session?.user?.role;

  // 1) User sudah login mengakses /login atau /register -> arahkan ke home role-nya
  if (AUTH_ROUTES.includes(pathname)) {
    if (role) {
      return NextResponse.redirect(new URL(getHomeRouteForRole(role), req.url));
    }
    return NextResponse.next();
  }

  // 2) Rute /profile -> wajib login, semua role diizinkan
  if (matchesPrefix(pathname, "/profile")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 3) Zona Customer (/dashboard, /booking/*, /bookings/*, /packages)
  if (CUSTOMER_ONLY_PREFIXES.some((p) => matchesPrefix(pathname, p))) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "CUSTOMER") {
      return NextResponse.redirect(new URL(getHomeRouteForRole(role), req.url));
    }
    return NextResponse.next();
  }

  // 4) Zona Operator (/operator/*) -> OPERATOR & ADMIN
  if (matchesPrefix(pathname, "/operator")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "OPERATOR" && role !== "ADMIN") {
      return NextResponse.rewrite(new URL("/forbidden", req.url));
    }
    return NextResponse.next();
  }

  // 5) Zona Admin (/admin/*) -> ADMIN saja
  if (matchesPrefix(pathname, "/admin")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "ADMIN") {
      return NextResponse.rewrite(new URL("/forbidden", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/login",
    "/register",
    "/profile/:path*",
    "/dashboard/:path*",
    "/booking/:path*",
    "/bookings/:path*",
    "/packages/:path*",
    "/operator/:path*",
    "/admin/:path*",
  ],
};
