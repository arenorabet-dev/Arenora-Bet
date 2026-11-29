package com.example.ui.auth

import com.google.firebase.Firebase
import com.google.firebase.FirebaseException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.auth.auth
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

fun FirebaseAuth.authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
    val listener = FirebaseAuth.AuthStateListener { auth ->
        trySend(auth.currentUser)
    }
    addAuthStateListener(listener)
    awaitClose { removeAuthStateListener(listener) }
}

suspend fun signInWithEmailPassword(
    email: String,
    password: String
): Result<FirebaseUser> {
    return try {
        val result = Firebase.auth.signInWithEmailAndPassword(email.trim(), password).await()
        val user = result.user ?: return Result.failure(IllegalStateException("Authentication returned no user."))
        runCatching {
            user.reload().await()
            user.getIdToken(true).await()
        }
        Result.success(user)
    } catch (e: Exception) {
        Result.failure(IllegalStateException(mapAuthExceptionMessage(e)))
    }
}

suspend fun createAccountWithEmailPassword(
    fullName: String,
    email: String,
    password: String
): Result<FirebaseUser> {
    return try {
        val result = Firebase.auth.createUserWithEmailAndPassword(email.trim(), password).await()
        val user = result.user ?: return Result.failure(IllegalStateException("Account creation failed."))
        runCatching {
            val profileUpdates = UserProfileChangeRequest.Builder()
                .setDisplayName(fullName.trim())
                .build()
            user.updateProfile(profileUpdates).await()
        }
        runCatching {
            user.sendEmailVerification().await()
        }
        Result.success(user)
    } catch (e: Exception) {
        Result.failure(IllegalStateException(mapAuthExceptionMessage(e)))
    }
}

suspend fun sendPasswordReset(email: String): Result<Unit> {
    return try {
        Firebase.auth.sendPasswordResetEmail(email.trim()).await()
        Result.success(Unit)
    } catch (e: Exception) {
        Result.failure(IllegalStateException(mapAuthExceptionMessage(e)))
    }
}

suspend fun resendVerificationEmail(): Result<Unit> {
    return try {
        val user = Firebase.auth.currentUser
            ?: return Result.failure(IllegalStateException("No active signed-in session."))
        user.sendEmailVerification().await()
        Result.success(Unit)
    } catch (e: Exception) {
        Result.failure(IllegalStateException(mapAuthExceptionMessage(e)))
    }
}

suspend fun reloadAndRefreshToken(): Result<Boolean> {
    return try {
        val user = Firebase.auth.currentUser
            ?: return Result.failure(IllegalStateException("Session expired. Please log in again."))
        user.reload().await()
        user.getIdToken(true).await()
        Result.success(user.isEmailVerified)
    } catch (e: Exception) {
        Result.failure(IllegalStateException(mapAuthExceptionMessage(e)))
    }
}

fun signOutEmailAuth() {
    Firebase.auth.signOut()
}

private fun mapAuthExceptionMessage(error: Exception): String {
    val authCode = (error as? FirebaseAuthException)?.errorCode
    return when (authCode) {
        "ERROR_OPERATION_NOT_ALLOWED" ->
            "Email/Password authentication is not yet enabled in Firebase Console -> Authentication -> Sign-in method."
        "ERROR_EMAIL_ALREADY_IN_USE" ->
            "An account with this email already exists. Please log in instead."
        "ERROR_INVALID_EMAIL" ->
            "Please enter a valid email address."
        "ERROR_WEAK_PASSWORD" ->
            "Password must be at least 8 characters with mixed letters and numbers."
        "ERROR_WRONG_PASSWORD", "ERROR_INVALID_CREDENTIAL" ->
            "Incorrect email or password."
        "ERROR_USER_NOT_FOUND" ->
            "No Arenora account found for this email."
        "ERROR_USER_DISABLED" ->
            "This account has been disabled by Admin."
        "ERROR_TOO_MANY_REQUESTS" ->
            "Too many attempts. Please wait a minute before trying again."
        else -> {
            val msg = (error as? FirebaseException)?.localizedMessage ?: error.localizedMessage
            msg ?: "Authentication failed. Please try again."
        }
    }
}
