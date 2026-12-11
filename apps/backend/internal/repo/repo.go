package repo

import (
	"context"
	"encoding/json"
	"time"

	"quran-project/apps/backend/internal/domain"
)

type SurahRepository interface {
	ListSurahs(ctx context.Context) ([]domain.Surah, error)
	GetSurah(ctx context.Context, id int32) (domain.Surah, error)
}

type AyahRepository interface {
	ListBySurah(ctx context.Context, surahID int32) ([]domain.Ayah, error)
	GetAyah(ctx context.Context, id int64) (domain.Ayah, error)
	// GetByNumber returns the verse or domain.ErrAyahNotFound.
	GetByNumber(ctx context.Context, surahID, ayahNumber int32) (domain.Ayah, error)
}

type StartScoringJobParams struct {
	SessionID         string
	UserID            string
	UploadKey         string
	SurahID           int32
	AyahID            int64
	AyahNumber        int32
	ReferenceAudioKey string
}

type ScoringJobRepository interface {
	// Start upserts the job in RUNNING state and returns its created_at.
	Start(ctx context.Context, params StartScoringJobParams) (time.Time, error)
	Complete(ctx context.Context, sessionID string, score float64, evaluation json.RawMessage) error
	MarkFailed(ctx context.Context, sessionID string) error
	// Get returns the job or domain.ErrScoringJobNotFound.
	Get(ctx context.Context, sessionID string) (domain.ScoringJob, error)
}
