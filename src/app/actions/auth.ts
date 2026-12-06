"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import {
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  sendVerificationOtp,
  verifyEmailOtp,
} from "@/lib/auth-otp";
import { mapBetterAuthUser } from "@/lib/session";

function authErrorMessage(error: unknown, fallback: string) {
  if (error instanceof APIError) {
    return error.message?.trim() || fallback;
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: string }).message;
    if (message?.trim()) return message.trim();
  }
  return fallback;
}

function needsEmailVerification(message: string) {
  const lower = message.toLowerCase();
  return (
    lower.includes("email not verified") ||
    lower.includes("not verified") ||
    lower.includes("verify")
  );
}

export async function signInAction(input: {
  email: string;
  password: string;
}) {
  try {
    const result = await auth.api.signInEmail({
      body: {
        email: input.email,
        password: input.password,
      },
      headers: await headers(),
    });

    const user = result.user;
    if (!user) {
      return { ok: false as const, error: "Sign in failed" };
    }

    if (!user.emailVerified) {
      await sendVerificationOtp({
        email: input.email,
        type: "email-verification",
      });
      return {
        ok: false as const,
        error: "Verify your email with the 6-digit code we sent you.",
        needsVerification: true,
      };
    }

    return { ok: true as const, user: mapBetterAuthUser(user) };
  } catch (error) {
    const message = authErrorMessage(error, "Sign in failed");
    return {
      ok: false as const,
      error: message,
      needsVerification: needsEmailVerification(message),
    };
  }
}

export async function signUpAction(input: {
  email: string;
  password: string;
  name: string;
}) {
  try {
    await auth.api.signUpEmail({
      body: {
        email: input.email,
        password: input.password,
        name: input.name,
      },
      headers: await headers(),
    });

    await sendVerificationOtp({
      email: input.email,
      type: "email-verification",
    });

    return {
      ok: true as const,
      requireEmailVerification: true as const,
      email: input.email,
    };
  } catch (error) {
    return {
      ok: false as const,
      error: authErrorMessage(error, "Sign up failed"),
    };
  }
}

export async function verifyEmailAction(input: {
  email: string;
  otp: string;
}) {
  try {
    const result = await verifyEmailOtp({
      email: input.email,
      otp: input.otp,
    });

    if (!result.user) {
      return {
        ok: false as const,
        error: "Invalid or expired verification code",
      };
    }

    return {
      ok: true as const,
      user: mapBetterAuthUser({
        ...result.user,
        createdAt: new Date(result.user.createdAt),
      }),
    };
  } catch (error) {
    return {
      ok: false as const,
      error: authErrorMessage(error, "Invalid or expired verification code"),
    };
  }
}

export async function resendVerificationAction(input: { email: string }) {
  try {
    await sendVerificationOtp({
      email: input.email,
      type: "email-verification",
    });
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: authErrorMessage(error, "Could not resend verification code"),
    };
  }
}

export async function sendResetPasswordAction(input: { email: string }) {
  try {
    await requestPasswordResetOtp(input.email);
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: authErrorMessage(error, "Could not send reset code"),
    };
  }
}

export async function resetPasswordWithOtpAction(input: {
  email: string;
  code: string;
  newPassword: string;
}) {
  try {
    await resetPasswordWithOtp({
      email: input.email,
      otp: input.code,
      password: input.newPassword,
    });
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: authErrorMessage(error, "Invalid or expired reset code"),
    };
  }
}

export async function changePasswordAction(input: {
  code: string;
  newPassword: string;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.email) {
    return {
      ok: false as const,
      error: "You must be signed in to change your password",
    };
  }

  return resetPasswordWithOtpAction({
    email: session.user.email,
    code: input.code,
    newPassword: input.newPassword,
  });
}

export async function sendChangePasswordCodeAction() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.email) {
    return {
      ok: false as const,
      error: "You must be signed in to change your password",
    };
  }

  const result = await sendResetPasswordAction({ email: session.user.email });
  if (!result.ok) return result;

  return { ok: true as const, email: session.user.email };
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}