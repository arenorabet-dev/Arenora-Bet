package com.example.ui.screens.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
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
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun AdminPromoAndBonusSection(viewModel: ArenoraViewModel) {
    val promoCodes by viewModel.promoCodes.collectAsStateWithLifecycle()
    val allUsers by viewModel.allUsers.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var codeInput by remember { mutableStateOf("") }
    var descInput by remember { mutableStateOf("") }
    var bonusType by remember { mutableStateOf("PERCENT") }
    var bonusValueInput by remember { mutableStateOf("20") }
    var minDepInput by remember { mutableStateOf("100") }
    var maxBonusInput by remember { mutableStateOf("500") }
    var maxUsesInput by remember { mutableStateOf("100") }

    var bonusUserSearch by remember { mutableStateOf("") }
    var selectedBonusUserId by remember { mutableStateOf("") }
    var directBonusAmt by remember { mutableStateOf("50") }
    var directBonusReason by remember { mutableStateOf("Festival Bonus Cash") }

    val matchingBonusUsers = remember(allUsers, bonusUserSearch) {
        if (bonusUserSearch.isBlank()) allUsers.take(6)
        else allUsers.filter {
            it.name.contains(bonusUserSearch, true) || it.email.contains(bonusUserSearch, true)
        }.take(6)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.CardGiftcard, contentDescription = null, tint = AmberGold)
                    Spacer(Modifier.width(8.dp))
                    Text("Direct Bonus Cash Grant", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = bonusUserSearch,
                    onValueChange = { bonusUserSearch = it },
                    label = { Text("Filter Player by Name or Email") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    matchingBonusUsers.take(4).forEach { u ->
                        FilterChip(
                            selected = selectedBonusUserId == u.userId,
                            onClick = { selectedBonusUserId = u.userId },
                            label = { Text(u.name.take(16)) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldWin,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateElevated,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = directBonusAmt,
                        onValueChange = { directBonusAmt = it.filter { c -> c.isDigit() } },
                        label = { Text("Bonus ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = directBonusReason,
                        onValueChange = { directBonusReason = it.take(120) },
                        label = { Text("Reason") },
                        singleLine = true,
                        modifier = Modifier.weight(2f)
                    )
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminGrantBonus(
                            targetUserId = selectedBonusUserId,
                            amount = directBonusAmt.toDoubleOrNull() ?: 0.0,
                            reason = directBonusReason
                        )
                    },
                    enabled = !isBusy && selectedBonusUserId.isNotBlank() && (directBonusAmt.toDoubleOrNull() ?: 0.0) > 0.0,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_grant_direct_bonus_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) { Text("Grant Bonus Cash Instantly", fontWeight = FontWeight.Bold) }
            }
        }

        item {
            ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.5f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.LocalOffer, contentDescription = null, tint = SkyInfo)
                    Spacer(Modifier.width(8.dp))
                    Text("Create Deposit Promo Code", style = MaterialTheme.typography.titleMedium, color = SkyInfo)
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = codeInput,
                    onValueChange = { codeInput = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(20) },
                    label = { Text("Promo Code (e.g. ARENORA20)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_promo_code_input")
                )
                Spacer(Modifier.height(6.dp))
                OutlinedTextField(
                    value = descInput,
                    onValueChange = { descInput = it.take(140) },
                    label = { Text("Description (Optional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("PERCENT" to "% Extra Bonus", "FLAT" to "Flat ₹ Bonus").forEach { (type, lbl) ->
                        FilterChip(
                            selected = bonusType == type,
                            onClick = { bonusType = type },
                            label = { Text(lbl) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AmberGold,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateElevated,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = bonusValueInput,
                        onValueChange = { bonusValueInput = it.filter { c -> c.isDigit() } },
                        label = { Text(if (bonusType == "FLAT") "Bonus ₹" else "Bonus %") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = minDepInput,
                        onValueChange = { minDepInput = it.filter { c -> c.isDigit() } },
                        label = { Text("Min Dep ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = maxBonusInput,
                        onValueChange = { maxBonusInput = it.filter { c -> c.isDigit() } },
                        label = { Text("Max Bonus ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = maxUsesInput,
                        onValueChange = { maxUsesInput = it.filter { c -> c.isDigit() } },
                        label = { Text("Max Uses") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminCreatePromoCode(
                            code = codeInput,
                            description = descInput,
                            bonusType = bonusType,
                            bonusValue = bonusValueInput.toDoubleOrNull() ?: 10.0,
                            minDeposit = minDepInput.toDoubleOrNull() ?: 100.0,
                            maxBonus = maxBonusInput.toDoubleOrNull() ?: 500.0,
                            maxUses = maxUsesInput.toLongOrNull() ?: 100L
                        )
                        codeInput = ""
                        descInput = ""
                    },
                    enabled = !isBusy && codeInput.trim().length >= 3,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_create_promo_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) { Text("Create Promo Code", fontWeight = FontWeight.Bold) }
            }
        }

        item { Text("Active & Past Promo Codes (${promoCodes.size})", style = MaterialTheme.typography.titleMedium) }
        if (promoCodes.isEmpty()) {
            item { InfoNoticeBanner("No promo codes created yet.") }
        } else {
            items(promoCodes, key = { it.code }) { promo ->
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(promo.code, style = MaterialTheme.typography.titleSmall, color = GoldHighlight)
                            val rewardDesc = if (promo.bonusType == "FLAT") "Flat ${formatInr(promo.bonusValue)}"
                            else "${promo.bonusValue.toInt()}% (Up to ${formatInr(promo.maxBonus)})"
                            Text("$rewardDesc • Min Dep ${formatInr(promo.minDeposit)}", style = MaterialTheme.typography.bodySmall, color = TextPrimary)
                            Text("Uses: ${promo.usedCount}/${promo.maxUses}", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Switch(
                                checked = promo.active,
                                onCheckedChange = { viewModel.adminTogglePromoCode(promo.code, it) }
                            )
                            IconButton(onClick = { viewModel.adminDeletePromoCode(promo.code) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete promo", tint = CrimsonAlert)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AdminUserDataSection(viewModel: ArenoraViewModel) {
    val users by viewModel.allUsers.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var searchQuery by remember { mutableStateOf("") }
    var bonusTarget by remember { mutableStateOf<UserProfile?>(null) }
    var balanceTarget by remember { mutableStateOf<UserProfile?>(null) }
    var passwordTarget by remember { mutableStateOf<UserProfile?>(null) }
    var deleteTarget by remember { mutableStateOf<UserProfile?>(null) }

    val filteredUsers = remember(users, searchQuery) {
        if (searchQuery.isBlank()) users
        else users.filter {
            it.name.contains(searchQuery, true) ||
                it.email.contains(searchQuery, true) ||
                it.phone.contains(searchQuery, true) ||
                it.referralCode.contains(searchQuery, true)
        }
    }

    bonusTarget?.let { target ->
        var amountInput by remember(target.userId) { mutableStateOf("50") }
        var reason by remember(target.userId) { mutableStateOf("Admin Bonus Gift") }
        AlertDialog(
            onDismissRequest = { bonusTarget = null },
            containerColor = SlateCard,
            title = { Text("Grant Bonus to ${target.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = amountInput,
                        onValueChange = { amountInput = it.filter { c -> c.isDigit() } },
                        label = { Text("Bonus Amount ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it.take(120) },
                        label = { Text("Reason") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.adminGrantBonus(target.userId, amountInput.toDoubleOrNull() ?: 0.0, reason)
                        bonusTarget = null
                    },
                    enabled = !isBusy && (amountInput.toDoubleOrNull() ?: 0.0) > 0.0,
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) { Text("Grant Bonus", fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { bonusTarget = null }) { Text("Cancel") }
            }
        )
    }

    balanceTarget?.let { target ->
        var depInput by remember(target.userId) { mutableStateOf(target.depositBalance.toInt().toString()) }
        var winInput by remember(target.userId) { mutableStateOf(target.winningBalance.toInt().toString()) }
        var bonInput by remember(target.userId) { mutableStateOf(target.bonusBalance.toInt().toString()) }
        var reason by remember(target.userId) { mutableStateOf("Admin manual balance update") }

        AlertDialog(
            onDismissRequest = { balanceTarget = null },
            containerColor = SlateCard,
            title = { Text("Edit Balances: ${target.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = depInput,
                        onValueChange = { depInput = it.filter { c -> c.isDigit() || c == '.' } },
                        label = { Text("Deposit Cash ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = winInput,
                        onValueChange = { winInput = it.filter { c -> c.isDigit() || c == '.' } },
                        label = { Text("Winning Cash ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = bonInput,
                        onValueChange = { bonInput = it.filter { c -> c.isDigit() || c == '.' } },
                        label = { Text("Bonus Cash ₹") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it.take(120) },
                        label = { Text("Audit Reason") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.adminSetUserBalances(
                            targetUserId = target.userId,
                            depositBalance = depInput.toDoubleOrNull() ?: target.depositBalance,
                            winningBalance = winInput.toDoubleOrNull() ?: target.winningBalance,
                            bonusBalance = bonInput.toDoubleOrNull() ?: target.bonusBalance,
                            reason = reason
                        )
                        balanceTarget = null
                    },
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) { Text("Save Balances", fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { balanceTarget = null }) { Text("Cancel") }
            }
        )
    }

    passwordTarget?.let { target ->
        var newPass by remember(target.userId) { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { passwordTarget = null },
            containerColor = SlateCard,
            title = { Text("Change Password: ${target.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(target.email, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    OutlinedTextField(
                        value = newPass,
                        onValueChange = { newPass = it.take(64) },
                        label = { Text("New Password (min 8 chars)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.adminChangeUserPassword(target.userId, newPass)
                        passwordTarget = null
                    },
                    enabled = !isBusy && newPass.length >= 8,
                    colors = ButtonDefaults.buttonColors(containerColor = SkyInfo, contentColor = ObsidianDeep)
                ) { Text("Update Password", fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { passwordTarget = null }) { Text("Cancel") }
            }
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            containerColor = SlateCard,
            title = { Text("Delete Account?", color = CrimsonAlert) },
            text = {
                Text(
                    "Permanently delete ${target.name} (${target.email}) from Firebase Auth and Firestore? This cannot be undone.",
                    color = TextPrimary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.adminDeleteUser(target.userId)
                        deleteTarget = null
                    },
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(containerColor = CrimsonAlert, contentColor = ObsidianDeep)
                ) { Text("Delete Permanently", fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text("Cancel") }
            }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                label = { Text("Search Player (Name, Email, Phone, Ref Code)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().testTag("admin_user_search")
            )
        }

        if (filteredUsers.isEmpty()) {
            item { InfoNoticeBanner("No matching players found.") }
        } else {
            items(filteredUsers, key = { it.userId }) { u ->
                val isBlocked = u.accountStatus == "BANNED"
                ObsidianCard(borderColor = if (isBlocked) CrimsonAlert.copy(alpha = 0.55f) else AmberGold.copy(alpha = 0.3f)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(u.name, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                            Text("${u.email} • ${u.phone}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                            Text(
                                text = "UID: ${u.userId.take(10)}... • Ref: ${u.referralCode.ifBlank { "-" }} • Joined ${formatFirestoreTimestamp(u.createdAt)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                        StatusPill(
                            text = if (isBlocked) "BLOCKED" else "ACTIVE",
                            color = if (isBlocked) CrimsonAlert else EmeraldHighlight,
                            containerColor = if (isBlocked) CrimsonContainer else EmeraldContainer
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Dep: ${formatInr(u.depositBalance)}", style = TabularNumberStyle.copy(color = SkyInfo))
                        Text("Win: ${formatInr(u.winningBalance)}", style = TabularNumberStyle.copy(color = EmeraldHighlight, fontWeight = FontWeight.Bold))
                        Text("Bon: ${formatInr(u.bonusBalance)}", style = TabularNumberStyle.copy(color = GoldHighlight))
                    }
                    if (u.savedUpiId.isNotBlank() || u.savedBankAccount.isNotBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Payout: ${u.savedUpiId.ifBlank { "${u.savedBankAccount} (${u.savedBankIfsc})" }}",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary
                        )
                    }

                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { bonusTarget = u },
                            modifier = Modifier.weight(1f).height(44.dp)
                        ) { Text("Grant Bonus") }
                        OutlinedButton(
                            onClick = { balanceTarget = u },
                            modifier = Modifier.weight(1f).height(44.dp)
                        ) { Text("Edit Cash") }
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { passwordTarget = u },
                            modifier = Modifier.weight(1f).height(44.dp)
                        ) { Text("Password") }
                        Button(
                            onClick = { viewModel.adminToggleBanUser(u.userId, ban = !isBlocked) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isBlocked) EmeraldWin else AmberContainer,
                                contentColor = if (isBlocked) ObsidianDeep else GoldHighlight
                            )
                        ) { Text(if (isBlocked) "Unblock" else "Block") }
                        Button(
                            onClick = { deleteTarget = u },
                            enabled = !isBusy && !u.email.equals("arenorabet@gmail.com", ignoreCase = true),
                            modifier = Modifier.height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete User")
                        }
                    }
                }
            }
        }
    }
}
