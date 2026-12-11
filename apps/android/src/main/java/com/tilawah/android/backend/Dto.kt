package com.tilawah.android.backend

/** Field names match apps/web/app/lib/storage.ts and the iOS backend types. */

data class SurahSummary(
    val id: String,
    val nameAr: String,
    val nameEn: String,
    val revelationPlace: String,
    val ayahCount: Int,
)

data class AyahDetail(
    val id: String,
    val surahId: String,
    val ayahNumber: Int,
    val textAr: String,
    val textEn: String?,
    val transliteration: String?,
)

data class ReferenceAudio(
    val signedUrl: String,
    val expiresAt: String,
)

data class SignedUploadPayload(
    val url: String,
    val expiresAt: String,
    val uploadKey: String,
)

enum class ScoringStatus {
    Queued,
    Running,
    Completed,
    Failed,
}

data class WordAlignment(
    val refWord: String?,
    val hypWord: String?,
    val op: String,
)

data class PronunciationFeedback(
    val accuracy: Double,
    val completeness: Double,
    val overall: Double,
    val referenceAudioUrl: String?,
    val transcript: String?,
    val wer: Double?,
    val cer: Double?,
    val wordAlignments: List<WordAlignment>,
)

data class ScoreSegment(
    val label: String,
    val score: Double,
)

data class ScoringResultPayload(
    val jobId: String,
    val status: ScoringStatus,
    /** Whole points out of 100, the scale history and the result screen use. */
    val score: Int?,
    val verdict: String?,
    val segments: List<ScoreSegment>,
    val feedback: PronunciationFeedback?,
)
