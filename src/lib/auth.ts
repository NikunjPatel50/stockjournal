import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { bearer, emailOTP } from "better-auth/plugins";
import { oAuthProxy } from "better-auth/plugins/oauth-proxy";
import type { BetterAuthOptions } from "better-auth";
import { Pool } from "pg";
import { sendAuthOtpEmail } from "@/lib/auth-email";

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function authBaseUrl() {
  return (
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000"
  );
}

const PRODUCTION_AUTH_ORIGIN = (
  process.env.BETTER_AUTH_PRODUCTION_URL?.trim() || "https://swingtradinglog.com"
).replace(/\/$/, "");

function authTrustedOrigins() {
  const origins = new Set<string>(["swingtradinglog://"]);
  const add = (value: string | undefined) => {
    if (!value) return;
    try {
      origins.add(new URL(value).origin);
    } catch {
      // Ignore malformed URLs in env.
    }
  };
  add(authBaseUrl());
  add(process.env.NEXT_PUBLIC_APP_URL?.trim());
  add(PRODUCTION_AUTH_ORIGIN);
  add("http://localhost:3000");
  add("http://127.0.0.1:3000");
  return [...origins];
}

function buildAuthOptions(): BetterAuthOptions {
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  const authPool = new Pool({ connectionString: requireEnv("DATABASE_URL") });
  authPool.on("connect", (client) => {
    void client.query("SET search_path TO better_auth, public");
  });

  return {
    database: authPool,
    secret: requireEnv("BETTER_AUTH_SECRET"),
    baseURL: authBaseUrl(),
    trustedOrigins: authTrustedOrigins(),
    advanced: {
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },
    socialProviders:
      googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          }
        : undefined,
    plugins: [
      bearer(),
      emailOTP({
        otpLength: 6,
        sendVerificationOnSignUp: true,
        async sendVerificationOTP({ email, otp, type }) {
          await sendAuthOtpEmail({ email, otp, type });
        },
      }),
      oAuthProxy({ productionURL: PRODUCTION_AUTH_ORIGIN }),
      nextCookies(),
    ],
  };
}

let authInstance: ReturnType<typeof betterAuth> | null = null;

export function getAuth() {
  if (!authInstance) {
    authInstance = betterAuth(buildAuthOptions());
  }
  return authInstance;
}

/** Better Auth instance (lazy singleton). */
export const auth = {
  get api() {
    return getAuth().api;
  },
};