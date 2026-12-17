package platform

import (
	"encoding/json"
	"time"
)

const (
	MatchesPath           = "/v1/matches"
	CareersPath           = "/v1/careers"
	FriendsPath           = "/v1/friends"
	FriendInvitationsPath = "/v1/friend-invitations"
)

type MatchStatus string

const (
	MatchInvited  MatchStatus = "invited"
	MatchActive   MatchStatus = "active"
	MatchComplete MatchStatus = "complete"
	MatchDeclined MatchStatus = "declined"
	MatchCanceled MatchStatus = "canceled"
)

type InvitationStatus string

const (
	InvitationPending  InvitationStatus = "pending"
	InvitationAccepted InvitationStatus = "accepted"
	InvitationDeclined InvitationStatus = "declined"
)

type PlayerSummary struct {
	PlayerID         string `json:"playerId"`
	DisplayName      string `json:"displayName"`
	AvatarID         string `json:"avatarId"`
	AvatarBackground string `json:"avatarBackground"`
}

type MatchParticipant struct {
	Player           PlayerSummary    `json:"player"`
	SeatIndex        int              `json:"seatIndex"`
	InvitationStatus InvitationStatus `json:"invitationStatus"`
}

type MatchSummary struct {
	ID                   string             `json:"id"`
	GameID               string             `json:"gameId"`
	RulesVersion         string             `json:"rulesVersion"`
	Status               MatchStatus        `json:"status"`
	Revision             int64              `json:"revision"`
	CurrentParticipantID *string            `json:"currentParticipantId"`
	Participants         []MatchParticipant `json:"participants"`
	UpdatedAt            time.Time          `json:"updatedAt"`
}

type MatchDetail struct {
	MatchSummary
	Configuration json.RawMessage `json:"configuration"`
	State         json.RawMessage `json:"state"`
}

type CreateMatchRequest struct {
	GameID           string          `json:"gameId"`
	RulesVersion     string          `json:"rulesVersion"`
	InvitedPlayerIDs []string        `json:"invitedPlayerIds"`
	Configuration    json.RawMessage `json:"configuration"`
	IdempotencyKey   string          `json:"idempotencyKey"`
}

type SubmitTurnRequest struct {
	ExpectedRevision int64           `json:"expectedRevision"`
	IdempotencyKey   string          `json:"idempotencyKey"`
	Command          json.RawMessage `json:"command"`
}

type CareerSummary struct {
	PlayerID  string          `json:"playerId"`
	GameID    string          `json:"gameId"`
	Revision  int64           `json:"revision"`
	Progress  json.RawMessage `json:"progress"`
	UpdatedAt time.Time       `json:"updatedAt"`
}

type FriendSummary struct {
	Player  PlayerSummary `json:"player"`
	SinceAt time.Time     `json:"sinceAt"`
}

type FriendInvitationRequest struct {
	FriendCode     string `json:"friendCode"`
	IdempotencyKey string `json:"idempotencyKey"`
}

type FriendInvitationSummary struct {
	InvitationID string           `json:"invitationId"`
	Direction    string           `json:"direction"`
	Player       PlayerSummary    `json:"player"`
	Status       InvitationStatus `json:"status"`
	CreatedAt    time.Time        `json:"createdAt"`
}

func MatchPath(matchID string) string           { return MatchesPath + "/" + matchID }
func MatchTurnPath(matchID string) string       { return MatchPath(matchID) + "/turns" }
func MatchInvitationPath(matchID string) string { return MatchPath(matchID) + "/invitation" }
func MatchRematchPath(matchID string) string    { return MatchPath(matchID) + "/rematch" }
