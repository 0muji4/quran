package com.tilawah.android.features.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.tilawah.android.app.AppError
import com.tilawah.android.backend.ProfileService
import com.tilawah.android.storage.AuthSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Clears the local session itself after the delete, so no UI path can leave the
 * user signed in to a deleted account.
 */
class DeleteAccountViewModel(
    private val profileService: ProfileService,
    private val authSession: AuthSession,
) : ViewModel() {

    private val _state = MutableStateFlow(
        DeleteAccountUiState(confirmText = "", status = DeleteAccountStatus.Idle),
    )
    val state: StateFlow<DeleteAccountUiState> = _state.asStateFlow()

    fun setConfirmText(value: String) {
        _state.update { current ->
            current.copy(
                confirmText = value,
                status = if (current.status is DeleteAccountStatus.Error) DeleteAccountStatus.Idle else current.status,
            )
        }
    }

    fun clearError() {
        _state.update { current ->
            if (current.status is DeleteAccountStatus.Error) current.copy(status = DeleteAccountStatus.Idle)
            else current
        }
    }

    fun canSubmit(): Boolean = !_state.value.isSubmitting &&
        _state.value.confirmText == CONFIRMATION_PHRASE

    fun submit(onSuccess: () -> Unit) {
        val snapshot = _state.value
        if (snapshot.confirmText != CONFIRMATION_PHRASE) {
            _state.update { it.copy(status = DeleteAccountStatus.Error(PREFLIGHT_MESSAGE)) }
            return
        }
        if (snapshot.isSubmitting) return

        _state.update { it.copy(status = DeleteAccountStatus.Submitting) }
        viewModelScope.launch {
            try {
                profileService.deleteAccount()
                authSession.clear()
                _state.update { it.copy(status = DeleteAccountStatus.Idle) }
                onSuccess()
            } catch (cause: AppError) {
                _state.update { it.copy(status = DeleteAccountStatus.Error(messageFor(cause))) }
            } catch (_: Throwable) {
                _state.update { it.copy(status = DeleteAccountStatus.Error(FALLBACK_MESSAGE)) }
            }
        }
    }

    private fun messageFor(error: AppError): String = when (error) {
        // DELETE never returns 422, so this is an expired session; the session
        // observer closes the sheet.
        AppError.InvalidCredentials -> "Your session has expired. Sign in again."
        is AppError.Network -> "Network error. Check your connection and try again."
        else -> FALLBACK_MESSAGE
    }

    companion object {
        /**
         * Matched exactly, case-sensitive and untrimmed, as on iOS and the web.
         */
        const val CONFIRMATION_PHRASE: String = "DELETE"

        const val PREFLIGHT_MESSAGE: String = "Type DELETE to confirm."
        private const val FALLBACK_MESSAGE: String = "Couldn't delete your account. Try again."
    }
}

data class DeleteAccountUiState(
    val confirmText: String,
    val status: DeleteAccountStatus,
) {
    val isSubmitting: Boolean
        get() = status is DeleteAccountStatus.Submitting
}

sealed class DeleteAccountStatus {
    data object Idle : DeleteAccountStatus()
    data object Submitting : DeleteAccountStatus()
    data class Error(val message: String) : DeleteAccountStatus()
}
