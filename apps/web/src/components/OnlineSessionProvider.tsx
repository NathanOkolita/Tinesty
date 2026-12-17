"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { IdentityProvider } from "@/lib/authContract";
import { createAuthHttpClient, OnlineApiError } from "@/lib/onlinePlatformHttp";
import type { OnlineAccount } from "@/lib/onlinePlatform";
import {
  isNativeCredentialStorageAvailable,
  InvalidNativeCredentialError,
  readNativeRefreshCredential,
  removeNativeRefreshCredential,
  writeNativeRefreshCredential,
} from "@/lib/secureCredentials";
import { onlinePlatformModeForSession, transitionOnlineSession, type OnlineSessionState } from "@/lib/onlineSession";

type SessionContextValue = Readonly<{
  state: OnlineSessionState;
  account: OnlineAccount | null;
  accessToken: string | null;
  apiBase: string | null;
  signInWithAssertion: (provider: IdentityProvider, assertion: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}>;

const OnlineSessionContext = createContext<SessionContextValue | null>(null);

function rejectedReason(error: unknown) {
  return error instanceof OnlineApiError && error.status === 401 ? "credentialRevoked" as const : null;
}

export function OnlineSessionProvider({ children }: { children: ReactNode }) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? null;
  const developmentKey = process.env.NODE_ENV !== "production" ? process.env.NEXT_PUBLIC_TINESTY_DEV_PLAYER_KEY : undefined;
  const [state, setState] = useState<OnlineSessionState>(apiBase
    ? { status: "signedOut", reason: "notStarted" }
    : { status: "unavailable", reason: "notConfigured" });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const refreshToken = useRef<string | null>(null);
  const started = useRef(false);
  const authClient = useMemo(() => apiBase ? createAuthHttpClient(apiBase) : null, [apiBase]);

  const establish = useCallback(async (session: Awaited<ReturnType<NonNullable<typeof authClient>["refresh"]>>, persist: boolean) => {
    if (persist) {
      await writeNativeRefreshCredential({ version: 1, refreshToken: session.tokens.refreshToken, expiresAt: new Date(session.tokens.refreshExpiresAt).toISOString() });
    }
    refreshToken.current = session.tokens.refreshToken;
    setAccessToken(session.tokens.accessToken);
    setState((current) => transitionOnlineSession(current, { type: "SESSION_ESTABLISHED", account: session.account, accessExpiresAt: session.tokens.accessExpiresAt }));
  }, []);

  const restore = useCallback(async () => {
    if (!authClient) return;
    setState((current) => transitionOnlineSession(current, { type: "RESTORE_STARTED" }));
    const native = isNativeCredentialStorageAvailable();
    try {
      const stored = native ? await readNativeRefreshCredential() : null;
      if (stored) {
        if (new Date(stored.expiresAt).valueOf() <= Date.now()) {
          await removeNativeRefreshCredential();
          setState((current) => transitionOnlineSession(current, { type: "SESSION_REJECTED", reason: "credentialExpired" }));
          return;
        }
        refreshToken.current = stored.refreshToken;
        await establish(await authClient.refresh({ refreshToken: stored.refreshToken }), true);
        return;
      }
      if (developmentKey) {
        await establish(await authClient.exchange({ provider: "development", assertion: developmentKey, nonce: crypto.randomUUID() }), false);
        return;
      }
      setState((current) => transitionOnlineSession(current, { type: "RESTORE_EMPTY" }));
    } catch (error) {
      if (error instanceof InvalidNativeCredentialError) {
        refreshToken.current = null;
        setAccessToken(null);
        setState((current) => transitionOnlineSession(current, { type: "SESSION_REJECTED", reason: "credentialInvalid" }));
        return;
      }
      const reason = rejectedReason(error);
      if (reason) {
        refreshToken.current = null;
        setAccessToken(null);
        if (native) await removeNativeRefreshCredential().catch(() => undefined);
        setState((current) => transitionOnlineSession(current, { type: "SESSION_REJECTED", reason }));
      } else {
        setState((current) => transitionOnlineSession(current, { type: "FAILED", phase: "restore", recoverable: true }));
      }
    }
  }, [authClient, developmentKey, establish]);

  useEffect(() => {
    if (started.current || !authClient) return;
    started.current = true;
    void restore();
  }, [authClient, restore]);

  const signInWithAssertion = useCallback(async (provider: IdentityProvider, assertion: string) => {
    if (!authClient) throw new Error("Online accounts are not configured");
    setState((current) => transitionOnlineSession(current, { type: "AUTH_STARTED", provider }));
    try {
      await establish(await authClient.exchange({ provider, assertion, nonce: crypto.randomUUID() }), isNativeCredentialStorageAvailable());
    } catch (error) {
      setState((current) => transitionOnlineSession(current, { type: "FAILED", phase: "exchange", recoverable: true }));
      throw error;
    }
  }, [authClient, establish]);

  const refresh = useCallback(async () => {
    if (!authClient || !refreshToken.current) throw new Error("No refresh credential is available");
    setState((current) => transitionOnlineSession(current, { type: "REFRESH_STARTED" }));
    try {
      await establish(await authClient.refresh({ refreshToken: refreshToken.current }), isNativeCredentialStorageAvailable());
    } catch (error) {
      const reason = rejectedReason(error);
      if (reason) {
        refreshToken.current = null;
        setAccessToken(null);
        if (isNativeCredentialStorageAvailable()) await removeNativeRefreshCredential().catch(() => undefined);
        setState((current) => transitionOnlineSession(current, { type: "SESSION_REJECTED", reason }));
      } else {
        setState((current) => transitionOnlineSession(current, { type: "FAILED", phase: "refresh", recoverable: true }));
      }
      throw error;
    }
  }, [authClient, establish]);

  const signOut = useCallback(async () => {
    const token = refreshToken.current;
    if (!authClient || !token) return;
    setState((current) => transitionOnlineSession(current, { type: "SIGN_OUT_STARTED" }));
    try {
      await authClient.revoke({ refreshToken: token });
    } finally {
      refreshToken.current = null;
      setAccessToken(null);
      if (isNativeCredentialStorageAvailable()) await removeNativeRefreshCredential().catch(() => undefined);
      setState((current) => transitionOnlineSession(current, { type: "SIGNED_OUT" }));
    }
  }, [authClient]);

  const account = state.status === "signedIn" || state.status === "refreshing" || state.status === "signingOut" || state.status === "reauthRequired"
    ? state.account
    : state.status === "error" && state.returnTo === "signedIn" ? state.account ?? null : null;
  const value = useMemo<SessionContextValue>(() => ({ state, account, accessToken, apiBase, signInWithAssertion, signOut, refresh }), [state, account, accessToken, apiBase, signInWithAssertion, signOut, refresh]);
  return <OnlineSessionContext.Provider value={value}>{children}</OnlineSessionContext.Provider>;
}

export function useOnlineSession() {
  const value = useContext(OnlineSessionContext);
  if (!value) throw new Error("useOnlineSession must be used inside OnlineSessionProvider");
  return { ...value, mode: onlinePlatformModeForSession(value.state) } as const;
}
