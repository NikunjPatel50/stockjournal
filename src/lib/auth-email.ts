import { sendTransactionalEmail } from "@/lib/transactional-email";

type OtpKind =
  | "sign-in"
  | "email-verification"
  | "forget-password"
  | "change-email";

function otpSubject(type: OtpKind) {
  switch (type) {
    case "forget-password":
      return "Your SwingTradingLog password reset code";
    case "sign-in":
      return "Your SwingTradingLog sign-in code";
    case "change-email":
      return "Confirm your new email for SwingTradingLog";
    default:
      return "Verify your SwingTradingLog email";
  }
}

function otpHtml(otp: string, type: OtpKind) {
  const label =
    type === "forget-password"
      ? "password reset"
      : type === "sign-in"
        ? "sign-in"
        : "verification";
  return `<p>Your ${label} code is:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</p>
<p>This code expires soon. If you did not request it, you can ignore this email.</p>`;
}

export async function sendAuthOtpEmail(input: {
  email: string;
  otp: string;
  type: OtpKind;
}) {
  const result = await sendTransactionalEmail({
    to: input.email,
    subject: otpSubject(input.type),
    html: otpHtml(input.otp, input.type),
    text: `Your code is ${input.otp}`,
  });
  if (!result.ok) {
    console.error("[auth-email]", result.error);
    throw new Error(result.error);
  }
}