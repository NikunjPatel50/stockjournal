import { NextResponse, type NextRequest } from "next/server";

const MOBILE_DEEP_LINK = "swingtradinglog://auth/callback";
const ANDROID_PACKAGE = "com.swingtradinglog.app";
export const MOBILE_OAUTH_COOKIE = "stl_mobile_oauth";
export const MOBILE_OAUTH_COOKIE_MAX_AGE = 10 * 60;

/** Only bounce OAuth back into this app or Expo Go. */
export function resolveMobileAppRedirect(value: string | null): URL {
  const fallback = new URL(MOBILE_DEEP_LINK);
  if (!value) return fallback;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fallback;
  }
  const standalone =
    url.protocol === "swingtradinglog:" && url.hostname === "auth" && url.pathname === "/callback";
  const expoGo =
    (url.protocol === "exp:" || url.protocol === "exps:") &&
    url.pathname.includes("/auth/callback");
  if (!standalone && !expoGo) return fallback;
  return url;
}

export function isMobileOAuthRequest(request: NextRequest): boolean {
  return Boolean(request.nextUrl.searchParams.get("app_redirect"));
}

export function hasMobileOAuthCookie(request: NextRequest): boolean {
  return request.cookies.get(MOBILE_OAUTH_COOKIE)?.value === "1";
}

export function applyMobileOAuthCookie(response: NextResponse, enabled: boolean) {
  if (enabled) {
    response.cookies.set(MOBILE_OAUTH_COOKIE, "1", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: MOBILE_OAUTH_COOKIE_MAX_AGE,
    });
    return;
  }
  response.cookies.delete(MOBILE_OAUTH_COOKIE);
}

/** True when OAuth was started from the web app (PKCE verifier lives in cookies). */
export function hasWebOAuthCookies(request: NextRequest): boolean {
  return request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
}

function androidIntentUrl(deepLink: URL) {
  const path = `${deepLink.host}${deepLink.pathname}${deepLink.search}`;
  return `intent://${path}#Intent;scheme=${deepLink.protocol.replace(":", "")};package=${ANDROID_PACKAGE};end`;
}

/**
 * Hand the auth code back to the native app. Custom Tabs close on a 302 to the
 * app scheme. Chrome on Android also gets an intent:// link. A visible button
 * covers the case where the browser blocks automatic redirects.
 */
export function redirectToMobileApp(deepLink: URL) {
  const target = deepLink.toString();
  const intent = androidIntentUrl(deepLink);
  const safeTarget = target.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="refresh" content="0;url=${safeTarget}" />
  <title>Returning to SwingTradingLog…</title>
  <style>
    body {
      font-family: system-ui, sans-serif;
      display: grid;
      place-items: center;
      min-height: 100vh;
      margin: 0;
      background: #0f1419;
      color: #e5e7eb;
      text-align: center;
      padding: 24px;
    }
    a {
      display: inline-block;
      margin-top: 16px;
      padding: 12px 18px;
      border-radius: 10px;
      background: #10b981;
      color: #04140d;
      font-weight: 700;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <p>Returning to SwingTradingLog…</p>
  <p><a href="${safeTarget}">Open the app</a></p>
  <script>
    (function () {
      var app = ${JSON.stringify(target)};
      var intent = ${JSON.stringify(intent)};
      try { location.replace(app); } catch (e) {}
      setTimeout(function () {
        try { location.replace(intent); } catch (e) {}
      }, 250);
    })();
  </script>
</body>
</html>`;

  const response = new NextResponse(html, {
    status: 302,
    headers: {
      Location: target,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  applyMobileOAuthCookie(response, false);
  return response;
}

export function mobileOAuthBridgeResponse(request: NextRequest) {
  const deepLink = resolveMobileAppRedirect(request.nextUrl.searchParams.get("app_redirect"));
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    if (key === "app_redirect") continue;
    deepLink.searchParams.set(key, value);
  }
  return redirectToMobileApp(deepLink);
}

export function mobileAppSessionResponse(session: {
  access_token: string;
  refresh_token: string;
}) {
  const deepLink = new URL(MOBILE_DEEP_LINK);
  deepLink.searchParams.set("access_token", session.access_token);
  deepLink.searchParams.set("refresh_token", session.refresh_token);
  return redirectToMobileApp(deepLink);
}

export function mobileAppErrorResponse(message: string) {
  const deepLink = new URL(MOBILE_DEEP_LINK);
  deepLink.searchParams.set("error", message);
  return redirectToMobileApp(deepLink);
}
