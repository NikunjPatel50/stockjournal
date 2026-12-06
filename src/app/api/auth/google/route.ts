import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { AUTH_NEXT_COOKIE, AUTH_NEXT_MAX_AGE, sanitizeAuthNextPath } from "@/lib/auth-next";
import { GOOGLE_OAUTH_HINT_COOKIE } from "@/lib/google-oauth-hint";
import { oauthCallbackRedirect, publicRequestOrigin } from "@/lib/dev-auth-origin";
import { applyMobileOAuthCookie } from "@/lib/mobile-oauth-bridge";

export async function GET(request: NextRequest) {
  const fromApp = request.nextUrl.searchParams.get("mobile") === "1";
  const authNext = sanitizeAuthNextPath(
    request.nextUrl.searchParams.get("next")
  );

  const origin = publicRequestOrigin(request);
  const callbackURL = new URL("/api/auth/oauth-complete", origin);
  if (fromApp) callbackURL.searchParams.set("mobile", "1");
  if (authNext && !fromApp) callbackURL.searchParams.set("next", authNext);

  const pickAccount = request.nextUrl.searchParams.get("pick_account") === "1";
  const loginHint = request.cookies.get(GOOGLE_OAUTH_HINT_COOKIE)?.value?.trim();

  const result = await auth.api.signInSocial({
    body: {
      provider: "google",
      callbackURL: callbackURL.toString(),
      ...(pickAccount ? { additionalParams: { prompt: "select_account" } } : {}),
      ...(!pickAccount && loginHint ? { loginHint } : {}),
    },
    headers: request.headers,
  });

  if (!result?.url) {
    console.error("[oauth] init failed");
    return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
  }

  const response = NextResponse.redirect(result.url);
  applyMobileOAuthCookie(response, fromApp);

  if (authNext && !fromApp) {
    response.cookies.set(AUTH_NEXT_COOKIE, authNext, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: AUTH_NEXT_MAX_AGE,
    });
  }

  return response;
}