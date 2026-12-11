package com.tilawah.android.features.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.tilawah.android.app.AppError
import com.tilawah.android.backend.AuthApi
import com.tilawah.android.storage.AuthSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class AuthViewModel(
    private val authApi: AuthApi,
    private val authSession: AuthSession,
) : ViewModel() {

    private val _state = MutableStateFlow(AuthUiState())
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    fun setEmail(value: String) {
        _state.update { it.copy(email = value, error = null) }
    }

    fun setPassword(value: String) {
        _state.update { it.copy(password = value, error = null) }
    }

    fun setDisplayName(value: String) {
        _state.update { it.copy(displayName = value, error = null) }
    }

    fun setLevel(value: Level) {
        _state.update { it.copy(level = value) }
    }

    fun setAgreedToTerms(value: Boolean) {
        _state.update { it.copy(agreedToTerms = value, termsError = if (value) false else it.termsError) }
    }

    fun signIn(onSuccess: () -> Unit) {
        viewModelScope.launch { signInInternal(onSuccess) }
    }

    fun signUp(onSuccess: () -> Unit) {
        viewModelScope.launch { signUpInternal(onSuccess) }
    }

    /** [getIdToken] returns null when the user cancels. */
    fun signInWithGoogle(getIdToken: suspend (nonce: String) -> String?, onSuccess: () -> Unit) {
        viewModelScope.launch { signInWithGoogleInternal(getIdToken, onSuccess) }
    }

    suspend fun signInWithGoogleInternal(
        getIdToken: suspend (nonce: String) -> String?,
        onSuccess: () -> Unit,
    ) {
        if (_state.value.pending) return
        _state.update { it.copy(pending = true, error = null) }
        try {
            val nonce = authApi.requestGoogleNonce()
            val idToken = getIdToken(nonce)
            if (idToken == null) {
                // User dismissed the Google sheet — not an error.
                _state.update { it.copy(pending = false) }
                return
            }
            val payload = authApi.signInWithGoogle(idToken)
            authSession.save(payload)
            resetForm()
            onSuccess()
        } catch (cause: AppError) {
            _state.update { it.copy(pending = false, error = cause) }
        }
    }

    suspend fun signInInternal(onSuccess: () -> Unit) {
        val current = _state.value
        if (current.pending) return
        _state.update { it.copy(pending = true, error = null) }
        try {
            val payload = authApi.signIn(
                email = current.email.trim(),
                password = current.password,
            )
            authSession.save(payload)
            resetForm()
            onSuccess()
        } catch (cause: AppError) {
            _state.update { it.copy(pending = false, error = cause) }
        }
    }

    suspend fun signUpInternal(onSuccess: () -> Unit) {
        val current = _state.value
        if (current.pending) return
        if (!current.agreedToTerms) {
            _state.update { it.copy(termsError = true) }
            return
        }
        _state.update { it.copy(pending = true, error = null, termsError = false) }
        try {
            val payload = authApi.signUp(
                email = current.email.trim(),
                password = current.password,
                displayName = current.displayName.trim().takeIf { it.isNotEmpty() },
                level = current.level.wireValue,
            )
            authSession.save(payload)
            resetForm()
            onSuccess()
        } catch (cause: AppError) {
            _state.update { it.copy(pending = false, error = cause) }
        }
    }

    /**
     * This ViewModel outlives the sign-in, so the form is cleared once the
     * session is saved: the next person must not inherit the password. A failed
     * attempt keeps the input for a retry.
     */
    private fun resetForm() {
        _state.value = AuthUiState()
    }
}
