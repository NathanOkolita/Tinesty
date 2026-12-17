"use client";

import { applyMusicPlaybackRate, MUSIC_CATEGORIES, MUSIC_STYLE_PROFILES, MUSIC_TRACKS, type MusicCategory, useAppState } from "@/components/AppState";
import { ApiStatus } from "@/components/ApiStatus";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { HumanPlayerAvatar, TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { DickensPersonalityQuiz } from "@/components/DickensPersonalityQuiz";
import { DickensIdentityChooser } from "@/components/DickensIdentityChooser";
import { PlayerProfileDetails } from "@/components/PlayerProfileDetails";
import { useOnlineSession } from "@/components/OnlineSessionProvider";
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
import { createGeneratedLocalProfile } from "@/lib/localProfiles";
import { generateLocalPlayerIdentity } from "@/lib/playerIdentities";
import {
  LOCAL_RETENTION_OPTIONS,
  resetCompletedGames,
  resetLifetimeStatistics,
  resetSupportedPreferences,
  resetUnprotectedLocalProfiles,
} from "@/lib/localDataMaintenance";
import { useCallback, useEffect, useRef, useState } from "react";

const PREVIEW_DURATION_MS = 10_000;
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
  const onlineSession = useOnlineSession();
  const localPlayers = useLocalProfiles();
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const recoveryFileRef = useRef<HTMLInputElement | null>(null);
  const [previewing, setPreviewing] = useState<MusicCategory | null>(null);
  const [localProfileMessage, setLocalProfileMessage] = useState("");
  const [quizProfileId, setQuizProfileId] = useState<string | null>(null);
  const [editProfileId, setEditProfileId] = useState<string | null>(null);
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
        const profile = createGeneratedLocalProfile([], crypto.randomUUID(), now);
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
  return <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
    <h1 className="mb-6 text-2xl font-semibold text-white">Settings</h1>
    <div className="space-y-3">
      {state.preferencePersistenceError && <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200 ring-1 ring-amber-800" role="alert">{state.preferencePersistenceError}</p>}
      <CollapsiblePanel title="Online account" defaultOpen>
        {onlineSession.mode === "signedIn" && onlineSession.account ? <div><div className="flex items-center gap-3"><TinestyPlayerAvatar playerName={onlineSession.account.displayName} avatarId={onlineSession.account.avatarId} avatarBackground={onlineSession.account.avatarBackground} className="size-12 rounded-full" /><span><p className="text-sm text-zinc-500">Signed in as</p><p className="font-black text-white">{onlineSession.account.displayName}</p></span></div><p className="mt-2 font-mono text-sm tracking-widest text-violet-300">{onlineSession.account.friendCode}</p><p className="mt-2 text-xs leading-5 text-zinc-500">The access credential stays only in memory. The rotating refresh credential is stored in the native Keychain or Keystore.</p><button type="button" onClick={() => void onlineSession.signOut()} className="mt-3 w-full rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-semibold text-zinc-200">Sign out</button></div> : onlineSession.state.status === "restoring" || onlineSession.state.status === "authenticating" ? <p className="text-sm text-zinc-400">Restoring your secure online session…</p> : <div><p className="text-sm leading-6 text-zinc-400">Online play uses passwordless Apple or Google identity. Tinesty does not retain provider email, name, or profile photo.</p><p className="mt-2 rounded-lg bg-amber-950/40 p-3 text-xs text-amber-200 ring-1 ring-amber-800">Apple and Google native sign-in buttons remain unavailable until their SDK and provider enrollment work is approved. Local games remain fully available.</p></div>}
      </CollapsiblePanel>
      <CollapsiblePanel title="Local players" defaultOpen>
        <p className="mt-1 text-sm text-zinc-500">Tinesty automatically assigns a Dickens character and matching portrait. You can choose your own character, portrait, and background; generate another identity; or optionally take the 10-question personality test. Existing games retain the identity shown when they began.</p>
        {localPlayers.recoveryRequired ? (
          <p className="mt-3 rounded-lg bg-amber-950/60 p-3 text-sm leading-5 text-amber-200 ring-1 ring-amber-800">Saved local-player data needs recovery. It has been preserved unchanged, and Guest is active so existing game data is not overwritten.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {localPlayers.profiles.map((localProfile) => {
              const runProfileAction = async (action: () => Promise<void>, success: string) => {
                setLocalProfileMessage("");
                try {
                  await action();
                  setLocalProfileMessage(success);
                } catch (error) {
                  setLocalProfileMessage(error instanceof Error ? error.message : "Unable to update local player.");
                }
              };
              return (
                <section key={localProfile.id} className={`rounded-xl p-3 ring-1 ${localPlayers.activePlayer.id === localProfile.id ? "bg-violet-950/50 ring-violet-500" : "bg-zinc-900 ring-zinc-700"}`}>
                  <button
                    type="button"
                    onClick={() => void runProfileAction(() => localPlayers.selectProfile(localProfile.id), `${localProfile.displayName} is active.`)}
                    aria-pressed={localPlayers.activePlayer.id === localProfile.id}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <HumanPlayerAvatar avatarId={localProfile.avatarId} avatarBackground={localProfile.avatarBackground} className="size-11 rounded-full" />
                    <span><strong className="block text-white">{localProfile.displayName}</strong><span className="text-xs text-zinc-400">{localPlayers.activePlayer.id === localProfile.id ? "Active player" : "Tap to use this player"}</span></span>
                  </button>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <PlayerProfileDetails profile={localProfile} profileId={localProfile.id} buttonLabel="View full profile" buttonClassName="rounded-lg bg-emerald-950 px-2 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-800" />
                    <button type="button" onClick={() => { setQuizProfileId(null); setEditProfileId((current) => current === localProfile.id ? null : localProfile.id); }} className="rounded-lg bg-violet-700 px-2 py-2 text-xs font-semibold text-white">Choose profile</button>
                    <button type="button" onClick={() => { setEditProfileId(null); setQuizProfileId(null); const identity = generateLocalPlayerIdentity(localPlayers.profiles.filter(({ id }) => id !== localProfile.id).map(({ displayName }) => displayName)); void runProfileAction(() => localPlayers.updateProfileIdentity(localProfile.id, identity), `Now playing as ${identity.displayName}.`); }} className="rounded-lg bg-zinc-800 px-2 py-2 text-xs font-semibold text-zinc-200">New random identity</button>
                    <button type="button" onClick={() => { setEditProfileId(null); setQuizProfileId((current) => current === localProfile.id ? null : localProfile.id); }} className="rounded-lg bg-violet-900 px-2 py-2 text-xs font-semibold text-violet-100">Personality test</button>
                    <button
                      type="button"
                      disabled={localPlayers.profiles.length <= 1}
                      onClick={() => {
                        if (!window.confirm(`Remove ${localProfile.displayName}? Their saved games and local statistics will also be permanently removed. This cannot be undone.`)) return;
                        void runProfileAction(() => localPlayers.removeProfile(localProfile.id), "Local player removed.");
                      }}
                      className="rounded-lg bg-rose-950 px-3 py-2 text-xs font-semibold text-rose-200 disabled:opacity-40"
                    >Remove</button>
                  </div>
                  {editProfileId === localProfile.id && <div className="mt-3"><DickensIdentityChooser initialIdentity={localProfile} usedNames={localPlayers.profiles.filter(({ id }) => id !== localProfile.id).map(({ displayName }) => displayName)} title="Choose your character and portrait" confirmLabel="Save profile" onCancel={() => setEditProfileId(null)} onConfirm={async (identity) => { await runProfileAction(() => localPlayers.updateProfileIdentity(localProfile.id, identity), `Profile updated to ${identity.displayName}.`); setEditProfileId(null); }} /></div>}
                  {quizProfileId === localProfile.id && <div className="mt-3"><DickensPersonalityQuiz excludedNames={localPlayers.profiles.filter(({ id }) => id !== localProfile.id).map(({ displayName }) => displayName)} onCancel={() => setQuizProfileId(null)} onConfirm={async (identity) => { await runProfileAction(() => localPlayers.updateProfileIdentity(localProfile.id, identity), `Your closest match is ${identity.displayName}.`); setQuizProfileId(null); }} /></div>}
                </section>
              );
            })}
            <button
              type="button"
              onClick={localPlayers.useGuest}
              aria-pressed={localPlayers.activePlayer.id === "guest"}
              className={`w-full rounded-lg px-3 py-2.5 text-sm font-semibold ${localPlayers.activePlayer.id === "guest" ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-300"}`}
            >
              Guest
            </button>
          </div>
        )}
        {!localPlayers.recoveryRequired && (
          <button
            type="button"
            onClick={() => { const identity = generateLocalPlayerIdentity(localPlayers.profiles.map(({ displayName }) => displayName)); void localPlayers.createProfile(identity).then(() => setLocalProfileMessage(`${identity.displayName} was added.`)).catch((error: unknown) => setLocalProfileMessage(error instanceof Error ? error.message : "Unable to add a player.")); }}
            className="mt-3 w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Add generated player
          </button>
        )}
        {localProfileMessage && <p className="mt-2 text-sm text-zinc-400" role="status">{localProfileMessage}</p>}
        {localPlayers.persistenceError && <p className="mt-2 text-sm text-amber-300" role="alert">{localPlayers.persistenceError}</p>}
      </CollapsiblePanel>
      <section className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800" aria-label="Server connection"><ApiStatus variant="message" /></section>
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
