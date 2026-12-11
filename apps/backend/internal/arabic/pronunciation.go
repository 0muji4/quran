package arabic

// All fields are in [0, 1].
type PronunciationScore struct {
	Accuracy     float64 `json:"accuracy"`
	Fluency      float64 `json:"fluency"`
	Completeness float64 `json:"completeness"`
	Overall      float64 `json:"overall"`
}

// probabilities holds the confidences of recognised words only.
func ScorePronunciation(alignments []Alignment, probabilities []float64, wer *float64) PronunciationScore {
	var refCount, matchCount, subCount, delCount int
	for _, a := range alignments {
		if a.RefWord != "" {
			refCount++
		}
		switch a.Op {
		case OpMatch:
			matchCount++
		case OpSubstitute:
			subCount++
		case OpDelete:
			delCount++
		}
	}

	var accuracy float64
	if wer != nil {
		accuracy = clamp(1.0 - *wer)
	} else {
		denom := matchCount + subCount + delCount
		if denom < 1 {
			denom = 1
		}
		accuracy = clamp(float64(matchCount) / float64(denom))
	}

	completenessDenom := refCount
	if completenessDenom < 1 {
		completenessDenom = 1
	}
	completeness := clamp(float64(refCount-delCount) / float64(completenessDenom))

	var fluency float64
	if len(probabilities) > 0 {
		sum := 0.0
		for _, p := range probabilities {
			sum += p
		}
		fluency = clamp(sum / float64(len(probabilities)))
	}

	overall := clamp((accuracy + completeness) / 2.0)
	return PronunciationScore{
		Accuracy:     accuracy,
		Fluency:      fluency,
		Completeness: completeness,
		Overall:      overall,
	}
}

func clamp(v float64) float64 {
	if v < 0 {
		return 0
	}
	if v > 1 {
		return 1
	}
	return v
}
