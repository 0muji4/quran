package com.tilawah.android.backend

class MockPreferencesClient(
    var preferencesResult: Result<PracticePreferences> = Result.success(PracticePreferences.Default),
    var updateResult: (PracticePreferencesPatch) -> Result<PracticePreferences> = {
        Result.success(PracticePreferences.Default)
    },
) : PreferencesClient {

    val callLog: MutableList<String> = mutableListOf()
    val patches: MutableList<PracticePreferencesPatch> = mutableListOf()

    override suspend fun preferences(): PracticePreferences {
        callLog += "preferences"
        return preferencesResult.getOrThrow()
    }

    override suspend fun updatePreferences(patch: PracticePreferencesPatch): PracticePreferences {
        callLog += "updatePreferences"
        patches += patch
        return updateResult(patch).getOrThrow()
    }
}
