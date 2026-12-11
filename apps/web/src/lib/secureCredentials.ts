import { Capacitor } from "@capacitor/core";

export const NATIVE_REFRESH_CREDENTIAL_KEY = "refresh-session-v1";
const NATIVE_CREDENTIAL_KEY_PREFIX = "tinesty-credentials_";
const MAX_REFRESH_TOKEN_LENGTH = 8_192;

export type NativeRefreshCredential = Readonly<{
  version: 1;
  refreshToken: string;
  expiresAt: string;
}>;

export type SecureCredentialAdapter = Readonly<{
  initialize: () => Promise<void>;
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}>;

export class NativeCredentialStorageUnavailableError extends Error {
  constructor() {
    super("Tinesty credentials can be stored only in the native Android and iOS apps");
    this.name = "NativeCredentialStorageUnavailableError";
  }
}

export class InvalidNativeCredentialError extends Error {
  constructor(message = "The stored Tinesty session credential is invalid") {
    super(message);
    this.name = "InvalidNativeCredentialError";
  }
}

function isIsoTimestamp(value: string) {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString() === value;
}

export function parseNativeRefreshCredential(value: string): NativeRefreshCredential {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new InvalidNativeCredentialError();
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new InvalidNativeCredentialError();
  }
  const record = parsed as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  if (
    keys.length !== 3
    || keys[0] !== "expiresAt"
    || keys[1] !== "refreshToken"
    || keys[2] !== "version"
    || record.version !== 1
    || typeof record.refreshToken !== "string"
    || record.refreshToken.length === 0
    || record.refreshToken.length > MAX_REFRESH_TOKEN_LENGTH
    || record.refreshToken.trim() !== record.refreshToken
    || typeof record.expiresAt !== "string"
    || !isIsoTimestamp(record.expiresAt)
  ) {
    throw new InvalidNativeCredentialError();
  }

  return {
    version: 1,
    refreshToken: record.refreshToken,
    expiresAt: record.expiresAt,
  };
}

export function serializeNativeRefreshCredential(credential: NativeRefreshCredential) {
  return JSON.stringify(parseNativeRefreshCredential(JSON.stringify(credential)));
}

export class SecureCredentialRepository {
  private operationTail: Promise<void> = Promise.resolve();
  private initialized = false;
  private readonly native: boolean;
  private readonly adapter: SecureCredentialAdapter | null;

  constructor(
    native: boolean,
    adapter: SecureCredentialAdapter | null,
  ) {
    this.native = native;
    this.adapter = adapter;
  }

  isAvailable() {
    return this.native && this.adapter !== null;
  }

  read(): Promise<NativeRefreshCredential | null> {
    if (!this.isAvailable()) return Promise.resolve(null);
    return this.run(async (adapter) => {
      const stored = await adapter.getItem(NATIVE_REFRESH_CREDENTIAL_KEY);
      return stored === null ? null : parseNativeRefreshCredential(stored);
    });
  }

  write(credential: NativeRefreshCredential): Promise<void> {
    if (!this.isAvailable()) return Promise.reject(new NativeCredentialStorageUnavailableError());
    const serialized = serializeNativeRefreshCredential(credential);
    return this.run((adapter) => adapter.setItem(NATIVE_REFRESH_CREDENTIAL_KEY, serialized));
  }

  remove(): Promise<void> {
    if (!this.isAvailable()) return Promise.reject(new NativeCredentialStorageUnavailableError());
    return this.run((adapter) => adapter.removeItem(NATIVE_REFRESH_CREDENTIAL_KEY));
  }

  private run<T>(operation: (adapter: SecureCredentialAdapter) => Promise<T>): Promise<T> {
    const pending = this.operationTail.then(async () => {
      const adapter = this.adapter;
      if (!this.native || !adapter) throw new NativeCredentialStorageUnavailableError();
      if (!this.initialized) {
        await adapter.initialize();
        this.initialized = true;
      }
      return operation(adapter);
    });
    this.operationTail = pending.then(() => undefined, () => undefined);
    return pending;
  }
}

export function createSecureCredentialRepository(options: {
  native: boolean;
  adapter: SecureCredentialAdapter | null;
}) {
  return new SecureCredentialRepository(options.native, options.adapter);
}

function isSupportedNativePlatform() {
  if (!Capacitor.isNativePlatform()) return false;
  const platform = Capacitor.getPlatform();
  return platform === "android" || platform === "ios";
}

async function createNativeAdapter(): Promise<SecureCredentialAdapter> {
  const { KeychainAccess, SecureStorage } = await import("@aparajita/capacitor-secure-storage");
  return {
    initialize: async () => {
      await SecureStorage.setSynchronize(false);
      await SecureStorage.setDefaultKeychainAccess(KeychainAccess.whenUnlockedThisDeviceOnly);
      await SecureStorage.setKeyPrefix(NATIVE_CREDENTIAL_KEY_PREFIX);
    },
    getItem: (key) => SecureStorage.getItem(key),
    setItem: (key, value) => SecureStorage.setItem(key, value),
    removeItem: (key) => SecureStorage.removeItem(key),
  };
}

let nativeRepositoryPromise: Promise<SecureCredentialRepository> | null = null;

async function nativeRepository() {
  if (!isSupportedNativePlatform()) return null;
  if (!nativeRepositoryPromise) {
    nativeRepositoryPromise = createNativeAdapter().then((adapter) =>
      createSecureCredentialRepository({ native: true, adapter }),
    );
  }
  return nativeRepositoryPromise;
}

export function isNativeCredentialStorageAvailable() {
  return isSupportedNativePlatform();
}

export async function readNativeRefreshCredential() {
  const repository = await nativeRepository();
  return repository ? repository.read() : null;
}

export async function writeNativeRefreshCredential(credential: NativeRefreshCredential) {
  const repository = await nativeRepository();
  if (!repository) throw new NativeCredentialStorageUnavailableError();
  await repository.write(credential);
}

export async function removeNativeRefreshCredential() {
  const repository = await nativeRepository();
  if (!repository) throw new NativeCredentialStorageUnavailableError();
  await repository.remove();
}
