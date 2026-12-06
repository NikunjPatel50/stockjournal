import { query } from "@/lib/db/pool";

export type FeedbackRow = {
  id: string;
  user_id: string;
  email: string;
  name: string;
  category: string;
  message: string;
  created_at: string;
};

export async function insertFeedback(row: {
  user_id: string;
  email: string;
  name: string;
  category: string;
  message: string;
}) {
  await query(
    `INSERT INTO public.feedback_submissions (user_id, email, name, category, message)
     VALUES ($1, $2, $3, $4, $5)`,
    [row.user_id, row.email, row.name, row.category, row.message]
  );
}

export async function listFeedback(limit: number) {
  const { rows } = await query<FeedbackRow>(
    `SELECT id, user_id, email, name, category, message, created_at
     FROM public.feedback_submissions
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

export async function listFeedbackSummary() {
  const { rows } = await query<Pick<FeedbackRow, "id" | "category" | "created_at">>(
    `SELECT id, category, created_at FROM public.feedback_submissions`
  );
  return rows;
}

export async function listFeedbackEmailsByUser() {
  const { rows } = await query<Pick<FeedbackRow, "user_id" | "email">>(
    `SELECT user_id, email FROM public.feedback_submissions ORDER BY created_at DESC`
  );
  return rows;
}