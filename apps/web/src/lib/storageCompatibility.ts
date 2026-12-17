export const LOCAL_STORAGE_KEYS = {
  developmentPlayerKey: "word-shuffle:development-player-key",
  visitorId: "word-slide:visitor-id",
  soundEnabled: "word-shuffle:sound",
  musicEnabled: "word-shuffle:music",
  soundVolume: "word-shuffle:sound-volume",
  musicVolume: "word-shuffle:music-volume",
  musicCategory: "word-shuffle:music-category",
  wordSlideStats: "word-shuffle:stats",
  boardColor: "word-slide:board-color",
  tileColor: "word-slide:tile-color",
  buttonColor: "word-slide:button-color",
  interstitialAdState: "word-slide:interstitial-ad-state",
  preferredPlayerAnimal: "tinesty:preferred-player-animal:v1",
  investmentOfflineGame: "tinesty:investment-dynasty:offline-game:v1",
  investmentGuidedPrompts: "tinesty:investment-dynasty:guided-prompts:v1",
  investmentGuidedIntroSeen: "tinesty:investment-dynasty:guided-intro-seen:v1",
  transportGuidedTutorial: "tinesty:transport-tinesty:guided-tutorial:v1",
  transportGuidedTutorialSeen: "tinesty:transport-tinesty:guided-tutorial-seen:v1",
  bustedOfflineGame: "tinesty:high-roller:offline-game:v1",
  localProfiles: "tinesty:local-profiles:v1",
  hapticsEnabled: "tinesty:haptics:v1",
  highContrast: "tinesty:high-contrast:v1",
  reducedMotion: "tinesty:reduced-motion:v1",
  aiAnimationSpeed: "tinesty:ai-animation-speed:v1",
  localRetention: "tinesty:local-retention:v1",
} as const;

export const SESSION_STORAGE_KEYS = {
  splashSeen: "tinesty:splash-seen",
} as const;

export type CompatibilityStorageKey =
  (typeof LOCAL_STORAGE_KEYS)[keyof typeof LOCAL_STORAGE_KEYS];

export type CompatibilityStorageKind =
  | "structured-data"
  | "preference"
  | "device-state"
  | "development-identifier";

export type CompatibilityStorageDefinition = {
  key: CompatibilityStorageKey;
  kind: CompatibilityStorageKind;
  includeInManualBackup: boolean;
  futureMigration: "import" | "retire";
};

export const COMPATIBILITY_STORAGE_DEFINITIONS: readonly CompatibilityStorageDefinition[] = [
  { key: LOCAL_STORAGE_KEYS.developmentPlayerKey, kind: "development-identifier", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.visitorId, kind: "device-state", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.soundEnabled, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.musicEnabled, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.soundVolume, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.musicVolume, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.musicCategory, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.wordSlideStats, kind: "structured-data", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.boardColor, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.tileColor, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.buttonColor, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.interstitialAdState, kind: "device-state", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.preferredPlayerAnimal, kind: "preference", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.investmentOfflineGame, kind: "structured-data", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.investmentGuidedPrompts, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.investmentGuidedIntroSeen, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.transportGuidedTutorial, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.bustedOfflineGame, kind: "structured-data", includeInManualBackup: false, futureMigration: "retire" },
  { key: LOCAL_STORAGE_KEYS.localProfiles, kind: "structured-data", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.hapticsEnabled, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.highContrast, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.reducedMotion, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.aiAnimationSpeed, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
  { key: LOCAL_STORAGE_KEYS.localRetention, kind: "preference", includeInManualBackup: true, futureMigration: "import" },
] as const;

export type StorageReader = Pick<Storage, "getItem">;

export type CompatibilityStorageSnapshot = {
  format: "tinesty-local-storage-compatibility";
  version: 1;
  values: Partial<Record<CompatibilityStorageKey, string>>;
};

/**
 * Reads exact raw values without parsing, normalizing, moving, or deleting
 * them. A future SQLite importer can validate each value independently while
 * retaining the original source for recovery.
 */
export function captureCompatibilityStorage(
  storage: StorageReader,
): CompatibilityStorageSnapshot {
  const values: Partial<Record<CompatibilityStorageKey, string>> = {};
  for (const { key } of COMPATIBILITY_STORAGE_DEFINITIONS) {
    const value = storage.getItem(key);
    if (value !== null) values[key] = value;
  }
  return {
    format: "tinesty-local-storage-compatibility",
    version: 1,
    values,
  };
}
