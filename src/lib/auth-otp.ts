import { headers } from "next/headers";
type OtpType = "email-verification" | "forget-password" | "sign-in" | "change-email";

async function authPost<T>(
  path: string,
  body: unknown,
  headerSource?: Headers
): Promise<T> {
  const base =
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  const h = headerSource ?? (await headers());
  const cookie = h.get("cookie");
  const response = await fetch(`${base.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) {
    throw new Error(json.message ?? `Auth request failed (${response.status})`);
  }
  return json;
}

/** Plugin route not always typed on auth.api — call the HTTP endpoint directly. */
export async function sendVerificationOtp(input: {
  email: string;
  type: OtpType;
}) {
  await authPost("/api/auth/email-otp/send-verification-otp", {
    email: input.email,
    type: input.type,
  });
}

export async function requestPasswordResetOtp(email: string) {
  await authPost("/api/auth/email-otp/request-password-reset", { email });
}

export async function verifyEmailOtp(
  input: { email: string; otp: string },
  headerSource?: Headers
) {
  return authPost<{
    token: string;
    user: {
      id: string;
      email: string;
      name?: string | null;
      emailVerified: boolean;
      createdAt: string | Date;
    };
  }>("/api/auth/email-otp/verify-email", input, headerSource);
}

export async function resetPasswordWithOtp(input: {
  email: string;
  otp: string;
  password: string;
}) {
  await authPost("/api/auth/email-otp/reset-password", input);
}