"use client";

import { applyMusicPlaybackRate, MUSIC_CATEGORIES, MUSIC_STYLE_PROFILES, MUSIC_TRACKS, type MusicCategory, useAppState } from "@/components/AppState";
import { ApiStatus } from "@/components/ApiStatus";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import {
  clearPreferenceMirror,
  createRecoveryBackup,
  parseRecoveryBackup,
  recoveryBackupFilename,
  recoveryBackupStorage,
  replaceRecoveryMirror,
  serializeRecoveryBackup,
} from "@/lib/recoveryBackup";
import { importNativeRecoveryStorage, restoreNativeCompatibilityStorage } from "@/lib/nativeDatabase";
import { readNativeLocalProfiles } from "@/lib/localProfileRepository";
import { readNativePreferenceSnapshot } from "@/lib/preferenceRepository";
import { createLocalProfile } from "@/lib/localProfiles";
import {
  LOCAL_RETENTION_OPTIONS,
  resetCompletedGames,
  resetLifetimeStatistics,
  resetSupportedPreferences,
  resetUnprotectedLocalProfiles,
} from "@/lib/localDataMaintenance";
import { useCallback, useEffect, useRef, useState } from "react";

const PREVIEW_DURATION_MS = 10_000;
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

type UsernameChoices = { colors: string[]; animals: string[]; plants: string[]; suffix: string };

function developmentHeaders(json = false): HeadersInit {
  const storageKey = LOCAL_STORAGE_KEYS.developmentPlayerKey;
  let key = localStorage.getItem(storageKey);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(storageKey, key);
  }
  return { "x-development-player-key": key, ...(json ? { "content-type": "application/json" } : {}) };
}

function NameWheel({ label, values, value, onChange }: { label: string; values: string[]; value: string; onChange: (value: string) => void }) {
  const selected = Math.max(0, values.indexOf(value));
  const move = (direction: number) => onChange(values[(selected + direction + values.length) % values.length] ?? "");
  return <div className="min-w-0 text-center"><span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-zinc-500">{label}</span><div className="overflow-hidden rounded-xl bg-zinc-950 ring-1 ring-zinc-700"><button type="button" onClick={() => move(-1)} className="block w-full py-1 text-zinc-600" aria-label={`Previous ${label}`}>▲</button><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="w-full appearance-none bg-zinc-800 px-1 py-3 text-center text-sm font-semibold text-white outline-none">{values.map((item) => <option key={item}>{item}</option>)}</select><button type="button" onClick={() => move(1)} className="block w-full py-1 text-zinc-600" aria-label={`Next ${label}`}>▼</button></div></div>;
}

function Toggle({ label, description, enabled, onChange }: { label: string; description: string; enabled: boolean; onChange: (enabled: boolean) => void }) {
  return <button type="button" onClick={() => onChange(!enabled)} aria-pressed={enabled} className="flex w-full items-center justify-between gap-4 rounded-xl bg-zinc-900 p-4 text-left ring-1 ring-zinc-800"><span><strong className="block text-white">{label}</strong><span className="mt-1 block text-sm text-zinc-500">{description}</span></span><span className={`relative h-7 w-12 shrink-0 rounded-full transition ${enabled ? "bg-violet-600" : "bg-zinc-700"}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${enabled ? "left-6" : "left-1"}`} /></span></button>;
}

function Volume({ label, value, disabled, onChange }: { label: string; value: number; disabled: boolean; onChange: (value: number) => void }) {
  const percent = Math.round(value * 100);
  return <label className={`block rounded-xl bg-zinc-900 px-4 py-3 ring-1 ring-zinc-800 ${disabled ? "opacity-45" : ""}`}><span className="mb-2 flex justify-between text-sm text-zinc-300"><span>{label}</span><span className="tabular-nums">{percent}%</span></span><input type="range" min="0" max="100" step="5" value={percent} disabled={disabled} onChange={(event) => onChange(Number(event.target.value) / 100)} className="w-full accent-violet-500" aria-label={`${label}: ${percent}%`} /></label>;
}

