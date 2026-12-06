import { query } from "@/lib/db/pool";

export type GoalDbRow = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  category_label: string;
  period: string;
  metric_type: string;
  current_value: string;
  target_value: string;
  start_value: string;
  start_date: string;
  end_date: string;
  status: string;
  auto_track: boolean;
  completed: boolean;
  daily_rate: string;
  unit: string;
  created_at: string;
  updated_at: string;
};

export async function listGoalsForUser(userId: string) {
  const { rows } = await query<GoalDbRow>(
    `SELECT * FROM public.goals WHERE user_id = $1 ORDER BY updated_at DESC`,
    [userId]
  );
  return rows;
}

export async function listGoalIdsForUser(userId: string) {
  const { rows } = await query<{ id: string }>(
    `SELECT id FROM public.goals WHERE user_id = $1`,
    [userId]
  );
  return rows.map((r) => r.id);
}

export async function deleteGoalById(id: string) {
  await query(`DELETE FROM public.goals WHERE id = $1`, [id]);
}

export async function updateGoalRow(id: string, row: Record<string, unknown>) {
  const columns = Object.keys(row).filter((k) => k !== "id" && k !== "user_id");
  if (columns.length === 0) return;
  const sets = columns.map((col, idx) => `${col} = $${idx + 1}`);
  const params = columns.map((col) => row[col]);
  params.push(id);
  await query(
    `UPDATE public.goals SET ${sets.join(", ")} WHERE id = $${params.length}`,
    params
  );
}

export async function insertGoalRow(row: Record<string, unknown>) {
  const columns = Object.keys(row);
  const placeholders = columns.map((_, idx) => `$${idx + 1}`);
  const params = columns.map((col) => row[col]);
  await query(
    `INSERT INTO public.goals (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
    params
  );
}