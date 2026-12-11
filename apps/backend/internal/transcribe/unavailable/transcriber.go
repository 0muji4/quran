package unavailable

import (
	"context"

	"quran-project/apps/backend/internal/transcribe"
)

type Transcriber struct{}

func NewTranscriber() *Transcriber {
	return &Transcriber{}
}

func (Transcriber) Transcribe(_ context.Context, _ transcribe.Request) (transcribe.Result, error) {
	return transcribe.Result{}, transcribe.ErrUnavailable
}
