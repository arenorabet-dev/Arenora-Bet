package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Redeem
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.ArenoraCompliance
import com.example.data.ArenoraFirestoreRepository
import com.example.data.DisposableEmailDomains
import com.example.ui.ArenoraViewModel
import com.example.ui.auth.createAccountWithEmailPassword
import com.example.ui.auth.sendPasswordReset
import com.example.ui.auth.signInWithEmailPassword
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.MandatoryTcGateRow
import com.example.ui.components.ObsidianCard
import com.example.ui.components.PasswordStrengthBar
import com.example.ui.components.TermsAndConditionsSheet
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CrimsonContainer
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

private enum class AuthTab(val label: String) {
    LOGIN("Sign In"),
    SIGNUP("Create Account")
}

private sealed interface RefValidationState {
    data object Idle : RefValidationState
    data object Checking : RefValidationState
    data class Valid(val code: String) : RefValidationState
    data class Invalid(val message: String) : RefValidationState
}

@Composable
private fun proFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = AmberGold,
    unfocusedBorderColor = SlateBorder,
    errorBorderColor = CrimsonAlert,
    focusedLabelColor = GoldHighlight,
    unfocusedLabelColor = TextSecondary,
    focusedLeadingIconColor = GoldHighlight,
    unfocusedLeadingIconColor = TextSecondary,
    focusedContainerColor = ObsidianDeep.copy(alpha = 0.8f),
    unfocusedContainerColor = ObsidianDeep.copy(alpha = 0.55f),
    cursorColor = GoldHighlight
)

