import { NextResponse, type NextRequest } from "next/server";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    name?: string;
  } | null;

  if (!body?.email || !body.password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  try {
    await auth.api.signUpEmail({
      body: {
        email: body.email,
        password: body.password,
        name: body.name?.trim() || "",
      },
      headers: request.headers,
    });

    const origin = new URL(request.url).origin;
    await fetch(`${origin}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: request.headers.get("cookie") ?? "",
      },
      body: JSON.stringify({ email: body.email, type: "email-verification" }),
    });

    return NextResponse.json({ needsVerification: true });
  } catch (error) {
    const message =
      error instanceof APIError ? error.message : "Sign up failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}