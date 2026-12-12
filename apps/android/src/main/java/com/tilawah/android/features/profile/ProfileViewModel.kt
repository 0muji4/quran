package com.tilawah.android.features.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.viewModelScope
import com.tilawah.android.backend.AuthUser
import com.tilawah.android.features.history.computeStats
import com.tilawah.android.storage.AuthSession
import com.tilawah.android.storage.HistoryStore
import com.tilawah.android.storage.StoredSession
import java.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/**
 * Owns the open sheet and its ViewModels, so they share one lifetime: a
 * rotation keeps both, closing the sheet ends both, and a save that finishes
 * after a rotation still dismisses the sheet.
 */
class ProfileViewModel(
    private val authSession: AuthSession,
    historyStore: HistoryStore,
) : ViewModel() {

    val session: StateFlow<StoredSession?> = authSession.sessionFlow()
        .stateIn(viewModelScope, SharingStarted.Eagerly, null)

    val streakDays: StateFlow<Int> = historyStore.recentAttempts()
        .map { computeStats(it, Instant.now()).streakDays }
        .stateIn(viewModelScope, SharingStarted.Eagerly, 0)

    val reactivationNotice: StateFlow<Boolean> = authSession.reactivationNotice()
        .stateIn(viewModelScope, SharingStarted.Eagerly, false)

    private val _activeSheet = MutableStateFlow<ProfileSheet?>(null)
    val activeSheet: StateFlow<ProfileSheet?> = _activeSheet.asStateFlow()

    /**
     * The Activity's store would keep a closed sheet's draft, passwords
     * included. This one survives rotation and clears when the sheet closes,
     * cancelling any save still running.
     */
    val sheetViewModels: ViewModelStoreOwner = object : ViewModelStoreOwner {
        override val viewModelStore = ViewModelStore()
    }

    init {
        viewModelScope.launch {
            session.collect { if (it == null) dismissSheet() }
        }
    }

    fun showSheet(sheet: ProfileSheet) {
        // One sheet at a time: clearing below would pull the ViewModel
        // out from under a sheet that is still on screen.
        if (_activeSheet.value != null) return
        // Composition hears about a dismiss one dispatch late, so a last
        // frame of the closing sheet can re-create its ViewModel.
        sheetViewModels.viewModelStore.clear()
        _activeSheet.value = sheet
    }

    fun dismissSheet() {
        _activeSheet.value = null
        sheetViewModels.viewModelStore.clear()
    }

    fun signOut() {
        viewModelScope.launch { authSession.clear() }
    }

    fun acknowledgeReactivationNotice() {
        viewModelScope.launch { authSession.acknowledgeReactivationNotice() }
    }

    override fun onCleared() {
        sheetViewModels.viewModelStore.clear()
    }
}

/**
 * [EditProfile] and [ChangeEmail] carry the values read when the sheet opened,
 * so a session update mid-save does not change them.
 */
sealed interface ProfileSheet {
    data class EditProfile(val user: AuthUser) : ProfileSheet
    data class ChangeEmail(val currentEmail: String) : ProfileSheet
    data object UpdatePassword : ProfileSheet
    data object DeleteAccount : ProfileSheet
}
