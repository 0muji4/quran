package com.tilawah.android.reminder

import com.tilawah.android.backend.MockBackend
import com.tilawah.android.backend.SuggestionClient
import com.tilawah.android.backend.SurahSuggestion
import com.tilawah.android.backend.SurahSummary

val Ikhlas = SuggestedSurah(surahId = "112", nameEn = "Al-Ikhlas", ayahCount = 4)
val Asr = SuggestedSurah(surahId = "103", nameEn = "Al-Asr", ayahCount = 3)

/** A backend that knows the surahs of [Ikhlas] and [Asr]. */
fun backendKnowingSuggestedSurahs(): MockBackend = MockBackend(
    surahLookup = { id ->
        Result.success(
            listOf(Ikhlas, Asr).firstOrNull { it.surahId == id }?.let {
                SurahSummary(
                    id = it.surahId,
                    nameAr = "",
                    nameEn = it.nameEn,
                    revelationPlace = "makkah",
                    ayahCount = it.ayahCount,
                )
            },
        )
    },
)

class FakeSuggestionClient(var result: Result<SurahSuggestion> = Result.success(SurahSuggestion(Ikhlas.surahId))) :
    SuggestionClient {
    var callCount = 0
        private set

    override suspend fun suggestion(): SurahSuggestion {
        callCount += 1
        return result.getOrThrow()
    }
}
