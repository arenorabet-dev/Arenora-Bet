package com.example.ui.screens.admin

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.Referral
import com.example.data.ReferralSettings
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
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
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

private data class ReferrerSummary(
    val referrerId: String,
    val referrerName: String,
    val referrerEmail: String,
    val referralCode: String,
    val referrals: List<Referral>,
    val verifiedCount: Int,
    val rewardedCount: Int,
    val totalEarnedInr: Double,
    val burstFlag: Boolean
)

@Composable
fun AdminReferralsSection(viewModel: ArenoraViewModel) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val settingsState by viewModel.referralSettings.collectAsStateWithLifecycle()
    val allReferrals by viewModel.allReferrals.collectAsStateWithLifecycle()
    val allUsers by viewModel.allUsers.collectAsStateWithLifecycle()

    val currentSettings = settingsState ?: ReferralSettings()
    var enabled by remember(currentSettings.enabled) { mutableStateOf(currentSettings.enabled) }
    var qualifyingAction by remember(currentSettings.qualifyingAction) { mutableStateOf(currentSettings.qualifyingAction) }
    var minQualifyingAmount by remember(currentSettings.minQualifyingAmount) { mutableStateOf(currentSettings.minQualifyingAmount.toInt().toString()) }
    var rewardWalletBucket by remember(currentSettings.rewardWalletBucket) { mutableStateOf(currentSettings.rewardWalletBucket) }
    var tier1Max by remember(currentSettings.tier1Max) { mutableStateOf(currentSettings.tier1Max.toString()) }
    var tier1Reward by remember(currentSettings.tier1RewardInr) { mutableStateOf(currentSettings.tier1RewardInr.toInt().toString()) }
    var tier2Max by remember(currentSettings.tier2Max) { mutableStateOf(currentSettings.tier2Max.toString()) }
    var tier2Reward by remember(currentSettings.tier2RewardInr) { mutableStateOf(currentSettings.tier2RewardInr.toInt().toString()) }
    var tier3Reward by remember(currentSettings.tier3RewardInr) { mutableStateOf(currentSettings.tier3RewardInr.toInt().toString()) }
    var commissionPct by remember(currentSettings.commissionPercent) { mutableStateOf(currentSettings.commissionPercent.toString()) }
    var maxRewardsCap by remember(currentSettings.maxRewardsPerUser) { mutableStateOf(currentSettings.maxRewardsPerUser.toString()) }
    var wageringNote by remember(currentSettings.wageringRuleNote) { mutableStateOf(currentSettings.wageringRuleNote) }

    var drilldownReferrer by remember { mutableStateOf<ReferrerSummary?>(null) }
    var actionReason by remember { mutableStateOf("") }

    val usersById = remember(allUsers) { allUsers.associateBy { it.userId.ifBlank { it.id } } }
    val summaries = remember(allReferrals, usersById) {
        allReferrals.groupBy { it.referrerId }.map { (refId, list) ->
            val u: UserProfile? = usersById[refId]
            val timestamps = list.mapNotNull { it.createdAt?.seconds }.sorted()
            val hasRapidBurst = timestamps.size >= 4 && timestamps.windowed(4).any { win ->
                (win.last() - win.first()) <= 6L * 3600L
            }
            ReferrerSummary(
                referrerId = refId,
                referrerName = u?.name ?: "Player ${refId.take(6)}",
                referrerEmail = u?.email ?: "",
                referralCode = u?.referralCode ?: list.firstOrNull()?.referralCodeUsed ?: "",
                referrals = list,
                verifiedCount = list.count { it.status in listOf("VERIFIED", "QUALIFIED", "REWARDED") },
                rewardedCount = list.count { it.status == "REWARDED" },
                totalEarnedInr = list.filter { it.status == "REWARDED" }.sumOf { it.rewardAmountInr },
                burstFlag = hasRapidBurst || list.any { it.fraudFlags.isNotBlank() }
            )
        }.sortedByDescending { it.referrals.size }
    }

    if (drilldownReferrer != null) {
        val currentSummary = summaries.find { it.referrerId == drilldownReferrer?.referrerId } ?: drilldownReferrer!!
        AlertDialog(
            onDismissRequest = { drilldownReferrer = null },
            containerColor = SlateSurface,
            title = {
                Text("${currentSummary.referrerName} (${currentSummary.referralCode})", color = GoldHighlight)
            },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "${currentSummary.referrals.size} invited • ${currentSummary.rewardedCount} rewarded • ${formatInr(currentSummary.totalEarnedInr)} paid",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    OutlinedTextField(
                        value = actionReason,
                        onValueChange = { actionReason = it.take(150) },
                        label = { Text("Admin Reason / Audit Note") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    currentSummary.referrals.forEach { ref ->
                        ObsidianCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(ref.referredNameMasked, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                                    Text(
                                        text = "${formatFirestoreTimestamp(ref.createdAt)} • Qual: ${formatInr(ref.qualifyingAmount)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                    if (ref.fraudFlags.isNotBlank()) {
                                        Text("Flag: ${ref.fraudFlags}", style = MaterialTheme.typography.labelSmall, color = CrimsonAlert)
                                    }
                                }
                                StatusPill(
                                    text = ref.status,
                                    color = if (ref.status == "REWARDED") EmeraldHighlight else GoldHighlight,
                                    containerColor = if (ref.status == "REWARDED") EmeraldContainer else AmberContainer
                                )
                            }
                            Spacer(Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                if (ref.status in listOf("PENDING", "VERIFIED", "QUALIFIED")) {
                                    Button(
                                        onClick = { viewModel.adminProcessReferralPayout(ref.id, "CREDIT", actionReason) },
                                        enabled = !isBusy,
                                        modifier = Modifier.weight(1f).height(44.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                                    ) {
                                        Text("Approve", fontWeight = FontWeight.Bold)
                                    }
                                    Button(
                                        onClick = { viewModel.adminProcessReferralPayout(ref.id, "REJECT", actionReason) },
                                        enabled = !isBusy,
                                        modifier = Modifier.weight(1f).height(44.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                                    ) {
                                        Text("Reject", fontWeight = FontWeight.Bold)
                                    }
                                } else if (ref.status == "REWARDED") {
                                    Button(
                                        onClick = { viewModel.adminProcessReferralPayout(ref.id, "REVOKE", actionReason) },
                                        enabled = !isBusy,
                                        modifier = Modifier.fillMaxWidth().height(44.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                                    ) {
                                        Icon(Icons.AutoMirrored.Filled.Undo, contentDescription = null)
                                        Spacer(Modifier.width(4.dp))
                                        Text("Revoke & Reverse ${formatInr(ref.rewardAmountInr)}", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { drilldownReferrer = null }) { Text("Close") }
            }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Export & Totals Card
        item {
            val totalCredited = allReferrals.filter { it.status == "REWARDED" }.sumOf { it.rewardAmountInr }
            ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Referral Program Ledger", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "${allReferrals.size} invites • ${allReferrals.count { it.status == "REWARDED" }} rewarded • ${formatInr(totalCredited)} paid",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                    OutlinedButton(
                        onClick = {
                            val csv = buildReferralsCsv(allReferrals, usersById)
                            clipboard.setText(AnnotatedString(csv))
                            viewModel.showToast("Referral CSV copied to clipboard & share sheet opened.")
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/csv"
                                putExtra(Intent.EXTRA_SUBJECT, "Arenora Referrals Report")
                                putExtra(Intent.EXTRA_TEXT, csv)
                            }
                            context.startActivity(Intent.createChooser(shareIntent, "Export Referrals CSV"))
                        },
                        modifier = Modifier.testTag("admin_export_referrals_csv_btn")
                    ) {
                        Icon(Icons.Default.Download, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("CSV")
                    }
                }
            }
        }

        // Settings Editor
        item {
            ObsidianCard(borderColor = EmeraldWin.copy(alpha = 0.45f)) {
                Text("Referral Program Settings", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Enable Real INR Referrals")
                    Switch(checked = enabled, onCheckedChange = { enabled = it })
                }
                Spacer(Modifier.height(6.dp))
                Text("Qualifying Trigger", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("FIRST_APPROVED_DEPOSIT" to "1st Approved Deposit", "FIRST_PAID_TOURNAMENT" to "1st Paid Match").forEach { (key, label) ->
                        FilterChip(
                            selected = qualifyingAction == key,
                            onClick = { qualifyingAction = key },
                            label = { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AmberGold,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateCard,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text("Reward Wallet Bucket", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("BONUS" to "Bonus Cash", "WINNING" to "Winning Balance").forEach { (key, label) ->
                        FilterChip(
                            selected = rewardWalletBucket == key,
                            onClick = { rewardWalletBucket = key },
                            label = { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldWin,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateCard,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = minQualifyingAmount,
                        onValueChange = { minQualifyingAmount = it.filter { c -> c.isDigit() } },
                        label = { Text("Min Qualifying ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = maxRewardsCap,
                        onValueChange = { maxRewardsCap = it.filter { c -> c.isDigit() } },
                        label = { Text("Max Rewards / User") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = tier1Max,
                        onValueChange = { tier1Max = it.filter { c -> c.isDigit() } },
                        label = { Text("Tier 1 Max Refs") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = tier1Reward,
                        onValueChange = { tier1Reward = it.filter { c -> c.isDigit() } },
                        label = { Text("Tier 1 ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = tier2Max,
                        onValueChange = { tier2Max = it.filter { c -> c.isDigit() } },
                        label = { Text("Tier 2 Max Refs") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = tier2Reward,
                        onValueChange = { tier2Reward = it.filter { c -> c.isDigit() } },
                        label = { Text("Tier 2 ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = tier3Reward,
                        onValueChange = { tier3Reward = it.filter { c -> c.isDigit() } },
                        label = { Text("Tier 3+ ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = commissionPct,
                        onValueChange = { commissionPct = it.filter { c -> c.isDigit() || c == '.' }.take(5) },
                        label = { Text("Commission %") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = wageringNote,
                    onValueChange = { wageringNote = it.take(300) },
                    label = { Text("Wagering / Disclosure Note") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminSaveReferralSettings(
                            ReferralSettings(
                                enabled = enabled,
                                qualifyingAction = qualifyingAction,
                                minQualifyingAmount = minQualifyingAmount.toDoubleOrNull() ?: 50.0,
                                rewardWalletBucket = rewardWalletBucket,
                                tier1Max = (tier1Max.toLongOrNull() ?: 5L).coerceAtLeast(1L),
                                tier1RewardInr = tier1Reward.toDoubleOrNull() ?: 50.0,
                                tier2Max = (tier2Max.toLongOrNull() ?: 15L).coerceAtLeast(2L),
                                tier2RewardInr = tier2Reward.toDoubleOrNull() ?: 75.0,
                                tier3RewardInr = tier3Reward.toDoubleOrNull() ?: 100.0,
                                commissionPercent = (commissionPct.toDoubleOrNull() ?: 0.0).coerceIn(0.0, 50.0),
                                maxRewardsPerUser = (maxRewardsCap.toLongOrNull() ?: 50L).coerceAtLeast(1L),
                                wageringRuleNote = wageringNote
                            )
                        )
                    },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_save_ref_settings_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) {
                    Icon(Icons.Default.Save, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Save Referral Rules", fontWeight = FontWeight.Bold)
                }
            }
        }

        // Referrer Leaderboard / Summary
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Groups, contentDescription = null, tint = AmberGold)
                Spacer(Modifier.width(8.dp))
                Text("Referrer Summary (${summaries.size})", style = MaterialTheme.typography.titleMedium)
            }
        }

        if (summaries.isEmpty()) {
            item { InfoNoticeBanner("No referrals recorded yet.") }
        } else {
            items(summaries, key = { it.referrerId }) { sum ->
                ObsidianCard(
                    borderColor = if (sum.burstFlag) CrimsonAlert.copy(alpha = 0.6f) else AmberGold.copy(alpha = 0.35f)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(sum.referrerName, style = MaterialTheme.typography.titleSmall)
                            Text(
                                text = "${sum.referralCode} • ${sum.referrerEmail}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                            Text(
                                text = "Invited ${sum.referrals.size} • Verified ${sum.verifiedCount} • Rewarded ${sum.rewardedCount}",
                                style = MaterialTheme.typography.bodySmall,
                                color = SkyInfo
                            )
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = formatInr(sum.totalEarnedInr),
                                style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = EmeraldHighlight)
                            )
                            if (sum.burstFlag) {
                                Spacer(Modifier.height(4.dp))
                                StatusPill("BURST FLAG", CrimsonAlert, CrimsonContainer)
                            }
                        }
                    }
                    if (sum.burstFlag) {
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Warning, contentDescription = null, tint = CrimsonAlert)
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "Rapid signup burst or manual flag detected — review before approving.",
                                style = MaterialTheme.typography.bodySmall,
                                color = CrimsonAlert
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = { drilldownReferrer = sum },
                        modifier = Modifier.fillMaxWidth().height(44.dp)
                    ) {
                        Text("Inspect & Moderate (${sum.referrals.size} Referred)")
                    }
                }
            }
        }

        // Direct Referral Feed for 1-tap moderation
        item {
            Text("Recent Referral Events (${allReferrals.size})", style = MaterialTheme.typography.titleMedium)
        }
        items(allReferrals.take(30), key = { it.id }) { ref ->
            val referrerName = usersById[ref.referrerId]?.name ?: ref.referrerId.take(6)
            ObsidianCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("$referrerName -> ${ref.referredNameMasked}", style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "Code ${ref.referralCodeUsed} • ${formatFirestoreTimestamp(ref.createdAt)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                    StatusPill(
                        text = ref.status,
                        color = when (ref.status) {
                            "REWARDED" -> EmeraldHighlight
                            "REJECTED", "REVOKED" -> CrimsonAlert
                            "VERIFIED", "QUALIFIED" -> SkyInfo
                            else -> GoldHighlight
                        },
                        containerColor = when (ref.status) {
                            "REWARDED" -> EmeraldContainer
                            "REJECTED", "REVOKED" -> CrimsonContainer
                            "VERIFIED", "QUALIFIED" -> SkyContainer
                            else -> AmberContainer
                        }
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (ref.status in listOf("PENDING", "VERIFIED", "QUALIFIED")) {
                        Button(
                            onClick = { viewModel.adminProcessReferralPayout(ref.id, "CREDIT", "Approved by Admin") },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) {
                            Icon(Icons.Default.Check, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Credit", fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = { viewModel.adminProcessReferralPayout(ref.id, "REJECT", "Rejected by Admin") },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) {
                            Icon(Icons.Default.Close, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Reject", fontWeight = FontWeight.Bold)
                        }
                    } else if (ref.status == "REWARDED") {
                        Button(
                            onClick = { viewModel.adminProcessReferralPayout(ref.id, "REVOKE", "Reversed by Admin") },
                            enabled = !isBusy,
                            modifier = Modifier.fillMaxWidth().height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) {
                            Icon(Icons.AutoMirrored.Filled.Undo, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Revoke Reward (${formatInr(ref.rewardAmountInr)})", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

private fun buildReferralsCsv(
    referrals: List<Referral>,
    usersById: Map<String, UserProfile>
): String {
    val sb = StringBuilder()
    sb.appendLine("ReferralId,ReferrerId,ReferrerName,ReferredId,ReferredMasked,Code,Status,QualifyingInr,RewardInr,Bucket,Tier,FraudFlags,CreatedAt")
    referrals.forEach { r ->
        val refName = (usersById[r.referrerId]?.name ?: "").replace(",", " ")
        val flags = r.fraudFlags.replace(",", ";")
        val ts = formatFirestoreTimestamp(r.createdAt).replace(",", "")
        sb.appendLine(
            "${r.id},${r.referrerId},$refName,${r.referredId},${r.referredNameMasked.replace(",", " ")},${r.referralCodeUsed},${r.status},${r.qualifyingAmount},${r.rewardAmountInr},${r.walletBucket},${r.tierLabel},$flags,$ts"
        )
    }
    return sb.toString()
}
