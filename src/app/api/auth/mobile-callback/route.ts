import { type NextRequest } from "next/server";
import { redirectToMobileApp, resolveMobileAppRedirect } from "@/lib/mobile-oauth-bridge";

const MOBILE_DEEP_LINK = "swingtradinglog://auth/callback";

/**
 * Dedicated native-app OAuth landing. Always returns to the app scheme.
 */
export async function GET(request: NextRequest) {
  const deepLink = resolveMobileAppRedirect(
    request.nextUrl.searchParams.get("app_redirect") ?? MOBILE_DEEP_LINK
  );
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    if (key === "app_redirect") continue;
    deepLink.searchParams.set(key, value);
  }
  return redirectToMobileApp(deepLink);
}
