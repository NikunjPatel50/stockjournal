import { NextResponse, type NextRequest } from "next/server";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { mapBetterAuthUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  if (!body?.email || !body.password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  try {
    const result = await auth.api.signInEmail({
      body: {
        email: body.email,
        password: body.password,
      },
      headers: request.headers,
    });

    if (!result?.token || !result.user) {
      return NextResponse.json({ error: "Sign in failed" }, { status: 401 });
    }

    if (!result.user.emailVerified) {
      return NextResponse.json(
        { error: "Verify your email with the code we sent you.", needsVerification: true },
        { status: 403 }
      );
    }

    return NextResponse.json({
      token: result.token,
      user: mapBetterAuthUser(result.user),
    });
  } catch (error) {
    const message =
      error instanceof APIError ? error.message : "Sign in failed";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}