import { Capacitor } from "@capacitor/core";
import { withTinestyDatabase } from "./nativeDatabase.ts";

const BROWSER_GAME_SAVE_MOCK_KEY = "tinesty:browser-game-saves:v1";

export type LocalGameStatus = "active" | "completed" | "abandoned";

export type LocalGameSave<T> = Readonly<{
  id: string;
  gameId: string;
  profileId: string | null;
  rulesVersion: string;
  status: LocalGameStatus;
  progressLabel?: string;
  state: T;
  createdAt: string;
  updatedAt: string;
}>;

export type LocalGameSaveSummary = Omit<LocalGameSave<never>, "state">;

type LocalGameRow = {
  id?: unknown;
  game_id?: unknown;
  profile_id?: unknown;
  rules_version?: unknown;
  status?: unknown;
  progress_label?: unknown;
  state_json?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function rowsFrom(result: unknown): unknown[] {
  const values = (result as { values?: unknown[] } | undefined)?.values;
  return Array.isArray(values) ? values : [];
}

function isStatus(value: unknown): value is LocalGameStatus {
  return value === "active" || value === "completed" || value === "abandoned";
}

function parseMetadata(value: unknown): Omit<LocalGameSave<unknown>, "state"> & { state: unknown } {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Saved-game metadata is invalid");
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id
    || typeof record.gameId !== "string" || !record.gameId
    || !(record.profileId === null || typeof record.profileId === "string")
    || typeof record.rulesVersion !== "string" || !record.rulesVersion
    || !isStatus(record.status)
    || !(record.progressLabel === undefined || (typeof record.progressLabel === "string" && record.progressLabel.length > 0 && record.progressLabel.length <= 80))
    || typeof record.createdAt !== "string" || !record.createdAt
    || typeof record.updatedAt !== "string" || !record.updatedAt
    || !("state" in record)) {
    throw new Error("Saved-game metadata is invalid");
  }
  return record as Omit<LocalGameSave<unknown>, "state"> & { state: unknown };
}

export function parseBrowserGameSaves(raw: string | null): LocalGameSave<unknown>[] {
  if (raw === null) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Browser game-save data requires recovery");
  }
  if (!Array.isArray(value)) throw new Error("Browser game-save data requires recovery");
  return value.map((entry) => parseMetadata(entry));
}

function browserStorage(): StorageLike {
  if (typeof window === "undefined") throw new Error("Browser game saves require a client environment");
  return window.localStorage;
}

export function writeBrowserGameSave<T>(storage: StorageLike, save: LocalGameSave<T>): void {
  const existing = parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY));
  const next = [...existing.filter(({ id }) => id !== save.id), save]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  storage.setItem(BROWSER_GAME_SAVE_MOCK_KEY, JSON.stringify(next));
}

export function readBrowserGameSave<T>(
  storage: StorageLike,
  id: string,
  validateState: (value: unknown) => T,
): LocalGameSave<T> | null {
  const save = parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY))
    .find((candidate) => candidate.id === id);
  return save ? { ...save, state: validateState(save.state) } : null;
}

export function summarizeBrowserGameSaves(storage: StorageLike, profileId: string | null): LocalGameSaveSummary[] {
  return parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY))
    .filter((save) => save.profileId === profileId)
    .map(({ state: _state, ...summary }) => summary)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function deleteBrowserGameSavesForProfile(storage: StorageLike, profileId: string): void {
  const next = parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY))
    .filter((save) => save.profileId !== profileId);
  storage.setItem(BROWSER_GAME_SAVE_MOCK_KEY, JSON.stringify(next));
}

export function deleteBrowserGameSave(storage: StorageLike, id: string, profileId: string | null): boolean {
  const existing = parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY));
  const next = existing.filter((save) => !(save.id === id && save.profileId === profileId));
  if (next.length === existing.length) return false;
  storage.setItem(BROWSER_GAME_SAVE_MOCK_KEY, JSON.stringify(next));
  return true;
}

export function deleteLocalPlayerBrowserGames(profileId: string): void {
  if (!Capacitor.isNativePlatform()) deleteBrowserGameSavesForProfile(browserStorage(), profileId);
}

function saveFromRow<T>(row: LocalGameRow, validateState: (value: unknown) => T): LocalGameSave<T> {
  let state: unknown;
  if (typeof row.state_json !== "string") throw new Error("Native game state is invalid");
  try {
    state = JSON.parse(row.state_json);
  } catch {
    throw new Error("Native game state is invalid");
  }
  return parseMetadata({
    id: row.id,
    gameId: row.game_id,
    profileId: row.profile_id,
    rulesVersion: row.rules_version,
    status: row.status,
    progressLabel: row.progress_label ?? undefined,
    state: validateState(state),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }) as LocalGameSave<T>;
}

