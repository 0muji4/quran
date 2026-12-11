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

class ChangeEmailViewModel(
    private val currentEmail: String,
    private val profileService: ProfileService,
    private val authSession: AuthSession,
) : ViewModel() {

    private val _state = MutableStateFlow(
        ChangeEmailUiState(
            currentPassword = "",
            newEmail = "",
            status = ChangeEmailStatus.Idle,
        ),
    )
    val state: StateFlow<ChangeEmailUiState> = _state.asStateFlow()

    fun setCurrentPassword(value: String) {
        _state.update { current ->
            current.copy(
                currentPassword = value,
                status = if (current.status is ChangeEmailStatus.Error) ChangeEmailStatus.Idle else current.status,
            )
        }
    }

    fun setNewEmail(value: String) {
        _state.update { current ->
            current.copy(
                newEmail = value,
                status = if (current.status is ChangeEmailStatus.Error) ChangeEmailStatus.Idle else current.status,
            )
        }
    }

    fun clearError() {
        _state.update { current ->
            if (current.status is ChangeEmailStatus.Error) current.copy(status = ChangeEmailStatus.Idle)
            else current
        }
    }

    /** Catches typos before a round trip; the BFF validates for real. */
    fun preflightError(): String? {
        val snapshot = _state.value
        if (snapshot.currentPassword.isEmpty()) return "Enter your current password."
        val trimmed = snapshot.newEmail.trim()
        if (trimmed.isEmpty()) return "Enter a new email address."
        if (!isPlausibleEmail(trimmed)) return "Enter a valid email address."
        if (trimmed.equals(currentEmail, ignoreCase = true)) {
            return "New email must be different from your current one."
        }
        return null
    }

    fun canSubmit(): Boolean = !_state.value.isSubmitting && preflightError() == null

    fun submit(onSuccess: () -> Unit) {
        val validation = preflightError()
        if (validation != null) {
            _state.update { it.copy(status = ChangeEmailStatus.Error(validation)) }
            return
        }
        val snapshot = _state.value
        if (snapshot.isSubmitting) return

        _state.update { it.copy(status = ChangeEmailStatus.Submitting) }
        viewModelScope.launch {
            try {
                val refreshed = profileService.updateEmail(
                    currentPassword = snapshot.currentPassword,
                    newEmail = snapshot.newEmail.trim(),
                )
                authSession.updateUser(refreshed)
                _state.update { it.copy(status = ChangeEmailStatus.Idle) }
                onSuccess()
            } catch (cause: AppError) {
                _state.update { it.copy(status = ChangeEmailStatus.Error(messageFor(cause))) }
            } catch (_: Throwable) {
                _state.update { it.copy(status = ChangeEmailStatus.Error(FALLBACK_MESSAGE)) }
            }
        }
    }

    private fun messageFor(error: AppError): String = when (error) {
        // ProfileService maps the BFF's 422 to InvalidCredentials, so this is a
        // wrong current password, not an expired session.
        AppError.InvalidCredentials -> "Current password is incorrect."
        AppError.EmailInUse -> "An account with this email already exists."
        is AppError.ValidationFailed -> "Please check the form and try again."
        AppError.TooManyRequests -> "Too many attempts. Wait a while and try again."
        is AppError.Network -> "Network error. Check your connection and try again."
        else -> FALLBACK_MESSAGE
    }

    private companion object {
        const val FALLBACK_MESSAGE = "Couldn't update email. Try again."

        private val emailRegex = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

        fun isPlausibleEmail(value: String): Boolean = emailRegex.matches(value)
    }
}

data class ChangeEmailUiState(
    val currentPassword: String,
    val newEmail: String,
    val status: ChangeEmailStatus,
) {
    val isSubmitting: Boolean
        get() = status is ChangeEmailStatus.Submitting
}

sealed class ChangeEmailStatus {
    data object Idle : ChangeEmailStatus()
    data object Submitting : ChangeEmailStatus()
    data class Error(val message: String) : ChangeEmailStatus()
}
