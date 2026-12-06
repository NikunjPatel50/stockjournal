import { NextResponse, type NextRequest } from "next/server";
import { APIError } from "better-auth/api";
import { mapBetterAuthUser } from "@/lib/session";
import { verifyEmailOtp } from "@/lib/auth-otp";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    otp?: string;
  } | null;

  if (!body?.email || !body.otp) {
    return NextResponse.json({ error: "Email and code required" }, { status: 400 });
  }

  try {
    const result = await verifyEmailOtp(
      {
        email: body.email,
        otp: body.otp,
      },
      request.headers
    );

    if (!result?.token || !result.user) {
      return NextResponse.json({ error: "Verification failed" }, { status: 400 });
    }

    return NextResponse.json({
      token: result.token,
      user: mapBetterAuthUser({
        ...result.user,
        createdAt: new Date(result.user.createdAt),
      }),
    });
  } catch (error) {
    const message =
      error instanceof APIError ? error.message : "Invalid or expired code";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}