export async function saveLocalGame<T>(input: {
  id: string;
  gameId: string;
  profileId: string | null;
  rulesVersion: string;
  status: LocalGameStatus;
  progressLabel?: string;
  state: T;
  now?: Date;
}): Promise<void> {
  const now = (input.now ?? new Date()).toISOString();
  if (!Capacitor.isNativePlatform()) {
    const storage = browserStorage();
    const existing = parseBrowserGameSaves(storage.getItem(BROWSER_GAME_SAVE_MOCK_KEY))
      .find(({ id }) => id === input.id);
    writeBrowserGameSave(storage, {
      ...input,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    return;
  }
  if (input.progressLabel !== undefined && (input.progressLabel.length === 0 || input.progressLabel.length > 80)) {
    throw new Error("Saved-game progress label is invalid");
  }
  await withTinestyDatabase((connection) => connection.executeTransaction([
    { statement: `INSERT INTO game_saves
      (id, game_id, profile_id, rules_version, status, state_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       game_id = excluded.game_id,
       profile_id = excluded.profile_id,
       rules_version = excluded.rules_version,
       status = excluded.status,
       state_json = excluded.state_json,
       updated_at = excluded.updated_at`, values: [input.id, input.gameId, input.profileId, input.rulesVersion, input.status, JSON.stringify(input.state), now, now] },
    input.progressLabel === undefined
      ? { statement: "DELETE FROM game_save_metadata WHERE save_id = ?", values: [input.id] }
      : { statement: `INSERT INTO game_save_metadata (save_id, progress_label) VALUES (?, ?)
          ON CONFLICT(save_id) DO UPDATE SET progress_label = excluded.progress_label`, values: [input.id, input.progressLabel] },
  ], true));
}

export async function loadLocalGame<T>(
  id: string,
  validateState: (value: unknown) => T,
): Promise<LocalGameSave<T> | null> {
  if (!Capacitor.isNativePlatform()) return readBrowserGameSave(browserStorage(), id, validateState);
  return withTinestyDatabase(async (connection) => {
    const result = await connection.query(
      `SELECT saves.id, saves.game_id, saves.profile_id, saves.rules_version, saves.status,
              saves.state_json, saves.created_at, saves.updated_at, metadata.progress_label
       FROM game_saves saves
       LEFT JOIN game_save_metadata metadata ON metadata.save_id = saves.id
       WHERE saves.id = ?`,
      [id],
    );
    const row = rowsFrom(result)[0] as LocalGameRow | undefined;
    return row ? saveFromRow(row, validateState) : null;
  });
}

export async function listLocalGameSaves(profileId: string | null): Promise<LocalGameSaveSummary[]> {
  if (!Capacitor.isNativePlatform()) return summarizeBrowserGameSaves(browserStorage(), profileId);
  return withTinestyDatabase(async (connection) => {
    const result = await connection.query(
      `SELECT saves.id, saves.game_id, saves.profile_id, saves.rules_version, saves.status,
              saves.created_at, saves.updated_at, metadata.progress_label
       FROM game_saves saves
       LEFT JOIN game_save_metadata metadata ON metadata.save_id = saves.id
       WHERE ${profileId === null ? "saves.profile_id IS NULL" : "saves.profile_id = ?"}
       ORDER BY saves.updated_at DESC`,
      profileId === null ? [] : [profileId],
    );
    return rowsFrom(result).map((candidate) => {
      const parsed = parseMetadata({
        id: (candidate as LocalGameRow).id,
        gameId: (candidate as LocalGameRow).game_id,
        profileId: (candidate as LocalGameRow).profile_id,
        rulesVersion: (candidate as LocalGameRow).rules_version,
        status: (candidate as LocalGameRow).status,
        progressLabel: (candidate as LocalGameRow).progress_label ?? undefined,
        state: null,
        createdAt: (candidate as LocalGameRow).created_at,
        updatedAt: (candidate as LocalGameRow).updated_at,
      });
      const { state: _state, ...summary } = parsed;
      return summary;
    });
  });
}

export async function deleteLocalGameSave(id: string, profileId: string | null): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return deleteBrowserGameSave(browserStorage(), id, profileId);
  return withTinestyDatabase(async (connection) => {
    const result = await connection.run(
      `DELETE FROM game_saves
       WHERE id = ? AND ${profileId === null ? "profile_id IS NULL" : "profile_id = ?"}`,
      profileId === null ? [id] : [id, profileId],
      true,
    );
    return Number((result as { changes?: { changes?: number } }).changes?.changes ?? 0) > 0;
  });
}
