package domain

import "time"

type Surah struct {
	ID              int32
	NameAr          string
	NameEn          string
	RevelationPlace string
	AyahCount       int32
	Metadata        map[string]any
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type Ayah struct {
	ID              int64
	SurahID         int32
	AyahNumber      int32
	TextAr          string
	TextEn          string
	Transliteration string
	Metadata        map[string]any
	CreatedAt       time.Time
	UpdatedAt       time.Time
}
