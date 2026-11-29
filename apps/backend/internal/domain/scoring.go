package domain

import (
	"encoding/json"
	"time"
)

// ScoringStatus is the lifecycle state of a scoring job. The values are the
// ones the scoring_jobs_status_check constraint accepts.
type ScoringStatus string

const (
	ScoringStatusQueued    ScoringStatus = "QUEUED"
	ScoringStatusRunning   ScoringStatus = "RUNNING"
	ScoringStatusCompleted ScoringStatus = "COMPLETED"
	ScoringStatusFailed    ScoringStatus = "FAILED"
)

// ScoringJob is one recitation scoring job. Segments and Evaluation are JSON
// documents stored and returned as is.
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
