"use server";

import { insertChatbotLead } from "@/lib/db/chatbot-leads";

export async function submitChatbotLeadAction(input: {
  email: string;
  questions: unknown;
  pagePath?: string;
}) {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { ok: false as const, error: "Enter a valid email" };
  }

  try {
    await insertChatbotLead({
      email,
      questions: input.questions,
      page_path: input.pagePath?.trim() || null,
    });
    return { ok: true as const };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not save your request";
    return { ok: false as const, error: message };
  }
}