import type { IdentityProvider } from "./authContract.ts";
import type { OnlineAccount, OnlinePlatformMode } from "./onlinePlatform.ts";

export type SignedOutReason =
  | "notStarted"
  | "noCredential"
  | "userSignedOut"
  | "credentialExpired"
  | "credentialRevoked"
  | "credentialInvalid";

export type ReauthenticationOperation =
  | "linkIdentity"
  | "removeIdentity"
  | "deleteAccount";

export type SessionFailurePhase =
  | "restore"
  | "exchange"
  | "refresh"
  | "reauthenticate"
  | "signOut";

type EstablishedSession = Readonly<{
  account: OnlineAccount;
  accessExpiresAt: string;
}>;

export type OnlineSessionState =
  | Readonly<{ status: "unavailable"; reason: "notConfigured" | "unsupportedPlatform" }>
  | Readonly<{ status: "signedOut"; reason: SignedOutReason }>
  | Readonly<{ status: "restoring" }>
  | Readonly<{ status: "authenticating"; provider: IdentityProvider }>
  | (Readonly<{ status: "signedIn" }> & EstablishedSession)
  | (Readonly<{ status: "refreshing" }> & EstablishedSession)
  | (Readonly<{
    status: "reauthRequired";
    operation: ReauthenticationOperation;
  }> & EstablishedSession)
  | (Readonly<{ status: "signingOut" }> & EstablishedSession)
  | Readonly<{
    status: "error";
    phase: SessionFailurePhase;
    recoverable: boolean;
    returnTo: "signedOut" | "signedIn";
    account?: OnlineAccount;
    accessExpiresAt?: string;
  }>;

export type OnlineSessionEvent =
  | Readonly<{ type: "CONFIGURED" }>
  | Readonly<{ type: "DISABLED"; reason: "notConfigured" | "unsupportedPlatform" }>
  | Readonly<{ type: "RESTORE_STARTED" }>
  | Readonly<{ type: "RESTORE_EMPTY" }>
  | Readonly<{ type: "AUTH_STARTED"; provider: IdentityProvider }>
  | Readonly<{ type: "SESSION_ESTABLISHED" } & EstablishedSession>
  | Readonly<{ type: "REFRESH_STARTED" }>
  | Readonly<{ type: "SESSION_REJECTED"; reason: Extract<SignedOutReason, "credentialExpired" | "credentialRevoked" | "credentialInvalid"> }>
  | Readonly<{ type: "REAUTH_REQUIRED"; operation: ReauthenticationOperation }>
  | Readonly<{ type: "REAUTH_FINISHED" }>
  | Readonly<{ type: "SIGN_OUT_STARTED" }>
  | Readonly<{ type: "SIGNED_OUT" }>
  | Readonly<{ type: "FAILED"; phase: SessionFailurePhase; recoverable: boolean }>
  | Readonly<{ type: "DISMISS_ERROR" }>;

export class InvalidOnlineSessionTransitionError extends Error {
  constructor(state: OnlineSessionState, event: OnlineSessionEvent) {
    super(`Cannot apply ${event.type} while the online session is ${state.status}`);
    this.name = "InvalidOnlineSessionTransitionError";
  }
}

function established(state: OnlineSessionState): EstablishedSession | null {
  if (
    state.status === "signedIn"
    || state.status === "refreshing"
    || state.status === "reauthRequired"
    || state.status === "signingOut"
  ) {
    return { account: state.account, accessExpiresAt: state.accessExpiresAt };
  }
  return null;
}

export function transitionOnlineSession(
  state: OnlineSessionState,
  event: OnlineSessionEvent,
): OnlineSessionState {
  if (event.type === "DISABLED") {
    return { status: "unavailable", reason: event.reason };
  }

  switch (event.type) {
    case "CONFIGURED":
      if (state.status === "unavailable") return { status: "signedOut", reason: "notStarted" };
      break;
    case "RESTORE_STARTED":
      if (state.status === "signedOut") return { status: "restoring" };
      break;
    case "RESTORE_EMPTY":
      if (state.status === "restoring") return { status: "signedOut", reason: "noCredential" };
      break;
    case "AUTH_STARTED":
      if (state.status === "signedOut" || (state.status === "error" && state.returnTo === "signedOut")) {
        return { status: "authenticating", provider: event.provider };
      }
      break;
    case "SESSION_ESTABLISHED":
      if (state.status === "restoring" || state.status === "authenticating" || state.status === "refreshing") {
        return {
          status: "signedIn",
          account: event.account,
          accessExpiresAt: event.accessExpiresAt,
        };
      }
      break;
    case "REFRESH_STARTED": {
      const session = established(state);
      if (state.status === "signedIn" && session) return { status: "refreshing", ...session };
      break;
    }
    case "SESSION_REJECTED":
      if (state.status === "restoring" || state.status === "refreshing") {
        return { status: "signedOut", reason: event.reason };
      }
      break;
    case "REAUTH_REQUIRED": {
      const session = established(state);
      if (state.status === "signedIn" && session) {
        return { status: "reauthRequired", operation: event.operation, ...session };
      }
      break;
    }
    case "REAUTH_FINISHED": {
      const session = established(state);
      if (state.status === "reauthRequired" && session) return { status: "signedIn", ...session };
      break;
    }
    case "SIGN_OUT_STARTED": {
      const session = established(state);
      if ((state.status === "signedIn" || state.status === "reauthRequired") && session) {
        return { status: "signingOut", ...session };
      }
      break;
    }
    case "SIGNED_OUT":
      if (state.status === "signingOut") {
        return { status: "signedOut", reason: "userSignedOut" };
      }
      break;
    case "FAILED": {
      const session = established(state);
      const expectedStatus: Record<SessionFailurePhase, OnlineSessionState["status"]> = {
        restore: "restoring",
        exchange: "authenticating",
        refresh: "refreshing",
        reauthenticate: "reauthRequired",
        signOut: "signingOut",
      };
      if (state.status === expectedStatus[event.phase]) {
        return {
          status: "error",
          phase: event.phase,
          recoverable: event.recoverable,
          returnTo: session ? "signedIn" : "signedOut",
          ...(session ?? {}),
        };
      }
      break;
    }
    case "DISMISS_ERROR":
      if (state.status === "error") {
        if (state.returnTo === "signedIn" && state.account && state.accessExpiresAt) {
          return {
            status: "signedIn",
            account: state.account,
            accessExpiresAt: state.accessExpiresAt,
          };
        }
        return { status: "signedOut", reason: "notStarted" };
      }
      break;
    default:
      break;
  }
  throw new InvalidOnlineSessionTransitionError(state, event);
}

export function onlinePlatformModeForSession(state: OnlineSessionState): OnlinePlatformMode {
  if (state.status === "unavailable") return "unavailable";
  if (
    state.status === "signedIn"
    || state.status === "refreshing"
    || state.status === "reauthRequired"
    || state.status === "signingOut"
    || (state.status === "error" && state.returnTo === "signedIn")
  ) {
    return "signedIn";
  }
  return "signedOut";
}
