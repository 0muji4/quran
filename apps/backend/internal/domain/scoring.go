package domain

import (
	"encoding/json"
	"time"
)

// The values must match the scoring_jobs_status_check constraint.
type ScoringStatus string

const (
	ScoringStatusQueued    ScoringStatus = "QUEUED"
	ScoringStatusRunning   ScoringStatus = "RUNNING"
	ScoringStatusCompleted ScoringStatus = "COMPLETED"
	ScoringStatusFailed    ScoringStatus = "FAILED"
)

type ScoringJob struct {
	SessionID  string
	UploadKey  string
	Status     ScoringStatus
	Score      *float64
	Verdict    *string
	Segments   json.RawMessage
	Evaluation json.RawMessage
	CreatedAt  time.Time
}
