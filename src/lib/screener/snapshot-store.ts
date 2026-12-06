import {
  getScreenerSnapshot,
  upsertScreenerSnapshot,
} from "@/lib/db/screener-snapshots";

export type ScreenerSnapshotRecord<T> = {
  sessionDate: string;
  payload: T;
  updatedAt: string;
};

let snapshotStoreState: "unknown" | "up" | "down" = "unknown";

function markStoreError(message: string | undefined): boolean {
  if (message && /screener_snapshots|schema cache|relation/i.test(message)) {
    snapshotStoreState = "down";
    return true;
  }
  return false;
}

export function isScreenerSnapshotStoreUp() {
  return snapshotStoreState !== "down";
}

export async function readScreenerSnapshot<T>(
  snapshotKey: string
): Promise<ScreenerSnapshotRecord<T> | null> {
  if (snapshotStoreState === "down") return null;

  try {
    const data = await getScreenerSnapshot(snapshotKey);
    if (!data) return null;

    snapshotStoreState = "up";
    return {
      sessionDate: String(data.session_date),
      payload: data.payload as T,
      updatedAt: String(data.updated_at),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    if (message && !markStoreError(message)) {
      console.error("[screener/snapshot] read", snapshotKey, message);
    }
    return null;
  }
}

export async function writeScreenerSnapshot<T>(
  snapshotKey: string,
  sessionDate: string,
  payload: T
): Promise<boolean> {
  if (snapshotStoreState === "down") return false;

  try {
    await upsertScreenerSnapshot({
      snapshot_key: snapshotKey,
      session_date: sessionDate,
      payload,
    });
    snapshotStoreState = "up";
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    if (message && !markStoreError(message)) {
      console.error("[screener/snapshot] write", snapshotKey, message);
    }
    return false;
  }
}