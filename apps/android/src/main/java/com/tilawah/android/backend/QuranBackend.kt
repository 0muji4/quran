package com.tilawah.android.backend

import java.io.File

/** Implementations throw only [com.tilawah.android.app.AppError]. */
interface QuranBackend {

    suspend fun surahs(limit: Int? = null, offset: Int? = null): List<SurahSummary>

    suspend fun surah(id: String): SurahSummary?

    suspend fun ayah(surahId: String, ayahNumber: Int): AyahDetail?

    suspend fun ayahs(surahId: String): List<AyahDetail>

    suspend fun referenceAudio(surahId: String, ayah: Int): ReferenceAudio

    suspend fun requestSignedUploadUrl(
        filename: String,
        contentType: String,
    ): SignedUploadPayload

    suspend fun uploadAudio(file: File, signedUrl: String, contentType: String)

    suspend fun createScoringJob(
        uploadKey: String,
        surahId: String,
        ayahNumber: Int?,
        sessionId: String? = null,
    ): ScoringResultPayload

    suspend fun fetchScoringJob(jobId: String): ScoringResultPayload
}