@Composable
fun AuthScreen(
    initialReferralCode: String = "",
    onAuthSuccess: (String) -> Unit,
    onAuthError: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current
    val repository = remember(context) { ArenoraFirestoreRepository(context) }

    var activeTab by remember(initialReferralCode) {
        mutableStateOf(if (initialReferralCode.isNotBlank()) AuthTab.SIGNUP else AuthTab.LOGIN)
    }

    // Login state + rate limiting
    var loginEmail by remember { mutableStateOf("") }
    var loginPassword by remember { mutableStateOf("") }
    var loginPasswordVisible by remember { mutableStateOf(false) }
    var failedAttempts by remember { mutableIntStateOf(0) }
    var lockoutRemainingSec by remember { mutableLongStateOf(0L) }
    var showForgotDialog by remember { mutableStateOf(false) }
    var resetEmail by remember { mutableStateOf("") }

    // Signup state
    var fullName by remember { mutableStateOf("") }
    var signupEmail by remember { mutableStateOf("") }
    var signupPassword by remember { mutableStateOf("") }
    var signupPasswordVisible by remember { mutableStateOf(false) }
    var phoneInput by remember { mutableStateOf("") }
    var referralInput by remember(initialReferralCode) {
        mutableStateOf(initialReferralCode.trim().uppercase().take(24))
    }
    var refState by remember { mutableStateOf<RefValidationState>(RefValidationState.Idle) }
    var ageStateConfirmed by remember { mutableStateOf(false) }
    var tcAccepted by remember { mutableStateOf(false) }
    var showTermsSheet by remember { mutableStateOf(false) }
    var isSubmitting by remember { mutableStateOf(false) }

    LaunchedEffect(lockoutRemainingSec) {
        if (lockoutRemainingSec > 0L) {
            delay(1000L)
            lockoutRemainingSec = (lockoutRemainingSec - 1L).coerceAtLeast(0L)
        }
    }

    LaunchedEffect(referralInput) {
        val clean = referralInput.trim().uppercase()
        if (clean.isEmpty()) {
            refState = RefValidationState.Idle
            return@LaunchedEffect
        }
        if (clean.length < 4) {
            refState = RefValidationState.Invalid("Code must be at least 4 characters.")
            return@LaunchedEffect
        }
        refState = RefValidationState.Checking
        delay(350L)
        val res = repository.validateReferralCode(clean)
        refState = res.fold(
            onSuccess = { owner ->
                if (owner != null) RefValidationState.Valid(clean)
                else RefValidationState.Idle
            },
            onFailure = { err ->
                RefValidationState.Invalid(err.localizedMessage ?: "Invalid referral code.")
            }
        )
    }

    if (showTermsSheet) {
        TermsAndConditionsSheet(
            onDismiss = { showTermsSheet = false },
            onAccept = {
                tcAccepted = true
                showTermsSheet = false
            }
        )
    }

    if (showForgotDialog) {
        AlertDialog(
            onDismissRequest = { showForgotDialog = false },
            containerColor = SlateSurface,
            title = { Text("Reset Password", color = GoldHighlight, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "Enter your registered email address to receive a password reset link.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    OutlinedTextField(
                        value = resetEmail,
                        onValueChange = { resetEmail = it.trim().take(120) },
                        label = { Text("Email Address") },
                        singleLine = true,
                        colors = proFieldColors(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        modifier = Modifier.fillMaxWidth().testTag("forgot_email_input")
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val err = DisposableEmailDomains.validateRealEmail(resetEmail)
                        if (err != null) {
                            onAuthError(err)
                            return@Button
                        }
                        scope.launch {
                            val res = sendPasswordReset(resetEmail)
                            res.onSuccess {
                                showForgotDialog = false
                                onAuthSuccess("Password reset email sent to $resetEmail")
                            }.onFailure { ex ->
                                onAuthError(ex.localizedMessage ?: "Could not send reset email.")
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) {
                    Text("Send Link", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showForgotDialog = false }) { Text("Cancel") }
            }
        )
    }

    val emailValidationError = remember(signupEmail) {
        if (signupEmail.isBlank()) null else DisposableEmailDomains.validateRealEmail(signupEmail)
    }
    val phoneValidationError = remember(phoneInput) {
        if (phoneInput.isBlank()) null else DisposableEmailDomains.validateIndianPhone(phoneInput)
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(ObsidianDeep, ObsidianBg, Color(0xFF0C121D))
                )
            ),
        contentAlignment = Alignment.TopCenter
    ) {
        // Precision Tactical HUD Grid (Zero purple)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val step = 48.dp.toPx()
            var x = 0f
            while (x < size.width) {
                drawLine(
                    color = SlateBorder.copy(alpha = 0.14f),
                    start = Offset(x, 0f),
                    end = Offset(x, size.height),
                    strokeWidth = 1f
                )
                x += step
            }
            var y = 0f
            while (y < size.height * 0.45f) {
                drawLine(
                    color = SlateBorder.copy(alpha = 0.14f),
                    start = Offset(0f, y),
                    end = Offset(size.width, y),
                    strokeWidth = 1f
                )
                y += step
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        AmberGold.copy(alpha = 0.14f),
                        Color.Transparent
                    ),
                    center = Offset(size.width * 0.5f, size.height * 0.14f),
                    radius = size.width * 0.65f
                ),
                radius = size.width * 0.65f,
                center = Offset(size.width * 0.5f, size.height * 0.14f)
            )
        }

        Column(
            modifier = Modifier
                .widthIn(max = 540.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Sharp Pro-Developer Arena Hero Header
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = SlateSurface,
                border = BorderStroke(1.dp, SlateBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Image(
                        painter = painterResource(id = R.drawable.img_hero_arena),
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        alpha = 0.16f,
                        modifier = Modifier.matchParentSize()
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .background(
                                Brush.verticalGradient(
                                    colors = listOf(
                                        ObsidianDeep.copy(alpha = 0.72f),
                                        SlateSurface.copy(alpha = 0.94f)
                                    )
                                )
                            )
                    )

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            ArenaModeChip(
                                text = "FREE FIRE",
                                accent = GoldHighlight,
                                bg = AmberContainer.copy(alpha = 0.7f)
                            )
                            ArenaModeChip(
                                text = "BIG / SMALL",
                                accent = SkyInfo,
                                bg = SkyContainer.copy(alpha = 0.7f)
                            )
                            ArenaModeChip(
                                text = "COLOR WIN",
                                accent = EmeraldHighlight,
                                bg = EmeraldContainer.copy(alpha = 0.7f)
                            )
                        }

                        Spacer(Modifier.height(14.dp))

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = ObsidianDeep,
                                border = BorderStroke(1.5.dp, AmberGold.copy(alpha = 0.75f)),
                                modifier = Modifier.size(84.dp)
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.arenora_icon),
                                    contentDescription = "Arenora Bet Logo",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .clip(CircleShape)
                                )
                            }
                            Spacer(Modifier.width(14.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "ARENORA BET",
                                    style = MaterialTheme.typography.headlineMedium.copy(
                                        fontWeight = FontWeight.Black,
                                        letterSpacing = 1.4.sp
                                    ),
                                    color = GoldHighlight
                                )
                                Text(
                                    text = "Free Fire Custom Rooms • Real INR Rewards",
                                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                    color = TextPrimary
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = "UPI / Crypto Deposits • Direct Bank & UPI Withdrawals",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextSecondary
                                )
                            }
                        }
                    }
                }
            }

            // Sharp Segmented Auth Switcher
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = SlateSurface,
                border = BorderStroke(1.dp, SlateBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(5.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    AuthTab.entries.forEach { tab ->
                        val selected = activeTab == tab
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (selected) AmberGold else Color.Transparent,
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable {
                                    textToolbar.hide()
                                    focusManager.clearFocus(force = true)
                                    activeTab = tab
                                }
                                .testTag("auth_tab_${tab.name.lowercase()}")
                        ) {
                            Row(
                                modifier = Modifier.fillMaxSize(),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = if (tab == AuthTab.LOGIN) Icons.AutoMirrored.Filled.Login else Icons.Default.PersonAdd,
                                    contentDescription = null,
                                    tint = if (selected) ObsidianDeep else TextSecondary,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(7.dp))
                                Text(
                                    text = tab.label.uppercase(),
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 0.7.sp
                                    ),
                                    color = if (selected) ObsidianDeep else TextSecondary
                                )
                            }
                        }
                    }
                }
            }

            if (activeTab == AuthTab.LOGIN) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SlateCard,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(3.dp)
                                .background(
                                    Brush.horizontalGradient(
                                        listOf(AmberGold, GoldHighlight, EmeraldWin)
                                    )
                                )
                        )
                        Column(modifier = Modifier.padding(18.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "PLAYER SIGN IN",
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            letterSpacing = 0.6.sp
                                        ),
                                        color = TextPrimary
                                    )
                                    Text(
                                        text = "Instant access to tournaments, games & INR wallet",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = EmeraldContainer.copy(alpha = 0.65f),
                                    border = BorderStroke(1.dp, EmeraldWin.copy(alpha = 0.5f))
                                ) {
                                    Text(
                                        text = "LIVE INR",
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = EmeraldHighlight,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            }

                            Spacer(Modifier.height(16.dp))

                            OutlinedTextField(
                                value = loginEmail,
                                onValueChange = { loginEmail = it.take(120) },
                                label = { Text("Email Address") },
                                leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("login_email_input")
                            )
                            Spacer(Modifier.height(12.dp))

                            OutlinedTextField(
                                value = loginPassword,
                                onValueChange = { loginPassword = it.take(72) },
                                label = { Text("Password") },
                                leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                                trailingIcon = {
                                    IconButton(onClick = { loginPasswordVisible = !loginPasswordVisible }) {
                                        Icon(
                                            imageVector = if (loginPasswordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                            contentDescription = if (loginPasswordVisible) "Hide password" else "Show password"
                                        )
                                    }
                                },
                                visualTransformation = if (loginPasswordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("login_password_input")
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TextButton(
                                    onClick = {
                                        textToolbar.hide()
                                        focusManager.clearFocus(force = true)
                                        activeTab = AuthTab.SIGNUP
                                    }
                                ) {
                                    Text("New Player? Join Now", color = SkyInfo, style = MaterialTheme.typography.labelMedium)
                                }
                                TextButton(
                                    onClick = {
                                        textToolbar.hide()
                                        focusManager.clearFocus(force = true)
                                        resetEmail = loginEmail.trim()
                                        showForgotDialog = true
                                    },
                                    modifier = Modifier.testTag("forgot_password_btn")
                                ) {
                                    Text("Forgot Password?", color = GoldHighlight)
                                }
                            }

                            if (lockoutRemainingSec > 0L) {
                                InfoNoticeBanner("Too many failed login attempts. Try again in ${lockoutRemainingSec}s.")
                                Spacer(Modifier.height(10.dp))
                            }

                            Spacer(Modifier.height(4.dp))
                            Button(
                                onClick = {
                                    textToolbar.hide()
                                    focusManager.clearFocus(force = true)
                                    val cleanEmail = loginEmail.trim()
                                    val emailErr = DisposableEmailDomains.validateRealEmail(cleanEmail)
                                    if (emailErr != null) {
                                        onAuthError(emailErr)
                                        return@Button
                                    }
                                    if (loginPassword.isEmpty()) {
                                        onAuthError("Enter your password.")
                                        return@Button
                                    }
                                    isSubmitting = true
                                    scope.launch {
                                        val res = signInWithEmailPassword(cleanEmail, loginPassword)
                                        isSubmitting = false
                                        res.onSuccess {
                                            failedAttempts = 0
                                            onAuthSuccess("Welcome back to Arenora Bet!")
                                        }.onFailure { err ->
                                            failedAttempts += 1
                                            if (failedAttempts >= 5) {
                                                failedAttempts = 0
                                                lockoutRemainingSec = 60L
                                            }
                                            onAuthError(err.localizedMessage ?: "Login failed.")
                                        }
                                    }
                                },
                                enabled = !isSubmitting && lockoutRemainingSec == 0L,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(54.dp)
                                    .testTag("login_submit_button"),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = AmberGold,
                                    contentColor = ObsidianDeep
                                )
                            ) {
                                if (isSubmitting) {
                                    CircularProgressIndicator(Modifier.size(20.dp), color = ObsidianDeep, strokeWidth = 2.dp)
                                    Spacer(Modifier.width(8.dp))
                                    Text("SIGNING IN...", fontWeight = FontWeight.ExtraBold)
                                } else {
                                    Icon(Icons.Default.Bolt, contentDescription = null)
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = "ENTER ARENA LOBBY",
                                        style = MaterialTheme.typography.titleSmall.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            letterSpacing = 0.8.sp
                                        )
                                    )
                                }
                            }
                        }
                    }
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SlateCard,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(3.dp)
                                .background(
                                    Brush.horizontalGradient(
                                        listOf(EmeraldWin, SkyInfo, GoldHighlight)
                                    )
                                )
                        )
                        Column(modifier = Modifier.padding(18.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "CREATE PLAYER PASS",
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            letterSpacing = 0.6.sp
                                        ),
                                        color = TextPrimary
                                    )
                                    Text(
                                        text = "No email confirmation delay — start playing immediately",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = SkyContainer.copy(alpha = 0.65f),
                                    border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.5f))
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            Icons.Default.SportsEsports,
                                            contentDescription = null,
                                            tint = SkyInfo,
                                            modifier = Modifier.size(13.dp)
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text(
                                            text = "INR WALLET",
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                            color = SkyInfo
                                        )
                                    }
                                }
                            }

                            Spacer(Modifier.height(14.dp))
                            SectionStepLabel("01 • PLAYER IDENTITY")
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = fullName,
                                onValueChange = { fullName = it.take(50) },
                                label = { Text("Full Name (2-50 chars)") },
                                leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("signup_name_input")
                            )
                            Spacer(Modifier.height(10.dp))

                            OutlinedTextField(
                                value = signupEmail,
                                onValueChange = { signupEmail = it.trim().take(120) },
                                label = { Text("Email Address") },
                                leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                                isError = emailValidationError != null,
                                supportingText = emailValidationError?.let { msg ->
                                    { Text(msg, color = CrimsonAlert) }
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("signup_email_input")
                            )

                            Spacer(Modifier.height(10.dp))
                            SectionStepLabel("02 • ACCOUNT SECURITY")
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = signupPassword,
                                onValueChange = { signupPassword = it.take(72) },
                                label = { Text("Password (min 8 chars)") },
                                leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                                trailingIcon = {
                                    IconButton(onClick = { signupPasswordVisible = !signupPasswordVisible }) {
                                        Icon(
                                            imageVector = if (signupPasswordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                            contentDescription = if (signupPasswordVisible) "Hide password" else "Show password"
                                        )
                                    }
                                },
                                visualTransformation = if (signupPasswordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("signup_password_input")
                            )
                            Spacer(Modifier.height(6.dp))
                            PasswordStrengthBar(password = signupPassword)

                            Spacer(Modifier.height(12.dp))
                            SectionStepLabel("03 • MOBILE & INVITE CODE")
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = phoneInput,
                                onValueChange = { raw ->
                                    phoneInput = raw.filter { ch -> ch.isDigit() || ch == '+' }.take(13)
                                },
                                label = { Text("10-Digit Indian Mobile (+91)") },
                                prefix = { Text("+91 ", color = AmberGold, fontWeight = FontWeight.Bold) },
                                leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                                isError = phoneValidationError != null,
                                supportingText = phoneValidationError?.let { msg ->
                                    { Text(msg, color = CrimsonAlert) }
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("signup_phone_input")
                            )
                            Spacer(Modifier.height(8.dp))

                            OutlinedTextField(
                                value = referralInput,
                                onValueChange = {
                                    referralInput = it.uppercase().filter { ch -> ch.isLetterOrDigit() || ch == '-' || ch == '_' }.take(24)
                                },
                                label = { Text("Referral Code (Optional)") },
                                leadingIcon = { Icon(Icons.Default.Redeem, contentDescription = null) },
                                trailingIcon = {
                                    when (refState) {
                                        RefValidationState.Checking -> CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = AmberGold)
                                        is RefValidationState.Valid -> Icon(Icons.Default.CheckCircle, contentDescription = "Valid referral code", tint = EmeraldWin)
                                        is RefValidationState.Invalid -> Icon(Icons.Default.Error, contentDescription = "Invalid referral code", tint = CrimsonAlert)
                                        RefValidationState.Idle -> Unit
                                    }
                                },
                                supportingText = {
                                    when (val st = refState) {
                                        is RefValidationState.Valid -> Text("Valid invite code! Reward unlocks after qualifying action.", color = EmeraldHighlight)
                                        is RefValidationState.Invalid -> Text(st.message, color = CrimsonAlert)
                                        RefValidationState.Checking -> Text("Checking referral code...", color = TextSecondary)
                                        RefValidationState.Idle -> Text("Cannot be added or changed after signup.", color = TextSecondary)
                                    }
                                },
                                isError = refState is RefValidationState.Invalid,
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = proFieldColors(),
                                modifier = Modifier.fillMaxWidth().testTag("signup_referral_input")
                            )

                            Spacer(Modifier.height(12.dp))
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = if (ageStateConfirmed) EmeraldContainer.copy(alpha = 0.28f) else ObsidianDeep.copy(alpha = 0.55f),
                                border = BorderStroke(1.dp, if (ageStateConfirmed) EmeraldWin.copy(alpha = 0.65f) else SlateBorder)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Checkbox(
                                        checked = ageStateConfirmed,
                                        onCheckedChange = { ageStateConfirmed = it },
                                        modifier = Modifier.testTag("signup_age_state_checkbox"),
                                        colors = CheckboxDefaults.colors(
                                            checkedColor = EmeraldWin,
                                            uncheckedColor = AmberGold,
                                            checkmarkColor = ObsidianDeep
                                        )
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "I am 18+ & not in a restricted state",
                                            style = MaterialTheme.typography.titleSmall,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = "Excludes ${ArenoraCompliance.RESTRICTED_STATES.joinToString(", ")}.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TextSecondary
                                        )
                                    }
                                }
                            }

                            Spacer(Modifier.height(10.dp))
                            MandatoryTcGateRow(
                                checked = tcAccepted,
                                onCheckedChange = { tcAccepted = it },
                                onOpenTermsModal = { showTermsSheet = true },
                                label = "I agree to Terms & Privacy (18+ & 30% TDS u/s 194BA)",
                                testTag = "signup_tc_checkbox"
                            )

                            Spacer(Modifier.height(16.dp))
                            Button(
                                onClick = {
                                    textToolbar.hide()
                                    focusManager.clearFocus(force = true)
                                    val cleanName = fullName.trim()
                                    val cleanEmail = signupEmail.trim()
                                    if (cleanName.length !in 2..50) {
                                        onAuthError("Full Name must be 2-50 characters.")
                                        return@Button
                                    }
                                    DisposableEmailDomains.validateRealEmail(cleanEmail)?.let {
                                        onAuthError(it)
                                        return@Button
                                    }
                                    if (signupPassword.length < 8) {
                                        onAuthError("Password must be at least 8 characters.")
                                        return@Button
                                    }
                                    DisposableEmailDomains.validateIndianPhone(phoneInput)?.let {
                                        onAuthError(it)
                                        return@Button
                                    }
                                    if (referralInput.isNotBlank() && refState is RefValidationState.Invalid) {
                                        onAuthError((refState as RefValidationState.Invalid).message)
                                        return@Button
                                    }
                                    if (!ageStateConfirmed || !tcAccepted) {
                                        onAuthError("Confirm both age/state declaration and Terms & Privacy.")
                                        return@Button
                                    }

                                    isSubmitting = true
                                    scope.launch {
                                        val authRes = createAccountWithEmailPassword(cleanName, cleanEmail, signupPassword)
                                        authRes.onFailure { err ->
                                            isSubmitting = false
                                            onAuthError(err.localizedMessage ?: "Account creation failed.")
                                        }.onSuccess { createdUser ->
                                            val profileRes = repository.createUserProfile(
                                                name = cleanName,
                                                phone = phoneInput,
                                                referredBy = referralInput,
                                                ageAndStateDeclared = ageStateConfirmed,
                                                tcAccepted = tcAccepted
                                            )
                                            profileRes.onSuccess {
                                                isSubmitting = false
                                                onAuthSuccess("Player account ready! Welcome to Arenora Bet.")
                                            }.onFailure { err ->
                                                runCatching { createdUser.delete().await() }
                                                Firebase.auth.signOut()
                                                isSubmitting = false
                                                onAuthError(err.localizedMessage ?: "Could not finalize signup.")
                                            }
                                        }
                                    }
                                },
                                enabled = !isSubmitting,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(54.dp)
                                    .testTag("signup_submit_button"),
                                colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                            ) {
                                if (isSubmitting) {
                                    CircularProgressIndicator(Modifier.size(20.dp), color = ObsidianDeep, strokeWidth = 2.dp)
                                    Spacer(Modifier.width(8.dp))
                                    Text("CREATING PLAYER ACCOUNT...", fontWeight = FontWeight.ExtraBold)
                                } else {
                                    Icon(Icons.Default.PersonAdd, contentDescription = null)
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = "CREATE PLAYER ACCOUNT",
                                        style = MaterialTheme.typography.titleSmall.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            letterSpacing = 0.6.sp
                                        )
                                    )
                                }
                            }
                        }
                    }
                }
            }

            InfoNoticeBanner(
                text = "18+ Only • Not available in restricted Indian states (${ArenoraCompliance.RESTRICTED_STATES.joinToString()}). 30% TDS applies on net winnings u/s 194BA."
            )
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun ArenaModeChip(
    text: String,
    accent: Color,
    bg: Color
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = bg,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.45f))
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.6.sp
            ),
            color = accent,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
        )
    }
}

