import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/tickets",
  "/network",
  "/analytics",
  "/escalations",
  "/profile",
  "/admin",
];

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectTo(request: NextRequest, pathname: string, nextTarget?: string) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = pathname;
  redirectUrl.search = "";
  if (nextTarget) redirectUrl.searchParams.set("next", nextTarget);
  return NextResponse.redirect(redirectUrl);
}

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // The setup screen stays reachable before Supabase is configured.
  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  const { pathname, search } = request.nextUrl;

  if (pathname === "/setup") {
    return redirectTo(request, "/");
  }

  // Fast path: without a Supabase cookie there is no session to verify or
  // refresh, avoiding client creation and extra server renders on public hits.
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasAuthCookie) {
    if (pathname === "/") {
      return redirectTo(request, "/login");
    }
    if (isProtected(pathname)) {
      return redirectTo(request, "/login", `${pathname}${search}`);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data: claimsData } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(claimsData?.claims?.sub);

  if (pathname === "/") {
    return redirectTo(request, isAuthenticated ? "/dashboard" : "/login");
  }

  if (!isAuthenticated && isProtected(pathname)) {
    return redirectTo(request, "/login", `${pathname}${search}`);
  }

  if (
    isAuthenticated &&
    (pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/forgot-password")
  ) {
    return redirectTo(request, "/dashboard");
  }

  return response;
}