function ThemeColor({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="flex items-center justify-between gap-4 rounded-lg bg-zinc-800 p-3"><span className="text-sm text-zinc-300">{label}</span><span className="flex items-center gap-2"><span className="font-mono text-xs uppercase text-zinc-500">{value}</span><input type="color" value={value} onChange={(event) => onChange(event.target.value)} className="h-9 w-12 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={label} /></span></label>;
}

export default function SettingsPage() {
  const state = useAppState();
  const localPlayers = useLocalProfiles();
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const recoveryFileRef = useRef<HTMLInputElement | null>(null);
  const [previewing, setPreviewing] = useState<MusicCategory | null>(null);
  const [choices, setChoices] = useState<UsernameChoices | null>(null);
  const [profile, setProfile] = useState({ color: "", animal: "", plant: "" });
  const [currentUsername, setCurrentUsername] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [newLocalPlayerName, setNewLocalPlayerName] = useState("");
  const [localProfileMessage, setLocalProfileMessage] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [restoringRollback, setRestoringRollback] = useState(false);
  const [importingRecovery, setImportingRecovery] = useState(false);
  const [maintainingData, setMaintainingData] = useState(false);
  const [dataMessage, setDataMessage] = useState("");
  const stopPreview = useCallback(() => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = null;
    previewAudioRef.current?.pause();
    previewAudioRef.current = null;
    setPreviewing(null);
  }, []);
  useEffect(() => stopPreview, [stopPreview]);
  useEffect(() => { if (previewAudioRef.current) previewAudioRef.current.volume = state.musicVolume; }, [state.musicVolume]);
  const loadProfile = useCallback(async () => {
    if (!apiBase) return;
    try {
      const headers = developmentHeaders();
      const [meResponse, choicesResponse] = await Promise.all([
        fetch(`${apiBase}/social/me`, { headers }),
        fetch(`${apiBase}/social/username-options`, { headers }),
      ]);
      if (!meResponse.ok || !choicesResponse.ok) throw new Error();
      const me = await meResponse.json() as { alias: string };
      const available = await choicesResponse.json() as UsernameChoices;
      setCurrentUsername(me.alias);
      setChoices(available);
      setProfile({ color: available.colors[0] ?? "", animal: available.animals[0] ?? "", plant: available.plants[0] ?? "" });
    } catch {
      setProfileMessage("Profile settings are unavailable while the server is disconnected.");
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void loadProfile(), 0);
    return () => window.clearTimeout(timer);
  }, [loadProfile]);
  const saveProfile = async () => {
    if (!apiBase || !choices || savingProfile) return;
    setSavingProfile(true);
    setProfileMessage("");
    const username = `${profile.color}-${profile.animal}-${profile.plant}-${choices.suffix}`;
    try {
      const response = await fetch(`${apiBase}/social/username`, { method: "POST", headers: developmentHeaders(true), body: JSON.stringify({ username }) });
      const result = await response.json().catch(() => ({})) as { alias?: string; message?: string };
      if (!response.ok || !result.alias) throw new Error(result.message ?? "Unable to save username.");
      setCurrentUsername(result.alias);
      setProfileMessage("Your posting username has been saved.");
      await loadProfile();
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "Unable to save username.");
    } finally {
      setSavingProfile(false);
    }
  };
  const selectAndPreview = (style: MusicCategory) => {
    stopPreview();
    state.setMusicCategory(style);
    const tracks = MUSIC_TRACKS.filter((track) => track.category === style);
    const representative = tracks.find((track) => track.title.includes("Alla Turca")) ?? tracks[0];
    if (!representative) return;
    const audio = new Audio(representative.src);
    previewAudioRef.current = audio;
    audio.volume = state.musicVolume;
    applyMusicPlaybackRate(audio, MUSIC_STYLE_PROFILES[style].baseRate);
    audio.addEventListener("loadedmetadata", () => { if (audio.duration > 18) audio.currentTime = 8; }, { once: true });
    audio.addEventListener("ended", stopPreview, { once: true });
    setPreviewing(style);
    void audio.play().catch(stopPreview);
    previewTimerRef.current = window.setTimeout(stopPreview, PREVIEW_DURATION_MS);
  };
  const downloadRecoveryBackup = () => {
    try {
      const now = new Date();
      const contents = serializeRecoveryBackup(createRecoveryBackup(window.localStorage, now));
      const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = recoveryBackupFilename(now);
      link.click();
      URL.revokeObjectURL(url);
      setBackupMessage("Preferences and local players exported.");
    } catch {
      setBackupMessage("The recovery file could not be created.");
    }
  };
  const restoreRollbackCopy = async () => {
    if (restoringRollback) return;
    setRestoringRollback(true);
    setBackupMessage("");
    try {
      const result = await restoreNativeCompatibilityStorage(window.localStorage);
      if (!result) {
        setBackupMessage("Rollback restore is available in the Android and iOS apps.");
        setRestoringRollback(false);
        return;
      }
      setBackupMessage("Rollback copy restored. Reloading Tinesty…");
      window.location.reload();
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : "The rollback copy could not be restored.");
      setRestoringRollback(false);
    }
  };
  const importRecoveryFile = async (file: File) => {
    if (importingRecovery) return;
    setBackupMessage("");
    try {
      const backup = parseRecoveryBackup(await file.text());
      const confirmed = window.confirm(
        "Restore preferences and local players from this file? Supported settings will be replaced. Existing local players used by saved games or statistics will be retained.",
      );
      if (!confirmed) return;
      setImportingRecovery(true);
      const result = await importNativeRecoveryStorage(recoveryBackupStorage(backup));
      if (!result) {
        setBackupMessage("Recovery-file import is available in the Android and iOS apps.");
        return;
      }
      const profiles = await readNativeLocalProfiles();
      const preferences = await readNativePreferenceSnapshot();
      if (!profiles || !preferences) throw new Error("The restored native values could not be verified.");
      replaceRecoveryMirror(window.localStorage, profiles, preferences);
      setBackupMessage("Recovery file restored. Reloading Tinesty…");
      window.location.reload();
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : "The recovery file could not be restored.");
    } finally {
      setImportingRecovery(false);
      if (recoveryFileRef.current) recoveryFileRef.current.value = "";
    }
  };
  const runDataReset = async (kind: "games" | "statistics" | "preferences" | "profiles") => {
    if (maintainingData) return;
    const descriptions = {
      games: "Delete completed and abandoned local games? Active games will be kept. This cannot be undone.",
      statistics: "Delete local lifetime statistics and accomplishments? This cannot be undone or restored.",
      preferences: "Reset app preferences to their defaults? Local players, games, and statistics will be kept.",
      profiles: "Reset unprotected local players? Players used by active games or lifetime statistics will be kept.",
    } as const;
    if (!window.confirm(descriptions[kind])) return;
    setMaintainingData(true);
    setDataMessage("");
    try {
      if (kind === "games") {
        await resetCompletedGames();
        setDataMessage("Completed and abandoned local games were removed.");
      } else if (kind === "statistics") {
        await resetLifetimeStatistics();
        state.resetStats();
        setDataMessage("Local statistics and accomplishments were reset.");
      } else if (kind === "preferences") {
        await resetSupportedPreferences();
        clearPreferenceMirror(window.localStorage);
        window.location.reload();
      } else {
        const now = new Date().toISOString();
        const profile = createLocalProfile("Player 1", crypto.randomUUID(), now);
        await resetUnprotectedLocalProfiles(profile);
        const profiles = await readNativeLocalProfiles();
        const preferences = await readNativePreferenceSnapshot();
        if (!profiles || !preferences) throw new Error("The retained local players could not be verified.");
        replaceRecoveryMirror(window.localStorage, profiles, preferences);
        window.location.reload();
      }
    } catch (error) {
      setDataMessage(error instanceof Error ? error.message : "Local data could not be updated.");
    } finally {
      setMaintainingData(false);
    }
  };
  return <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pb-24 pt-[calc(max(0.5rem,env(safe-area-inset-top))+4.75rem)]">
    <h1 className="mb-6 text-2xl font-semibold text-white">Settings</h1>
    <div className="space-y-3">
      {state.preferencePersistenceError && <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200 ring-1 ring-amber-800" role="alert">{state.preferencePersistenceError}</p>}
      <CollapsiblePanel title="Local players" defaultOpen>
        <p className="mt-1 text-sm text-zinc-500">Choose who is playing on this device. Guest play is temporary and is not added to the saved player list.</p>
        {localPlayers.recoveryRequired ? (
          <p className="mt-3 rounded-lg bg-amber-950/60 p-3 text-sm leading-5 text-amber-200 ring-1 ring-amber-800">Saved local-player data needs recovery. It has been preserved unchanged, and Guest is active so existing game data is not overwritten.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {localPlayers.profiles.map((localProfile) => (
              <button
                key={localProfile.id}
                type="button"
                onClick={() => { void localPlayers.selectProfile(localProfile.id).catch((error: unknown) => {
                  setLocalProfileMessage(error instanceof Error ? error.message : "Unable to select local player.");
                }); }}
                aria-pressed={localPlayers.activePlayer.id === localProfile.id}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${localPlayers.activePlayer.id === localProfile.id ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-300"}`}
              >
                {localProfile.displayName}
              </button>
            ))}
            <button
              type="button"
              onClick={localPlayers.useGuest}
              aria-pressed={localPlayers.activePlayer.id === "guest"}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${localPlayers.activePlayer.id === "guest" ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-300"}`}
            >
              Guest
            </button>
          </div>
        )}
        {!localPlayers.recoveryRequired && (
          <div className="mt-3 flex gap-2">
            <input
              value={newLocalPlayerName}
              onChange={(event) => setNewLocalPlayerName(event.target.value)}
              placeholder="New local player name"
              aria-label="New local player name"
              className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => { void (async () => {
                try {
                  await localPlayers.createProfile(newLocalPlayerName);
                  setNewLocalPlayerName("");
                  setLocalProfileMessage("Local player created.");
                } catch (error) {
                  setLocalProfileMessage(error instanceof Error ? error.message : "Unable to create local player.");
                }
              })(); }}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Add
            </button>
          </div>
        )}
        {localProfileMessage && <p className="mt-2 text-sm text-zinc-400" role="status">{localProfileMessage}</p>}
        {localPlayers.persistenceError && <p className="mt-2 text-sm text-amber-300" role="alert">{localPlayers.persistenceError}</p>}
      </CollapsiblePanel>
      <section className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800" aria-label="Server connection"><ApiStatus variant="message" /></section>
      <CollapsiblePanel title="Posting profile">
        <p className="text-sm text-zinc-500">Create the private username shown when you post boards. Choose each word with the wheels; the short random ID keeps your name unique.</p>
        {currentUsername && <p className="mt-3 break-all rounded-lg bg-zinc-950 p-3 text-xs text-zinc-400">Current username<br /><strong className="text-sm text-emerald-400">{currentUsername}</strong></p>}
        {choices && <><div className="mt-4 grid grid-cols-3 gap-2"><NameWheel label="Color" values={choices.colors} value={profile.color} onChange={(color) => setProfile((current) => ({ ...current, color }))} /><NameWheel label="Animal" values={choices.animals} value={profile.animal} onChange={(animal) => setProfile((current) => ({ ...current, animal }))} /><NameWheel label="Plant" values={choices.plants} value={profile.plant} onChange={(plant) => setProfile((current) => ({ ...current, plant }))} /></div><p className="mt-3 break-all text-center text-xs text-violet-300">{profile.color}-{profile.animal}-{profile.plant}-{choices.suffix}</p><button type="button" onClick={() => void saveProfile()} disabled={savingProfile} className="mt-3 w-full rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{savingProfile ? "Saving…" : "Use this username"}</button></>}
        {profileMessage && <p className="mt-3 text-sm text-zinc-400" role="status">{profileMessage}</p>}
      </CollapsiblePanel>
      <CollapsiblePanel title="Sound and music">
        <div className="space-y-3">
          <Toggle label="Game sounds" description="Tile movement, word cheers, and bonus effects." enabled={state.soundEnabled} onChange={state.setSoundEnabled} />
          <Volume label="Game sound volume" value={state.soundVolume} disabled={!state.soundEnabled} onChange={state.setSoundVolume} />
          <Toggle label="Background music" description="Play a random instrumental selection during each game." enabled={state.musicEnabled} onChange={state.setMusicEnabled} />
          <Volume label="Music volume" value={state.musicVolume} disabled={!state.musicEnabled} onChange={state.setMusicVolume} />
          <div className="rounded-xl bg-zinc-950/55 p-4 ring-1 ring-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-300">Music style</h2>
            <p className="mt-1 text-xs text-zinc-500">Select a style to hear a 10-second preview.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">{MUSIC_CATEGORIES.map((style) => <button key={style} type="button" onClick={() => selectAndPreview(style)} aria-pressed={state.musicCategory === style} className={`rounded-lg px-3 py-2.5 text-sm ${state.musicCategory === style ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-400"}`}><span className="block font-medium">{previewing === style ? "▶ " : ""}{style}</span><span className="mt-0.5 block text-[10px] opacity-75">{previewing === style ? "Previewing…" : MUSIC_STYLE_PROFILES[style].tempoLabel}</span></button>)}</div>
            {previewing && <button type="button" onClick={stopPreview} className="mt-3 w-full rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 ring-1 ring-zinc-700">Stop preview</button>}
          </div>
        </div>
      </CollapsiblePanel>
      <CollapsiblePanel title="Accessibility and appearance">
        <div className="space-y-3">
          <Toggle label="Haptic feedback" description="Vibrate briefly when a valid word is formed." enabled={state.hapticsEnabled} onChange={state.setHapticsEnabled} />
          <Toggle label="High contrast" description="Increase text and control contrast throughout the app." enabled={state.highContrast} onChange={state.setHighContrast} />
          <Toggle label="Reduce motion" description="Minimize decorative animation and transitions." enabled={state.reducedMotion} onChange={state.setReducedMotion} />
        </div>
        <div className="mt-4">
          <p className="text-sm text-zinc-300">Computer animation speed</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {([1, 2, 4, "instant"] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => state.setAiAnimationSpeed(speed)}
                aria-pressed={state.aiAnimationSpeed === speed}
                className={`rounded-lg px-2 py-2 text-xs font-semibold ${state.aiAnimationSpeed === speed ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-400"}`}
              >
                {speed === "instant" ? "Instant" : `${speed}×`}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-zinc-500">Games adopt this shared speed as their computer-turn presentation is integrated.</p>
        </div>
        <div className="mt-5 rounded-xl bg-zinc-950/55 p-4 ring-1 ring-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-300">Color theme</h2>
          <p className="mb-3 mt-1 text-xs text-zinc-500">Saved on this device and applied in both system light and dark mode.</p>
          <div className="space-y-2"><ThemeColor label="Board color" value={state.boardColor} onChange={state.setBoardColor} /><ThemeColor label="Tile color" value={state.tileColor} onChange={state.setTileColor} /><ThemeColor label="Button color" value={state.buttonColor} onChange={state.setButtonColor} /></div>
          <button type="button" onClick={state.resetThemeColors} className="mt-3 w-full rounded-lg bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-300 ring-1 ring-zinc-700">Reset colors to defaults</button>
        </div>
      </CollapsiblePanel>
      <CollapsiblePanel title="Storage and recovery">
        <section aria-labelledby="local-data-title">
          <h2 id="local-data-title" className="font-semibold text-white">Local data</h2>
          <label className="mt-3 block text-sm text-zinc-300">Keep completed games<select value={String(state.localRetention)} onChange={(event) => state.setLocalRetention(event.target.value === "unlimited" ? "unlimited" : Number(event.target.value) as 30 | 90 | 180 | 365)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white">{LOCAL_RETENTION_OPTIONS.map((option) => <option key={option} value={option}>{option === "unlimited" ? "Forever" : `${option} days${option === 365 ? " (default)" : ""}`}</option>)}</select></label>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Automatic cleanup affects only completed and abandoned games. Active games, lifetime statistics, achievements, profiles, preferences, and assets are protected.</p>
          <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" disabled={maintainingData} onClick={() => void runDataReset("games")} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-50">Clear completed games</button><button type="button" disabled={maintainingData} onClick={() => void runDataReset("statistics")} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-50">Clear statistics</button><button type="button" disabled={maintainingData} onClick={() => void runDataReset("preferences")} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-50">Reset preferences</button><button type="button" disabled={maintainingData} onClick={() => void runDataReset("profiles")} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-50">Reset local players</button></div>
          {dataMessage && <p className="mt-2 text-sm text-zinc-400" role="status">{dataMessage}</p>}
        </section>
        <section className="mt-5 border-t border-zinc-800 pt-5" aria-labelledby="recovery-title">
          <h2 id="recovery-title" className="font-semibold text-white">Recovery file</h2>
          <p className="mt-1 text-sm leading-5 text-zinc-500">Download or restore local players and preferences. Current-version games, scores, accomplishments, device identifiers, and credentials are not included.</p>
          <button type="button" onClick={downloadRecoveryBackup} className="mt-3 w-full rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white">Download preferences and players</button>
          <input ref={recoveryFileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importRecoveryFile(file); }} />
          <button type="button" onClick={() => recoveryFileRef.current?.click()} disabled={importingRecovery} className="mt-2 w-full rounded-lg bg-zinc-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{importingRecovery ? "Restoring file…" : "Restore from recovery file"}</button>
          {(state.preferencePersistenceError || localPlayers.recoveryRequired) && <button type="button" onClick={() => void restoreRollbackCopy()} disabled={restoringRollback || importingRecovery} className="mt-2 w-full rounded-lg bg-amber-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{restoringRollback ? "Restoring…" : "Restore preserved rollback copy"}</button>}
          {backupMessage && <p className="mt-2 text-sm text-zinc-400" role="status">{backupMessage}</p>}
        </section>
      </CollapsiblePanel>
    </div>
    <p className="mt-6 text-xs leading-5 text-zinc-500">All five styles use the same Public Domain compositions and score transcriptions. Previews stop automatically and music otherwise plays only during a game.</p>
  </main>;
}
