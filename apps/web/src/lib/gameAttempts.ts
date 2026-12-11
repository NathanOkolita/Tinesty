export type AttemptBoard = (string | null)[][];
export type AttemptStage = { word: string; initialBoard: AttemptBoard };
export type AttemptWaterfallBatch = { letters: string; columns: number[] };

function developmentPlayerKey(): string {
  let key = localStorage.getItem(LOCAL_STORAGE_KEYS.developmentPlayerKey);
  if (!key) { key = crypto.randomUUID(); localStorage.setItem(LOCAL_STORAGE_KEYS.developmentPlayerKey, key); }
  return key;
}

export async function reserveGameAttempt(apiBase: string | undefined, body: {
  difficulty: string;
  initialBoard?: AttemptBoard;
  lightningStages?: AttemptStage[];
  waterfallSchedule?: AttemptWaterfallBatch[];
  postedBoardId?: string;
}): Promise<string | null> {
  if (!apiBase) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4_000);
  try {
    const response = await fetch(`${apiBase}/game-attempts`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-development-player-key": developmentPlayerKey() },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return ((await response.json()) as { id: string }).id;
  } catch { return null; }
  finally { window.clearTimeout(timer); }
}

export async function invalidateGameAttempt(apiBase: string | undefined, attemptId: string | null): Promise<void> {
  if (!apiBase || !attemptId) return;
  try {
    await fetch(`${apiBase}/game-attempts/${encodeURIComponent(attemptId)}`, {
      method: "DELETE",
      headers: { "x-development-player-key": developmentPlayerKey() },
    });
  } catch {
    // The client still revokes local eligibility immediately when offline.
  }
}
import { LOCAL_STORAGE_KEYS } from "./storageCompatibility";
