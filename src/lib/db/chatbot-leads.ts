import { query } from "@/lib/db/pool";

export async function insertChatbotLead(row: {
  email: string;
  questions: unknown;
  page_path: string | null;
}) {
  await query(
    `INSERT INTO public.chatbot_leads (email, questions, page_path)
     VALUES ($1, $2::jsonb, $3)`,
    [row.email, JSON.stringify(row.questions), row.page_path]
  );
}