@Composable
private fun SectionStepLabel(title: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(width = 3.dp, height = 14.dp)
                .background(AmberGold, RoundedCornerShape(2.dp))
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.9.sp
            ),
            color = SkyInfo
        )
    }
}

@Composable
fun OnboardingGateScreen(
    email: String,
    defaultName: String,
    initialReferralCode: String = "",
    viewModel: ArenoraViewModel,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    var name by remember(defaultName) { mutableStateOf(defaultName) }
    var phone by remember { mutableStateOf("") }
    var referralCode by remember(initialReferralCode) {
        mutableStateOf(initialReferralCode.trim().uppercase().take(24))
    }
    var ageStateConfirmed by remember { mutableStateOf(false) }
    var tcAccepted by remember { mutableStateOf(false) }
    var showTermsSheet by remember { mutableStateOf(false) }

    if (showTermsSheet) {
        TermsAndConditionsSheet(
            onDismiss = { showTermsSheet = false },
            onAccept = {
                tcAccepted = true
                showTermsSheet = false
            }
        )
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 560.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            ObsidianCard(borderColor = AmberGold.copy(alpha = 0.55f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.VerifiedUser, contentDescription = null, tint = AmberGold)
                    Spacer(Modifier.width(8.dp))
                    Text("Complete Player Profile", style = MaterialTheme.typography.titleLarge)
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Signed in as $email. Complete your profile and jurisdiction declaration to activate your INR wallet.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextSecondary
                )
                Spacer(Modifier.height(14.dp))

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it.take(50) },
                    label = { Text("Full Name") },
                    leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("onboard_name_input")
                )
                Spacer(Modifier.height(10.dp))

                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it.filter { ch -> ch.isDigit() || ch == '+' }.take(13) },
                    label = { Text("10-Digit Indian Mobile (+91)") },
                    leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("onboard_phone_input")
                )
                Spacer(Modifier.height(10.dp))

                OutlinedTextField(
                    value = referralCode,
                    onValueChange = { referralCode = it.uppercase().take(24) },
                    label = { Text("Referral Code (Optional)") },
                    leadingIcon = { Icon(Icons.Default.Redeem, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("onboard_ref_input")
                )
                Spacer(Modifier.height(14.dp))

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = if (ageStateConfirmed) EmeraldContainer.copy(alpha = 0.25f) else SlateElevated,
                    border = BorderStroke(1.dp, if (ageStateConfirmed) EmeraldWin.copy(alpha = 0.6f) else SlateBorder)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = ageStateConfirmed,
                            onCheckedChange = { ageStateConfirmed = it },
                            modifier = Modifier.testTag("age_state_checkbox"),
                            colors = CheckboxDefaults.colors(
                                checkedColor = EmeraldWin,
                                uncheckedColor = AmberGold,
                                checkmarkColor = ObsidianDeep
                            )
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "18+ Age & Restricted State Declaration",
                                style = MaterialTheme.typography.titleSmall,
                                color = TextPrimary
                            )
                            Text(
                                text = "I confirm I am 18+ years old and NOT a resident of ${ArenoraCompliance.RESTRICTED_STATES.joinToString(", ")}.",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))
                MandatoryTcGateRow(
                    checked = tcAccepted,
                    onCheckedChange = { tcAccepted = it },
                    onOpenTermsModal = { showTermsSheet = true },
                    testTag = "onboard_tc_checkbox"
                )

                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = {
                        viewModel.completeOnboarding(
                            name = name,
                            phone = phone,
                            referredBy = referralCode,
                            ageAndStateDeclared = ageStateConfirmed,
                            tcAccepted = tcAccepted
                        )
                    },
                    enabled = !isBusy && ageStateConfirmed && tcAccepted,
                    modifier = Modifier.fillMaxWidth().height(52.dp).testTag("onboard_submit_button"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) {
                    if (isBusy) {
                        CircularProgressIndicator(Modifier.size(20.dp), color = ObsidianDeep, strokeWidth = 2.dp)
                    } else {
                        Icon(Icons.Default.Shield, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Activate Arenora Wallet", fontWeight = FontWeight.Bold)
                    }
                }

                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = onSignOut,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("onboard_sign_out_btn")
                ) {
                    Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Sign Out")
                }
            }
        }
    }
}

@Composable
fun BannedAccountScreen(
    email: String,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        ObsidianCard(
            containerColor = CrimsonContainer.copy(alpha = 0.28f),
            borderColor = CrimsonAlert.copy(alpha = 0.6f),
            modifier = Modifier.widthIn(max = 480.dp)
        ) {
            Icon(Icons.Default.Block, contentDescription = "Account suspended", tint = CrimsonAlert, modifier = Modifier.size(40.dp))
            Spacer(Modifier.height(12.dp))
            Text("Account Suspended", style = MaterialTheme.typography.headlineSmall, color = CrimsonAlert)
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Your Arenora account ($email) has been restricted due to a Fair-Play, UTR, or compliance violation.",
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary
            )
            Spacer(Modifier.height(16.dp))
            Button(
                onClick = onSignOut,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                colors = ButtonDefaults.buttonColors(containerColor = AmberContainer, contentColor = GoldHighlight)
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Sign Out")
            }
        }
    }
}
