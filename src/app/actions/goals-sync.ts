"use server";

import { getCurrentUser } from "@/lib/session";
import {
  deleteGoalById,
  insertGoalRow,
  listGoalIdsForUser,
  listGoalsForUser,
  updateGoalRow,
} from "@/lib/db/goals";
import type { Goal } from "@/lib/goals";
import { goalFromRow, goalToRow } from "@/lib/goals-mapper";

export async function fetchCloudGoals(): Promise<
  | { ok: true; goals: Goal[]; updatedAtMs: number }
  | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Not signed in" };
  }

  const rows = await listGoalsForUser(user.id);
  const goals = rows.map(goalFromRow);
  const updatedAtMs = rows.reduce((max, row) => {
    const ms = row.updated_at ? Date.parse(row.updated_at) : 0;
    return Number.isFinite(ms) ? Math.max(max, ms) : max;
  }, 0);

  return { ok: true, goals, updatedAtMs };
}

export async function saveCloudGoals(
  goals: Goal[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Not signed in" };
  }

  const existingIds = new Set(await listGoalIdsForUser(user.id));
  const nextIds = new Set(goals.map((g) => g.id));

  for (const id of existingIds) {
    if (!nextIds.has(id)) {
      await deleteGoalById(id);
    }
  }

  for (const goal of goals) {
    const row = goalToRow(goal, user.id);
    if (existingIds.has(goal.id)) {
      await updateGoalRow(goal.id, row);
    } else {
      await insertGoalRow(row);
    }
  }

  return { ok: true };
}