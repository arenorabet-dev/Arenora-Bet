package com.example.ui.screens.games

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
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
import com.example.ui.theme.RoyalPurple
import com.example.ui.theme.RoyalPurpleBright
import com.example.ui.theme.RoyalPurpleContainer
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.delay

@Composable
fun BigSmallView(
    user: UserProfile,
    viewModel: ArenoraViewModel
) {
    val rounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val entries by viewModel.userGameEntries.collectAsStateWithLifecycle()
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current

    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var lastAutoSyncBucket by remember { mutableLongStateOf(-1L) }

    LaunchedEffect(Unit) {
        viewModel.ensureLiveRounds()
        while (true) {
            nowMs = System.currentTimeMillis()
            val bucket = nowMs / 180_000L
            if (bucket != lastAutoSyncBucket) {
                lastAutoSyncBucket = bucket
                viewModel.ensureLiveRounds()
            }
            delay(1000L)
        }
    }

    val bsRounds = remember(rounds) { rounds.filter { it.gameType == "BIG_SMALL" } }
    val openRound = remember(bsRounds, nowMs) {
        bsRounds.firstOrNull { r ->
            r.status == "OPEN" && (r.endsAtMillis == 0L || r.endsAtMillis > nowMs)
        } ?: bsRounds.firstOrNull { it.status == "OPEN" }
    }
    val settledRounds = remember(bsRounds) { bsRounds.filter { it.status == "SETTLED" } }
    val myEntries = remember(entries) { entries.filter { it.gameType == "BIG_SMALL" } }

    var selection by remember { mutableStateOf("BIG") }
    var stakeInput by remember { mutableStateOf("50") }
    val dailyLimit = appConfig?.dailyBetLimit ?: 10000.0
    val totalWallet = user.depositBalance + user.winningBalance + user.bonusBalance

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            InfoNoticeBanner(
                "BIG (5–9) & SMALL (0–4) pay 1.95x • Exact Digit (0–9) pays 9.0x! Real INR settled by Admin."
            )
        }

        if (openRound == null) {
            item {
                ObsidianCard(borderColor = RoyalPurple.copy(alpha = 0.5f)) {
                    Text("Syncing Live Big / Small Period...", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Tap below to load the active 3-minute round from Firestore.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { viewModel.ensureLiveRounds() },
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Load Active Period", fontWeight = FontWeight.Bold)
                    }
                }
            }
        } else {
            item {
                val stake = stakeInput.toDoubleOrNull() ?: 0.0
                val isSingleDigit = selection.length == 1 && selection[0].isDigit()
                val activeMultiplier = if (isSingleDigit) openRound.singleNumberMultiplier else openRound.payoutMultiplier
                val potential = stake * activeMultiplier

                val remainingSec = remember(openRound.endsAtMillis, nowMs) {
                    if (openRound.endsAtMillis > 0L) ((openRound.endsAtMillis - nowMs) / 1000L).coerceAtLeast(0L)
                    else -1L
                }
                val countdownLabel = if (remainingSec >= 0L) {
                    val m = remainingSec / 60L
                    val s = remainingSec % 60L
                    "%02d:%02d".format(m, s)
                } else "LIVE"

                ObsidianCard(borderColor = GoldHighlight.copy(alpha = 0.55f)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(openRound.title, style = MaterialTheme.typography.titleLarge, color = TextPrimary)
                            Text(
                                text = "Period: ${openRound.periodCode} • Wallet: ${formatInr(totalWallet)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = GoldHighlight
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = RoyalPurpleContainer,
                                border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.6f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.Timer, contentDescription = "Countdown", tint = GoldHighlight, modifier = Modifier.size(14.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = countdownLabel,
                                        style = TabularNumberStyle.copy(fontWeight = FontWeight.ExtraBold, color = GoldHighlight)
                                    )
                                }
                            }
                            IconButton(
                                onClick = { viewModel.ensureLiveRounds() },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(Icons.Default.Refresh, contentDescription = "Refresh Period", tint = TextSecondary, modifier = Modifier.size(18.dp))
                            }
                        }
                    }

                    if (remainingSec >= 0L) {
                        Spacer(Modifier.height(8.dp))
                        LinearProgressIndicator(
                            progress = { (remainingSec.toFloat() / 180f).coerceIn(0f, 1f) },
                            color = if (remainingSec <= 15L) CrimsonAlert else AmberGold,
                            trackColor = SlateElevated,
                            modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp))
                        )
                    }

                    Spacer(Modifier.height(14.dp))
                    Text("1. Pick Big or Small (${openRound.payoutMultiplier}x)", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    Spacer(Modifier.height(6.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        val bigSelected = selection == "BIG"
                        Surface(
                            onClick = { selection = "BIG" },
                            modifier = Modifier.weight(1f).height(56.dp).testTag("bs_choice_big"),
                            shape = RoundedCornerShape(12.dp),
                            color = Color.Transparent,
                            border = BorderStroke(1.5.dp, if (bigSelected) GoldHighlight else AmberGold.copy(alpha = 0.35f))
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        if (bigSelected) Brush.horizontalGradient(listOf(AmberGold, GoldHighlight))
                                        else Brush.horizontalGradient(listOf(AmberContainer.copy(alpha = 0.5f), SlateElevated))
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(
                                        text = "BIG (5 – 9)",
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold),
                                        color = if (bigSelected) ObsidianDeep else GoldHighlight
                                    )
                                    Text(
                                        text = "${openRound.payoutMultiplier}x Payout",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (bigSelected) ObsidianDeep.copy(alpha = 0.85f) else TextSecondary
                                    )
                                }
                            }
                        }

                        val smallSelected = selection == "SMALL"
                        Surface(
                            onClick = { selection = "SMALL" },
                            modifier = Modifier.weight(1f).height(56.dp).testTag("bs_choice_small"),
                            shape = RoundedCornerShape(12.dp),
                            color = Color.Transparent,
                            border = BorderStroke(1.5.dp, if (smallSelected) RoyalPurpleBright else RoyalPurple.copy(alpha = 0.45f))
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        if (smallSelected) Brush.horizontalGradient(listOf(RoyalPurple, RoyalPurpleBright))
                                        else Brush.horizontalGradient(listOf(RoyalPurpleContainer.copy(alpha = 0.65f), SlateElevated))
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(
                                        text = "SMALL (0 – 4)",
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold),
                                        color = if (smallSelected) TextPrimary else RoyalPurpleBright
                                    )
                                    Text(
                                        text = "${openRound.payoutMultiplier}x Payout",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (smallSelected) TextPrimary.copy(alpha = 0.88f) else TextSecondary
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    Text("2. Or Pick Exact Digit (${openRound.singleNumberMultiplier}x Jackpot)", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    Spacer(Modifier.height(8.dp))

                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(0..4, 5..9).forEach { range ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                range.forEach { digit ->
                                    val code = digit.toString()
                                    val isSel = selection == code
                                    val isBigDigit = digit >= 5
                                    val accent = if (isBigDigit) GoldHighlight else RoyalPurpleBright
                                    Surface(
                                        shape = CircleShape,
                                        color = if (isSel) accent else SlateElevated,
                                        border = BorderStroke(1.5.dp, if (isSel) TextPrimary else accent.copy(alpha = 0.55f)),
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(46.dp)
                                            .clip(CircleShape)
                                            .clickable { selection = code }
                                            .testTag("bs_digit_$code")
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Text(
                                                text = code,
                                                style = TabularNumberStyle.copy(
                                                    fontWeight = FontWeight.ExtraBold,
                                                    fontSize = MaterialTheme.typography.titleMedium.fontSize,
                                                    color = if (isSel) ObsidianDeep else accent
                                                )
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(20, 50, 100, 500).forEach { preset ->
                            FilterChip(
                                selected = stakeInput == preset.toString(),
                                onClick = { stakeInput = preset.toString() },
                                label = { Text("₹$preset", fontWeight = FontWeight.Bold) },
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
                    OutlinedTextField(
                        value = stakeInput,
                        onValueChange = { stakeInput = it.filter { ch -> ch.isDigit() }.take(6) },
                        label = { Text("Stake (₹${openRound.minStake.toInt()} – ₹${minOf(openRound.maxStake, dailyLimit).toInt()})") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("bs_stake_input")
                    )

                    Spacer(Modifier.height(10.dp))
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = SlateElevated,
                        border = BorderStroke(1.dp, SlateBorder)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text("Selection: $selection ($activeMultiplier x)", style = MaterialTheme.typography.labelLarge, color = GoldHighlight)
                                Text("Potential Win", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            }
                            Text(
                                text = formatInr(potential, showDecimals = true),
                                style = TabularNumberStyle.copy(
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = MaterialTheme.typography.titleLarge.fontSize,
                                    color = EmeraldHighlight
                                )
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = {
                            textToolbar.hide()
                            focusManager.clearFocus(force = true)
                            viewModel.placeGameEntry(openRound.id, selection, stake)
                        },
                        enabled = !isBusy &&
                            (remainingSec < 0L || remainingSec > 0L) &&
                            stake >= openRound.minStake &&
                            stake <= minOf(openRound.maxStake, dailyLimit),
                        modifier = Modifier.fillMaxWidth().height(52.dp).testTag("bs_place_entry_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) {
                        Icon(Icons.Default.Bolt, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("Play $selection • ${formatInr(stake)}", fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }

        if (settledRounds.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Recent Period Results", style = MaterialTheme.typography.titleMedium)
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(settledRounds.take(12), key = { "strip_${it.id}" }) { r ->
                            val outcome = r.winningOutcome.uppercase()
                            val isBig = outcome == "BIG" || (outcome.length == 1 && outcome[0].isDigit() && outcome.toInt() >= 5)
                            val badgeColor = if (isBig) GoldHighlight else RoyalPurpleBright
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = SlateCard,
                                border = BorderStroke(1.dp, badgeColor.copy(alpha = 0.45f))
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(32.dp)
                                            .background(badgeColor, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = if (outcome.length == 1) outcome else if (isBig) "B" else "S",
                                            style = TabularNumberStyle.copy(fontWeight = FontWeight.ExtraBold, color = ObsidianDeep)
                                        )
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        text = if (isBig) "BIG" else "SMALL",
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = badgeColor
                                    )
                                    Text(
                                        text = r.periodCode.takeLast(7),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TextSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (myEntries.isNotEmpty()) {
            item { Text("Your Big / Small Tickets", style = MaterialTheme.typography.titleMedium) }
            items(myEntries.take(12), key = { it.id }) { e ->
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Pick: ${e.selection} • Stake ${formatInr(e.stake)}",
                                style = MaterialTheme.typography.titleSmall,
                                color = TextPrimary
                            )
                            Text(
                                text = "Potential: ${formatInr(e.potentialPayout)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                        StatusPill(
                            text = if (e.status == "WON") "WON ${formatInr(e.payout)}" else e.status,
                            color = when (e.status) {
                                "WON" -> EmeraldHighlight
                                "LOST" -> CrimsonAlert
                                else -> GoldHighlight
                            },
                            containerColor = when (e.status) {
                                "WON" -> EmeraldContainer
                                "LOST" -> CrimsonContainer
                                else -> AmberContainer
                            }
                        )
                    }
                }
            }
        }
    }
}
