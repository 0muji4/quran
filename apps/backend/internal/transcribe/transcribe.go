package transcribe

import (
	"context"
	"errors"
	"io"
	"time"
)

type Request struct {
	Audio        io.Reader
	ExpectedText string
}

type Result struct {
	Transcript string
	Words      []Word
}

// Word is a recognized token with timing and confidence in [0,1].
type Word struct {
	Text       string
	Start      time.Duration
	End        time.Duration
	Confidence float64
}

type Transcriber interface {
	Transcribe(ctx context.Context, req Request) (Result, error)
}

var ErrUnavailable = errors.New("transcribe: transcriber not configured")
