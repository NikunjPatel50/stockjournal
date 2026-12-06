const PRODUCTION_ORIGIN = "https://swingtradinglog.com";

function isLoopbackHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/** http://localhost or http://127.0.0.1, including the port. Anything else is ignored. */
export function loopbackOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:") return null;
    if (!isLoopbackHost(url.hostname)) return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Supabase only redirects OAuth back to the production site URL.
 * Loopback sign-in lands on that callback with `dev_origin`, which bounces home.
 */
/** Origin the browser should return to. Behind nginx, Next otherwise uses localhost:3020. */
export function publicRequestOrigin(request: {
  headers: Headers;
  nextUrl: URL;
}): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim() || "";
  const hostname = host.split(":")[0]?.toLowerCase();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : request.nextUrl.protocol.replace(":", "");
  if (hostname && !isLoopbackHost(hostname)) {
    return `${proto}://${host}`;
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) {
    try {
      const url = new URL(configured);
      if (!isLoopbackHost(url.hostname)) return url.origin;
    } catch {
      // Ignore a malformed app URL and use the request origin.
    }
  }
  return request.nextUrl.origin;
}

export function oauthCallbackRedirect(requestOrigin: string): string {
  const origin = new URL(requestOrigin);
  if (!isLoopbackHost(origin.hostname)) {
    return new URL("/api/auth/callback", origin.origin).toString();
  }
  const bridge = new URL("/api/auth/callback", PRODUCTION_ORIGIN);
  bridge.searchParams.set("dev_origin", origin.origin);
  return bridge.toString();
}
