import { Capacitor } from "@capacitor/core";
import { applyLocalCareerResult, parseLocalGameCareer, type LocalCareerResult, type LocalGameCareer } from "./localCareer.ts";
import { withTinestyDatabase } from "./nativeDatabase.ts";
import { applyLocalPlayPersonalityResult, parseLocalPlayPersonality, type LocalPlayPersonality } from "./localPlayPersonality.ts";

const BROWSER_KEY = "tinesty:browser-careers:v1";
const CAREER_METRIC = "career:v1";
const RECEIPT_PREFIX = "career-receipt:";
const PERSONALITY_GAME = "platform";
const PERSONALITY_METRIC = "play-personality:v1";
const BROWSER_PERSONALITY_KEY = "tinesty:browser-play-personalities:v1";
type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storage(): StorageLike {
  if (typeof window === "undefined") throw new Error("Local careers require a client environment");
  return window.localStorage;
}

type BrowserCareerStore = { careers: Record<string, Record<string, LocalGameCareer>>; receipts: string[] };

export function parseBrowserCareers(raw: string | null): BrowserCareerStore {
  if (raw === null) return { careers: {}, receipts: [] };
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Browser career data requires recovery"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Browser career data requires recovery");
  const envelope = value as Record<string, unknown>;
  if (!envelope.careers || typeof envelope.careers !== "object" || Array.isArray(envelope.careers)
    || !Array.isArray(envelope.receipts) || envelope.receipts.some((entry) => typeof entry !== "string")) throw new Error("Browser career data requires recovery");
  const parsed: Record<string, Record<string, LocalGameCareer>> = {};
  for (const [profileId, careers] of Object.entries(envelope.careers as Record<string, unknown>)) {
    if (!careers || typeof careers !== "object" || Array.isArray(careers)) throw new Error("Browser career data requires recovery");
    parsed[profileId] = {};
    for (const [gameId, career] of Object.entries(careers as Record<string, unknown>)) parsed[profileId]![gameId] = parseLocalGameCareer(career, gameId);
  }
  return { careers: parsed, receipts: envelope.receipts as string[] };
}

function browserReceiptKey(profileId: string, result: LocalCareerResult) {
  return `${profileId}:${result.gameId}:${result.completionKey}`;
}

export function recordBrowserCareerResult(store: StorageLike, profileId: string, result: LocalCareerResult, now = new Date().toISOString()): LocalGameCareer {
  const parsed = parseBrowserCareers(store.getItem(BROWSER_KEY));
  const all = parsed.careers;
  const receipts = new Set<string>(parsed.receipts);
  const receipt = browserReceiptKey(profileId, result);
  if (!receipts.has(receipt)) {
    all[profileId] ??= {};
    all[profileId]![result.gameId] = applyLocalCareerResult(all[profileId]![result.gameId] ?? null, result, now);
    receipts.add(receipt);
    const personalities = parseBrowserPlayPersonalities(store.getItem(BROWSER_PERSONALITY_KEY));
    personalities[profileId] = applyLocalPlayPersonalityResult(personalities[profileId] ?? null, result, now);
    store.setItem(BROWSER_PERSONALITY_KEY, JSON.stringify(personalities));
  }
  store.setItem(BROWSER_KEY, JSON.stringify({ careers: all, receipts: [...receipts] }));
  return all[profileId]?.[result.gameId] ?? applyLocalCareerResult(null, result, now);
}

