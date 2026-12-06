import { NextResponse, type NextRequest } from "next/server";
import { loopbackOrigin, publicRequestOrigin } from "@/lib/dev-auth-origin";
import {
  isMobileOAuthRequest,
  mobileAppErrorResponse,
  mobileOAuthBridgeResponse,
} from "@/lib/mobile-oauth-bridge";

/** Legacy mobile deep-link bridge (and dev redirect helper). */
export async function GET(request: NextRequest) {
  const origin = publicRequestOrigin(request);
  const devOrigin = loopbackOrigin(request.nextUrl.searchParams.get("dev_origin"));
  if (devOrigin && devOrigin !== origin) {
    const target = new URL("/api/auth/callback", devOrigin);
    for (const [key, value] of request.nextUrl.searchParams) {
      if (key !== "dev_origin") target.searchParams.append(key, value);
    }
    return NextResponse.redirect(target);
  }

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError && isMobileOAuthRequest(request)) {
    return mobileAppErrorResponse(oauthError);
  }

  if (isMobileOAuthRequest(request)) {
    return mobileOAuthBridgeResponse(request);
  }

  const complete = new URL("/api/auth/oauth-complete", origin);
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    complete.searchParams.set(key, value);
  }
  return NextResponse.redirect(complete);
}