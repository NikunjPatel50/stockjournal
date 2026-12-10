import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { oauthUserNeedsEmailVerification } from "@/lib/auth-oauth";
import {
  AUTH_NEXT_COOKIE,
  sanitizeAuthNextPath,
} from "@/lib/auth-next";
import {
  GOOGLE_OAUTH_HINT_COOKIE,
  GOOGLE_OAUTH_HINT_MAX_AGE,
} from "@/lib/google-oauth-hint";
import {
  hasMobileOAuthCookie,
  mobileAppErrorResponse,
  mobileAppSessionResponse,
} from "@/lib/mobile-oauth-bridge";
import { publicRequestOrigin } from "@/lib/dev-auth-origin";
import { mapBetterAuthUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const origin = publicRequestOrigin(request);
  const fromApp =
    hasMobileOAuthCookie(request) || request.nextUrl.searchParams.get("mobile") === "1";

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    if (fromApp) return mobileAppErrorResponse("exchange_failed");
    return NextResponse.redirect(
      new URL("/login?error=exchange_failed", origin)
    );
  }

  const user = mapBetterAuthUser(session.user);
  const needsVerification = oauthUserNeedsEmailVerification(user);

  if (user.email && needsVerification) {
    try {
      await fetch(new URL("/api/auth/email-otp/send-verification-otp", origin), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: request.headers.get("cookie") ?? "",
        },
        body: JSON.stringify({ email: user.email, type: "email-verification" }),
      });
    } catch (err) {
      console.error("[oauth] resend verification failed:", err);
    }

    await auth.api.signOut({ headers: request.headers });

    const verifyUrl = new URL("/login", origin);
    verifyUrl.searchParams.set("verify", user.email);
    verifyUrl.searchParams.set("oauth", "1");
    verifyUrl.searchParams.set(
      "message",
      "Enter the 6-digit code we emailed you to finish creating your account."
    );
    return NextResponse.redirect(verifyUrl);
  }

  if (fromApp) {
    const token = session.session?.token;
    if (token) {
      return mobileAppSessionResponse({
        access_token: token,
        refresh_token: token,
      });
    }
    return mobileAppErrorResponse("exchange_failed");
  }

  const authNext =
    sanitizeAuthNextPath(request.cookies.get(AUTH_NEXT_COOKIE)?.value) ??
    sanitizeAuthNextPath(request.nextUrl.searchParams.get("next"));

  const response = NextResponse.redirect(
    new URL(authNext ?? "/dashboard", origin)
  );
  response.cookies.delete(AUTH_NEXT_COOKIE);

  if (user.email) {
    response.cookies.set(GOOGLE_OAUTH_HINT_COOKIE, user.email, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_OAUTH_HINT_MAX_AGE,
    });
  }

  return response;
}