import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import {
  devDatabaseUnreachableHtml,
  isDatabaseConnectionError,
} from "@/lib/db-connectivity";
import { isPublicPath } from "@/lib/public-paths";
import { publicRequestOrigin } from "@/lib/dev-auth-origin";

function withNoIndex(response: NextResponse) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export async function proxy(request: NextRequest) {
  let session;
  try {
    session = await auth.api.getSession({
      headers: request.headers,
    });
  } catch (error) {
    if (
      process.env.NODE_ENV === "development" &&
      isDatabaseConnectionError(error)
    ) {
      return new NextResponse(devDatabaseUnreachableHtml(), {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    throw error;
  }
  const user = session?.user ?? null;

  const { pathname } = request.nextUrl;
  const origin = publicRequestOrigin(request);

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("next", pathname);
    return withNoIndex(NextResponse.redirect(loginUrl));
  }

  if (user && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", origin));
  }

  const response = NextResponse.next({ request });

  if (pathname === "/login" || pathname.startsWith("/login/") || !isPublicPath(pathname)) {
    return withNoIndex(response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};