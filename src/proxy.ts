import { NextResponse, type NextRequest } from "next/server";
import { isAuthEnabled, isAuthorized } from "@/lib/auth";

// Runs before every request (except static files) and blocks access without a login or token.
export async function proxy(request: NextRequest) {
  if (!isAuthEnabled() || (await isAuthorized(request))) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the login page/endpoints, shared lists (/s/...), Next.js internals and static files.
  matcher: ["/((?!login|api/auth/|s/|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest).*)"],
};