export async function recordLocalCareerResult(profileId: string, result: LocalCareerResult): Promise<LocalGameCareer | null> {
  if (profileId === "guest") return null;
  const now = new Date().toISOString();
  if (!Capacitor.isNativePlatform()) return recordBrowserCareerResult(storage(), profileId, result, now);
  return withTinestyDatabase(async (connection) => {
    const receiptKey = `${RECEIPT_PREFIX}${result.completionKey}`;
    const receipt = await connection.query("SELECT 1 AS found FROM statistics WHERE profile_id = ? AND game_id = ? AND metric_key = ?", [profileId, result.gameId, receiptKey]);
    const rows = (receipt as { values?: unknown[] }).values ?? [];
    const currentResult = await connection.query("SELECT value_json FROM statistics WHERE profile_id = ? AND game_id = ? AND metric_key = ?", [profileId, result.gameId, CAREER_METRIC]);
    const currentRow = ((currentResult as { values?: Array<{ value_json?: unknown }> }).values ?? [])[0];
    const current = typeof currentRow?.value_json === "string" ? parseLocalGameCareer(JSON.parse(currentRow.value_json), result.gameId) : null;
    if (rows.length) return current;
    const next = applyLocalCareerResult(current, result, now);
    const personalityResult = await connection.query("SELECT value_json FROM statistics WHERE profile_id = ? AND game_id = ? AND metric_key = ?", [profileId, PERSONALITY_GAME, PERSONALITY_METRIC]);
    const personalityRow = ((personalityResult as { values?: Array<{ value_json?: unknown }> }).values ?? [])[0];
    const personality = typeof personalityRow?.value_json === "string" ? parseLocalPlayPersonality(JSON.parse(personalityRow.value_json)) : null;
    const nextPersonality = applyLocalPlayPersonalityResult(personality, result, now);
    await connection.executeTransaction([
      { statement: `INSERT INTO statistics (profile_id, game_id, metric_key, value_json, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(profile_id, game_id, metric_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`, values: [profileId, result.gameId, CAREER_METRIC, JSON.stringify(next), now] },
      { statement: "INSERT OR IGNORE INTO statistics (profile_id, game_id, metric_key, value_json, updated_at) VALUES (?, ?, ?, ?, ?)", values: [profileId, result.gameId, receiptKey, "true", now] },
      { statement: `INSERT INTO statistics (profile_id, game_id, metric_key, value_json, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(profile_id, game_id, metric_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`, values: [profileId, PERSONALITY_GAME, PERSONALITY_METRIC, JSON.stringify(nextPersonality), now] },
    ], true);
    return next;
  });
}

export function parseBrowserPlayPersonalities(raw: string | null): Record<string, LocalPlayPersonality> {
  if (raw === null) return {};
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Browser play personality data requires recovery"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Browser play personality data requires recovery");
  return Object.fromEntries(Object.entries(value).map(([profileId, personality]) => [profileId, parseLocalPlayPersonality(personality)]));
}

export async function readLocalPlayPersonality(profileId: string): Promise<LocalPlayPersonality | null> {
  if (profileId === "guest") return null;
  if (!Capacitor.isNativePlatform()) return parseBrowserPlayPersonalities(storage().getItem(BROWSER_PERSONALITY_KEY))[profileId] ?? null;
  return withTinestyDatabase(async (connection) => {
    const result = await connection.query("SELECT value_json FROM statistics WHERE profile_id = ? AND game_id = ? AND metric_key = ?", [profileId, PERSONALITY_GAME, PERSONALITY_METRIC]);
    const row = ((result as { values?: Array<{ value_json?: unknown }> }).values ?? [])[0];
    return typeof row?.value_json === "string" ? parseLocalPlayPersonality(JSON.parse(row.value_json)) : null;
  });
}

export async function readLocalCareers(profileId: string): Promise<LocalGameCareer[]> {
  if (profileId === "guest") return [];
  if (!Capacitor.isNativePlatform()) return Object.values(parseBrowserCareers(storage().getItem(BROWSER_KEY)).careers[profileId] ?? {});
  return withTinestyDatabase(async (connection) => {
    const result = await connection.query("SELECT game_id, value_json FROM statistics WHERE profile_id = ? AND metric_key = ? ORDER BY game_id", [profileId, CAREER_METRIC]);
    return ((result as { values?: Array<{ game_id?: unknown; value_json?: unknown }> }).values ?? []).map((row) => {
      if (typeof row.game_id !== "string" || typeof row.value_json !== "string") throw new Error("Native career data is invalid");
      return parseLocalGameCareer(JSON.parse(row.value_json), row.game_id);
    });
  });
}
