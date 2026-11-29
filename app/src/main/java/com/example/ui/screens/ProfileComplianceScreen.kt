package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Redeem
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.ArenoraCompliance
import com.example.data.ReferralSettings
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.auth.signOutEmailAuth
import com.example.ui.components.CopyableChip
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.TermsAndConditionsSheet
import com.example.ui.components.decodeBase64ToImageBitmap
import com.example.ui.components.encodeUriToBase64
import com.example.ui.components.formatFirestoreTimestamp
import com.example.ui.components.formatInr
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CrimsonContainer
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextSecondary

private enum class ProfileSubTab(val label: String) {
    PROFILE_KYC("Profile & KYC"),
    REFERRALS("Referrals")
}

@Composable
fun ProfileComplianceScreen(
    user: UserProfile,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
    val referralSettingsState by viewModel.referralSettings.collectAsStateWithLifecycle()
    val userReferrals by viewModel.userReferrals.collectAsStateWithLifecycle()
    val userReferralRewards by viewModel.userReferralRewards.collectAsStateWithLifecycle()

    val settings = referralSettingsState ?: ReferralSettings()

    var selectedSubTab by remember { mutableStateOf(ProfileSubTab.PROFILE_KYC) }
    var nameInput by remember(user.name) { mutableStateOf(user.name) }
    var phoneInput by remember(user.phone) { mutableStateOf(user.phone) }
    var upiInput by remember(user.savedUpiId) { mutableStateOf(user.savedUpiId) }
    var bankAccInput by remember(user.savedBankAccount) { mutableStateOf(user.savedBankAccount) }
    var bankIfscInput by remember(user.savedBankIfsc) { mutableStateOf(user.savedBankIfsc) }

    var panInput by remember(user.kycPanNumber) { mutableStateOf(user.kycPanNumber) }
    var govIdInput by remember(user.kycGovIdNumber) { mutableStateOf(user.kycGovIdNumber) }
    var kycImageBase64 by remember(user.kycImageBase64) { mutableStateOf(user.kycImageBase64) }
    var showTerms by remember { mutableStateOf(false) }

    val kycPhotoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val encoded = encodeUriToBase64(context, uri)
            if (encoded != null) {
                kycImageBase64 = encoded
                viewModel.showToast("KYC ID photo attached.")
            } else {
                viewModel.showToast("Image too large. Choose a clearer smaller photo.", isError = true)
            }
        }
    }

    if (showTerms) {
        TermsAndConditionsSheet(
            onDismiss = { showTerms = false },
            onAccept = { showTerms = false }
        )
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Player Identity Header + Sub-Tab Switcher
        item {
            ObsidianCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Person, contentDescription = null, tint = AmberGold, modifier = Modifier.size(32.dp))
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text(user.name, style = MaterialTheme.typography.titleLarge)
                            Text(user.email, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                    }
                    StatusPill(
                        text = if (isAdmin) "ADMIN" else "PLAYER",
                        color = GoldHighlight,
                        containerColor = AmberContainer
                    )
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ProfileSubTab.entries.forEach { tab ->
                        FilterChip(
                            selected = selectedSubTab == tab,
                            onClick = { selectedSubTab = tab },
                            label = { Text(tab.label, fontWeight = FontWeight.SemiBold) },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("profile_tab_${tab.name.lowercase()}"),
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AmberGold,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateCard,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
            }
        }

        if (selectedSubTab == ProfileSubTab.REFERRALS) {
            val totalInvited = userReferrals.size
            val verifiedSignups = userReferrals.count { it.status in listOf("VERIFIED", "QUALIFIED", "REWARDED") }
            val pendingCount = userReferrals.count { it.status in listOf("PENDING", "VERIFIED", "QUALIFIED") }
            val creditedRewards = userReferralRewards.filter { it.status == "CREDITED" }
            val totalEarnedInr = creditedRewards.sumOf { it.amountInr }
            val rewardedCount = creditedRewards.size

            val (currentTierLabel, currentTierReward) = settings.rewardForCount(rewardedCount)
            val nextMilestone = when {
                rewardedCount < settings.tier1Max -> settings.tier1Max.toInt()
                rewardedCount < settings.tier2Max -> settings.tier2Max.toInt()
                else -> settings.maxRewardsPerUser.toInt().coerceAtLeast(rewardedCount + 1)
            }
            val tierProgress = (rewardedCount.toFloat() / nextMilestone.toFloat().coerceAtLeast(1f)).coerceIn(0f, 1f)
            val inviteLink = "arenora://invite?ref=${user.referralCode}"

            item {
                ObsidianCard(borderColor = AmberGold.copy(alpha = 0.55f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Redeem, contentDescription = null, tint = AmberGold)
                        Spacer(Modifier.width(8.dp))
                        Text("Invite Friends & Earn Real INR (₹)", style = MaterialTheme.typography.titleMedium)
                    }
                    Spacer(Modifier.height(6.dp))
                    val triggerDesc = if (settings.qualifyingAction == "FIRST_PAID_TOURNAMENT") {
                        "first paid Free Fire tournament (min ${formatInr(settings.minQualifyingAmount)})"
                    } else {
                        "first approved UPI deposit (min ${formatInr(settings.minQualifyingAmount)})"
                    }
                    val bucketDesc = if (settings.rewardWalletBucket == "WINNING") "Winning Balance" else "Bonus Balance"
                    Text(
                        text = if (settings.enabled) {
                            "Earn ${formatInr(currentTierReward)} in $bucketDesc when your verified friend completes their $triggerDesc."
                        } else {
                            "Referral reward payouts are currently paused by Admin."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Spacer(Modifier.height(10.dp))
                    CopyableChip(
                        label = "Your Referral Code",
                        value = user.referralCode,
                        onCopied = { viewModel.showToast(it) },
                        testTag = "profile_copy_ref_btn"
                    )
                    Spacer(Modifier.height(8.dp))
                    CopyableChip(
                        label = "Invite Link",
                        value = inviteLink,
                        onCopied = { viewModel.showToast(it) },
                        testTag = "profile_copy_link_btn"
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = {
                            val shareText = "Join me on Arenora (Free Fire Custom Rooms • Real INR Rewards)! Use my code ${user.referralCode} or tap: $inviteLink"
                            val intent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_SUBJECT, "Join Arenora Esports")
                                putExtra(Intent.EXTRA_TEXT, shareText)
                            }
                            context.startActivity(Intent.createChooser(intent, "Share Arenora Invite"))
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("profile_share_ref_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) {
                        Icon(Icons.Default.Share, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Share Invite Link (WhatsApp / Telegram)", fontWeight = FontWeight.Bold)
                    }
                }
            }

            // 4 Stats Cards (2x2 Grid)
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        ObsidianCard(modifier = Modifier.weight(1f)) {
                            Text("Total Invited", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text("$totalInvited", style = TabularNumberStyle.copy(fontSize = MaterialTheme.typography.headlineSmall.fontSize, fontWeight = FontWeight.Bold))
                        }
                        ObsidianCard(modifier = Modifier.weight(1f)) {
                            Text("Verified Signups", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text("$verifiedSignups", style = TabularNumberStyle.copy(fontSize = MaterialTheme.typography.headlineSmall.fontSize, fontWeight = FontWeight.Bold, color = SkyInfo))
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        ObsidianCard(modifier = Modifier.weight(1f)) {
                            Text("Pending", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text("$pendingCount", style = TabularNumberStyle.copy(fontSize = MaterialTheme.typography.headlineSmall.fontSize, fontWeight = FontWeight.Bold, color = GoldHighlight))
                        }
                        ObsidianCard(modifier = Modifier.weight(1f)) {
                            Text("Total INR Earned", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text(formatInr(totalEarnedInr), style = TabularNumberStyle.copy(fontSize = MaterialTheme.typography.headlineSmall.fontSize, fontWeight = FontWeight.Bold, color = EmeraldHighlight))
                        }
                    }
                }
            }

            // Tier & Progress Card + Wagering Rule
            item {
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Referral Tier: $currentTierLabel", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        StatusPill(
                            text = if (settings.rewardWalletBucket == "WINNING") "WINNING BAL" else "BONUS CASH",
                            color = if (settings.rewardWalletBucket == "WINNING") EmeraldHighlight else GoldHighlight,
                            containerColor = if (settings.rewardWalletBucket == "WINNING") EmeraldContainer else AmberContainer
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "$rewardedCount / $nextMilestone rewarded referrals toward next tier (${formatInr(settings.tier1RewardInr)} -> ${formatInr(settings.tier2RewardInr)} -> ${formatInr(settings.tier3RewardInr)})",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Spacer(Modifier.height(8.dp))
                    LinearProgressIndicator(
                        progress = { tierProgress },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(8.dp)
                            .clip(RoundedCornerShape(4.dp)),
                        color = EmeraldWin,
                        trackColor = SlateBorder
                    )
                    if (settings.wageringRuleNote.isNotBlank()) {
                        Spacer(Modifier.height(10.dp))
                        InfoNoticeBanner(settings.wageringRuleNote)
                    }
                }
            }

            item {
                Text("Invited Friends (${userReferrals.size})", style = MaterialTheme.typography.titleMedium)
            }

            if (userReferrals.isEmpty()) {
                item {
                    InfoNoticeBanner("No referrals yet. Share your code above to invite friends and earn Real INR.")
                }
            } else {
                items(userReferrals, key = { it.id }) { ref ->
                    val statusColor = when (ref.status) {
                        "REWARDED" -> EmeraldHighlight
                        "VERIFIED", "QUALIFIED" -> SkyInfo
                        "REJECTED", "REVOKED" -> CrimsonAlert
                        else -> GoldHighlight
                    }
                    val statusBg = when (ref.status) {
                        "REWARDED" -> EmeraldContainer
                        "VERIFIED", "QUALIFIED" -> SkyContainer
                        "REJECTED", "REVOKED" -> CrimsonContainer
                        else -> AmberContainer
                    }
                    ObsidianCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(ref.referredNameMasked, style = MaterialTheme.typography.titleSmall)
                                Text(
                                    text = "Joined ${formatFirestoreTimestamp(ref.createdAt)}" +
                                        if (ref.tierLabel.isNotBlank()) " • ${ref.tierLabel}" else "",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                StatusPill(text = ref.status, color = statusColor, containerColor = statusBg)
                                if (ref.rewardAmountInr > 0.0) {
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        text = if (ref.status == "REVOKED") "-${formatInr(ref.rewardAmountInr)}" else "+${formatInr(ref.rewardAmountInr)}",
                                        style = TabularNumberStyle.copy(
                                            fontWeight = FontWeight.Bold,
                                            color = if (ref.status == "REVOKED") CrimsonAlert else EmeraldHighlight
                                        )
                                    )
                                }
                            }
                        }
                    }
                }
            }
        } else {
            // Profile & Payout Settings
            item {
                ObsidianCard {
                    Text("Profile & Saved Payout Details", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = nameInput,
                        onValueChange = { nameInput = it.take(50) },
                        label = { Text("Full Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("profile_name_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = phoneInput,
                        onValueChange = { phoneInput = it.filter { ch -> ch.isDigit() || ch == '+' }.take(14) },
                        label = { Text("Phone Number") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("profile_phone_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = upiInput,
                        onValueChange = { upiInput = it.take(100) },
                        label = { Text("Saved Payout UPI ID") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("profile_upi_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = bankAccInput,
                        onValueChange = { bankAccInput = it.filter { ch -> ch.isDigit() }.take(24) },
                        label = { Text("Saved Bank Account Number") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = bankIfscInput,
                        onValueChange = { bankIfscInput = it.uppercase().take(15) },
                        label = { Text("Saved Bank IFSC") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = { viewModel.updateProfileDetails(nameInput, phoneInput, upiInput, bankAccInput, bankIfscInput) },
                        enabled = !isBusy,
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("profile_save_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                    ) {
                        Icon(Icons.Default.Save, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Save Details", fontWeight = FontWeight.Bold)
                    }
                }
            }

            // KYC Verification Section
            item {
                ObsidianCard(
                    borderColor = when (user.kycStatus) {
                        "VERIFIED" -> EmeraldWin.copy(alpha = 0.6f)
                        "REJECTED" -> CrimsonAlert.copy(alpha = 0.6f)
                        else -> AmberGold.copy(alpha = 0.45f)
                    }
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Badge, contentDescription = null, tint = AmberGold)
                            Spacer(Modifier.width(8.dp))
                            Text("KYC Verification (PAN + Govt ID)", style = MaterialTheme.typography.titleMedium)
                        }
                        StatusPill(
                            text = user.kycStatus,
                            color = when (user.kycStatus) {
                                "VERIFIED" -> EmeraldHighlight
                                "REJECTED" -> CrimsonAlert
                                else -> GoldHighlight
                            },
                            containerColor = when (user.kycStatus) {
                                "VERIFIED" -> EmeraldContainer
                                "REJECTED" -> CrimsonContainer
                                else -> AmberContainer
                            }
                        )
                    }
                    Spacer(Modifier.height(6.dp))

                    if (user.kycStatus == "VERIFIED") {
                        Text("Your KYC is verified. PAN: ${user.kycPanNumber}. You can withdraw winnings anytime.", style = MaterialTheme.typography.bodyMedium, color = EmeraldHighlight)
                    } else if (user.kycStatus == "PENDING") {
                        Text("KYC submitted (PAN: ${user.kycPanNumber}). Admin verification is in progress.", style = MaterialTheme.typography.bodyMedium, color = GoldHighlight)
                    } else {
                        Text(
                            text = "Required for Bank/UPI withdrawals and Section 194BA TDS reporting.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                        Spacer(Modifier.height(10.dp))
                        OutlinedTextField(
                            value = panInput,
                            onValueChange = { panInput = it.uppercase().take(15) },
                            label = { Text("PAN Card Number") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().testTag("kyc_pan_input")
                        )
                        Spacer(Modifier.height(8.dp))
                        OutlinedTextField(
                            value = govIdInput,
                            onValueChange = { govIdInput = it.take(25) },
                            label = { Text("Aadhaar / Voter ID Number") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().testTag("kyc_gov_input")
                        )
                        Spacer(Modifier.height(10.dp))
                        OutlinedButton(
                            onClick = {
                                kycPhotoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                            },
                            modifier = Modifier.fillMaxWidth().height(48.dp).testTag("kyc_photo_picker_btn")
                        ) {
                            Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (kycImageBase64.isBlank()) "Upload PAN / Govt ID Photo" else "ID Photo Attached (Tap to replace)")
                        }
                        val previewBitmap = remember(kycImageBase64) { decodeBase64ToImageBitmap(kycImageBase64) }
                        if (previewBitmap != null) {
                            Spacer(Modifier.height(8.dp))
                            Image(
                                bitmap = previewBitmap,
                                contentDescription = "KYC ID Preview",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(130.dp)
                                    .clip(RoundedCornerShape(10.dp))
                            )
                        }
                        Spacer(Modifier.height(12.dp))
                        Button(
                            onClick = {
                                viewModel.submitKyc(
                                    panNumber = panInput,
                                    govIdNumber = govIdInput,
                                    docSummary = "PAN: $panInput | Govt ID: $govIdInput",
                                    imageBase64 = kycImageBase64
                                )
                            },
                            enabled = !isBusy && panInput.trim().length >= 8 && govIdInput.trim().length >= 6,
                            modifier = Modifier.fillMaxWidth().height(48.dp).testTag("kyc_submit_btn"),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) {
                            Text("Submit KYC for Approval", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // Legal & Sign Out
            item {
                ObsidianCard {
                    Text("Compliance & Session", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = { showTerms = true },
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("profile_read_terms_btn")
                    ) {
                        Icon(Icons.Default.Gavel, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Terms, Privacy, Restricted States & 30% TDS")
                    }
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { signOutEmailAuth() },
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("profile_sign_out_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Sign Out", fontWeight = FontWeight.Bold)
                    }
                }
            }

            item {
                Text(
                    text = "Restricted states: ${ArenoraCompliance.RESTRICTED_STATES.joinToString()}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
            }
        }
    }
}
