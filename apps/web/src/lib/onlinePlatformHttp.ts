import {
  AUTH_API_V1,
  parseAuthSessionResponse,
  type AuthSessionResponse,
  type ProviderAssertionRequest,
  type RefreshSessionRequest,
  type RevokeSessionRequest,
} from "./authContract.ts";
import type { OnlinePlatformTransport } from "./onlinePlatformContract.ts";

export class OnlineApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "OnlineApiError";
    this.status = status;
  }
}

function normalizedBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/$/, "");
}

async function parsedJson(response: Response) {
  const value = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok) {
    const message = typeof value?.message === "string" ? value.message : `Online request failed (${response.status})`;
    throw new OnlineApiError(response.status, message);
  }
  return value;
}

export function createOnlinePlatformTransport(
  baseUrl: string,
  request: typeof fetch = fetch,
): OnlinePlatformTransport {
  const base = normalizedBaseUrl(baseUrl);
  return async <T>(path: string, init: Readonly<{ method: "GET" | "POST" | "PUT"; accessToken: string; body?: unknown }>) => {
    const response = await request(`${base}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${init.accessToken}`,
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    return await parsedJson(response) as T;
  };
}

export function createAuthHttpClient(baseUrl: string, request: typeof fetch = fetch) {
  const base = normalizedBaseUrl(baseUrl);
  const post = async (path: string, body: unknown) => {
    const response = await request(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return parsedJson(response);
  };
  return {
    exchange: async (body: ProviderAssertionRequest): Promise<AuthSessionResponse> =>
      parseAuthSessionResponse(await post(AUTH_API_V1.exchangeProviderAssertion, body)),
    refresh: async (body: RefreshSessionRequest): Promise<AuthSessionResponse> =>
      parseAuthSessionResponse(await post(AUTH_API_V1.refreshSession, body)),
    revoke: async (body: RevokeSessionRequest): Promise<void> => {
      const response = await request(`${base}${AUTH_API_V1.revokeSession}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) await parsedJson(response);
    },
  } as const;
}
