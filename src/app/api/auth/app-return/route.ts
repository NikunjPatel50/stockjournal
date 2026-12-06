import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { mobileAppSessionResponse } from "@/lib/mobile-oauth-bridge";
import { publicRequestOrigin } from "@/lib/dev-auth-origin";

/** After email sign-in in the in-app browser, hand the session back to the app. */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.session?.token) {
    const login = new URL("/login?error=exchange_failed&mobile=1", publicRequestOrigin(request));
    return NextResponse.redirect(login);
  }

  const token = session.session.token;
  return mobileAppSessionResponse({
    access_token: token,
    refresh_token: token,
  });
}