package auth

import "time"

const (
	ExchangeProviderAssertionPath = "/v1/auth/sessions"
	RefreshSessionPath            = "/v1/auth/sessions/refresh"
	RevokeSessionPath             = "/v1/auth/sessions/revoke"
	RecentReauthenticationPath    = "/v1/auth/reauth"

	AccessTokenLifetime      = 24 * time.Hour
	RefreshInactivityTimeout = 30 * 24 * time.Hour
)

type IdentityProvider string

const (
	ProviderApple  IdentityProvider = "apple"
	ProviderGoogle IdentityProvider = "google"
	// ProviderDevelopment is accepted only when AUTH_ENABLE_DEV_LOGIN is true.
	ProviderDevelopment IdentityProvider = "development"
)

type ProviderAssertionRequest struct {
	Provider  IdentityProvider `json:"provider"`
	Assertion string           `json:"assertion"`
	Nonce     string           `json:"nonce"`
}

type RefreshSessionRequest struct {
	RefreshToken string `json:"refreshToken"`
}

type RevokeSessionRequest struct {
	RefreshToken string `json:"refreshToken"`
}

type Account struct {
	PlayerID         string `json:"playerId"`
	DisplayName      string `json:"displayName"`
	AvatarID         string `json:"avatarId"`
	AvatarBackground string `json:"avatarBackground"`
	FriendCode       string `json:"friendCode"`
}

type SessionTokens struct {
	AccessToken      string    `json:"accessToken"`
	AccessExpiresAt  time.Time `json:"accessExpiresAt"`
	RefreshToken     string    `json:"refreshToken"`
	RefreshExpiresAt time.Time `json:"refreshExpiresAt"`
}

type SessionResponse struct {
	SessionID string        `json:"sessionId"`
	Account   Account       `json:"account"`
	Tokens    SessionTokens `json:"tokens"`
}

type RecentReauthenticationResponse struct {
	ReauthGrant string    `json:"reauthGrant"`
	ExpiresAt   time.Time `json:"expiresAt"`
}

type ErrorCode string

const (
	ErrorInvalidAssertion             ErrorCode = "auth_invalid_assertion"
	ErrorInvalidNonce                 ErrorCode = "auth_invalid_nonce"
	ErrorRefreshInvalid               ErrorCode = "auth_refresh_invalid"
	ErrorRefreshExpired               ErrorCode = "auth_refresh_expired"
	ErrorRefreshReused                ErrorCode = "auth_refresh_reused"
	ErrorAccessExpired                ErrorCode = "auth_access_expired"
	ErrorSessionRevoked               ErrorCode = "auth_session_revoked"
	ErrorRecentReauthenticationNeeded ErrorCode = "auth_recent_reauthentication_required"
	ErrorProviderUnavailable          ErrorCode = "auth_provider_unavailable"
	ErrorRateLimited                  ErrorCode = "auth_rate_limited"
)

type ErrorResponse struct {
	Code          ErrorCode `json:"code"`
	Message       string    `json:"message"`
	CorrelationID string    `json:"correlationId"`
}
