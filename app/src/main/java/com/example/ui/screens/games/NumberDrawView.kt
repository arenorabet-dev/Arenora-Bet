package com.example.ui.screens.games

import androidx.compose.animation.core.animateFloatAsState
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.GameRound
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.formatInr
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.ObsidianViolet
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
import kotlin.random.Random

private fun GameRound.resolvedMarket(): String {
    if (market.isNotBlank()) return market.uppercase()
    val upper = "${title}_${periodCode}".uppercase()
    return when {
        "DISAWAR" in upper || "DSWR" in upper -> "DISAWAR"
        "FARIDABAD" in upper -> "FARIDABAD"
        "GHAZIABAD" in upper -> "GHAZIABAD"
        else -> "GALI"
    }
}

private fun formatLongCountdown(remainingSec: Long): String {
    if (remainingSec < 0L) return "LIVE"
    val hrs = remainingSec / 3600L
    val mins = (remainingSec % 3600L) / 60L
    val secs = remainingSec % 60L
    return "%02d:%02d:%02d".format(hrs, mins, secs)
}

@Composable
fun NumberDrawView(
    user: UserProfile,
    viewModel: ArenoraViewModel
) {
    val rounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val entries by viewModel.userGameEntries.collectAsStateWithLifecycle()
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current

    var subTab by remember { mutableStateOf(GameSectionSubTab.PLAY) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(Unit) {
        viewModel.ensureLiveRounds()
        while (true) {
            nowMs = System.currentTimeMillis()
            delay(1000L)
        }
    }

    val drawRounds = remember(rounds) { rounds.filter { it.gameType == "NUMBER_DRAW" } }
    val openRounds = remember(drawRounds) { drawRounds.filter { it.status == "OPEN" } }
    val settledRounds = remember(drawRounds) { drawRounds.filter { it.status == "SETTLED" } }
    val myEntries = remember(entries) { entries.filter { it.gameType == "NUMBER_DRAW" } }

    var selectedRoundId by remember(openRounds) {
        mutableStateOf(openRounds.firstOrNull()?.id ?: "")
    }
    val openRound = remember(openRounds, selectedRoundId) {
        openRounds.firstOrNull { it.id == selectedRoundId } ?: openRounds.firstOrNull()
    }

    var selectedDecade by remember { mutableIntStateOf(0) }
    var numberInput by remember { mutableStateOf("07") }
    var stakeInput by remember { mutableStateOf("50") }
    val dailyLimit = appConfig?.dailyBetLimit ?: 10000.0
    val totalWallet = user.depositBalance + user.winningBalance + user.bonusBalance

    val latestGali = remember(settledRounds) {
        settledRounds.firstOrNull { it.resolvedMarket() == "GALI" }?.winningOutcome ?: "--"
    }
    val latestDisawar = remember(settledRounds) {
        settledRounds.firstOrNull { it.resolvedMarket() == "DISAWAR" }?.winningOutcome ?: "--"
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            GameHeroBannerCard(
                title = "GALI & DISAWAR JODI",
                subtitle = "00–99 Super Jodi • 90x Instant INR Win • Daily Markets",
                badgeText = "${openRounds.size} MARKETS OPEN",
                badgeColor = GoldHighlight,
                accentGradient = listOf(AmberContainer, ObsidianViolet, SlateCard)
            )
        }

        item {
            GameSubTabBar(
                selected = subTab,
                onSelect = {
                    textToolbar.hide()
                    focusManager.clearFocus(force = true)
                    subTab = it
                },
                playLabel = "Play Jodi",
                historyLabel = "History (${myEntries.size})",
                rulesLabel = "Rules & Payout",
                testPrefix = "nd"
            )
        }

        when (subTab) {
            GameSectionSubTab.PLAY -> {
                item {
                    GaliDisawarScoreboardRow(latestGali = latestGali, latestDisawar = latestDisawar)
                }

                if (openRounds.isEmpty() || openRound == null) {
                    item {
                        ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                            Text("Syncing Gali & Disawar Markets...", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "Tap below to initialize today's Gali and Disawar slots in Firestore.",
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
                                Text("Open Today's Markets", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                } else {
                    item {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(openRounds, key = { it.id }) { slot ->
                                val market = slot.resolvedMarket()
                                val selected = slot.id == openRound.id
                                val remSec = if (slot.endsAtMillis > 0L) ((slot.endsAtMillis - nowMs) / 1000L).coerceAtLeast(0L) else -1L
                                Surface(
                                    onClick = { selectedRoundId = slot.id },
                                    shape = RoundedCornerShape(14.dp),
                                    color = Color.Transparent,
                                    border = BorderStroke(1.5.dp, if (selected) GoldHighlight else SlateBorder),
                                    modifier = Modifier.testTag("nd_market_${market.lowercase()}")
                                ) {
                                    Column(
                                        modifier = Modifier
                                            .background(
                                                if (selected) Brush.horizontalGradient(listOf(RoyalPurpleContainer, AmberContainer))
                                                else Brush.horizontalGradient(listOf(SlateCard, SlateElevated))
                                            )
                                            .padding(horizontal = 14.dp, vertical = 10.dp)
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Text(
                                                text = market,
                                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold),
                                                color = if (selected) GoldHighlight else TextPrimary
                                            )
                                            StatusPill("${slot.payoutMultiplier.toInt()}x", EmeraldHighlight, EmeraldContainer)
                                        }
                                        Spacer(Modifier.height(4.dp))
                                        Text(
                                            text = "${slot.periodCode} • ${formatLongCountdown(remSec)}",
                                            style = TabularNumberStyle.copy(
                                                fontSize = MaterialTheme.typography.labelSmall.fontSize,
                                                color = if (selected) TextPrimary else TextSecondary
                                            )
                                        )
                                    }
                                }
                            }
                        }
                    }

                    item {
                        val stake = stakeInput.toDoubleOrNull() ?: 0.0
                        val potential = stake * openRound.payoutMultiplier
                        val activeMarket = openRound.resolvedMarket()
                        val remSec = if (openRound.endsAtMillis > 0L) ((openRound.endsAtMillis - nowMs) / 1000L).coerceAtLeast(0L) else -1L

                        ObsidianCard(borderColor = AmberGold.copy(alpha = 0.55f)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(openRound.title, style = MaterialTheme.typography.titleLarge, color = TextPrimary)
                                    Text(
                                        text = "$activeMarket • ${openRound.periodCode} • Bal: ${formatInr(totalWallet)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = GoldHighlight
                                    )
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Surface(
                                        shape = RoundedCornerShape(50),
                                        color = RoyalPurpleContainer,
                                        border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.55f))
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(Icons.Default.Timer, contentDescription = null, tint = GoldHighlight, modifier = Modifier.size(14.dp))
                                            Spacer(Modifier.width(4.dp))
                                            Text(
                                                text = formatLongCountdown(remSec),
                                                style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = GoldHighlight)
                                            )
                                        }
                                    }
                                    IconButton(onClick = { viewModel.ensureLiveRounds() }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.Default.Refresh, contentDescription = "Sync Markets", tint = TextSecondary, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }

                            Spacer(Modifier.height(12.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedTextField(
                                    value = numberInput,
                                    onValueChange = { raw ->
                                        val clean = raw.filter { ch -> ch.isDigit() }.take(2)
                                        numberInput = clean
                                        if (clean.isNotEmpty()) {
                                            selectedDecade = (clean.toIntOrNull() ?: 0) / 10
                                        }
                                    },
                                    label = { Text("Jodi Number (00 – 99)") },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.weight(1f).testTag("nd_number_input")
                                )
                                OutlinedButton(
                                    onClick = {
                                        val pick = Random.nextInt(0, 100)
                                        selectedDecade = pick / 10
                                        numberInput = pick.toString().padStart(2, '0')
                                    },
                                    modifier = Modifier.height(54.dp)
                                ) {
                                    Icon(Icons.Default.Casino, contentDescription = "Random Jodi", modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Lucky", fontWeight = FontWeight.Bold)
                                }
                            }

                            Spacer(Modifier.height(10.dp))
                            Text("Quick 00–99 Jodi Grid", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                            Spacer(Modifier.height(6.dp))

                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items((0..9).toList()) { dec ->
                                    val isDec = selectedDecade == dec
                                    FilterChip(
                                        selected = isDec,
                                        onClick = { selectedDecade = dec },
                                        label = { Text("${dec}0–${dec}9", style = TabularNumberStyle) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = RoyalPurple,
                                            selectedLabelColor = TextPrimary,
                                            containerColor = SlateElevated,
                                            labelColor = TextSecondary
                                        )
                                    )
                                }
                            }

                            Spacer(Modifier.height(6.dp))
                            val decadeStart = selectedDecade * 10
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf(0..4, 5..9).forEach { offsetRange ->
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        offsetRange.forEach { offset ->
                                            val jodi = (decadeStart + offset).toString().padStart(2, '0')
                                            val isChosen = numberInput.padStart(2, '0') == jodi
                                            val tileScale by animateFloatAsState(if (isChosen) 1.06f else 1f, label = "jodi_$jodi")
                                            Surface(
                                                shape = RoundedCornerShape(10.dp),
                                                color = if (isChosen) AmberGold else SlateElevated,
                                                border = BorderStroke(1.dp, if (isChosen) GoldHighlight else SlateBorder),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(44.dp)
                                                    .scale(tileScale)
                                                    .clip(RoundedCornerShape(10.dp))
                                                    .clickable { numberInput = jodi }
                                                    .testTag("nd_jodi_$jodi")
                                            ) {
                                                Box(contentAlignment = Alignment.Center) {
                                                    Text(
                                                        text = jodi,
                                                        style = TabularNumberStyle.copy(
                                                            fontWeight = FontWeight.ExtraBold,
                                                            color = if (isChosen) ObsidianDeep else TextPrimary
                                                        )
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf(10, 50, 100, 500).forEach { preset ->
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
                                modifier = Modifier.fillMaxWidth().testTag("nd_stake_input")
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
                                        Text(
                                            text = "$activeMarket Jodi: ${numberInput.ifBlank { "--" }.padStart(2, '0')} (${openRound.payoutMultiplier.toInt()}x)",
                                            style = MaterialTheme.typography.labelLarge,
                                            color = GoldHighlight
                                        )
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
                                    val padded = numberInput.padStart(2, '0')
                                    viewModel.placeGameEntry(openRound.id, padded, stake)
                                },
                                enabled = !isBusy &&
                                    numberInput.isNotBlank() &&
                                    stake >= openRound.minStake &&
                                    stake <= minOf(openRound.maxStake, dailyLimit),
                                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("nd_place_entry_btn"),
                                colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                            ) {
                                Icon(Icons.Default.Bolt, contentDescription = null)
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "Play $activeMarket #${numberInput.padStart(2, '0')} • ${formatInr(stake)}",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }
            }

            GameSectionSubTab.HISTORY -> {
                item {
                    GaliDisawarScoreboardRow(latestGali = latestGali, latestDisawar = latestDisawar)
                }
                item {
                    GameEntryStatsCard(entries = myEntries, title = "Your Gali / Disawar Stats")
                }
                if (settledRounds.isNotEmpty()) {
                    item { Text("Declared Gali / Disawar Chart", style = MaterialTheme.typography.titleMedium) }
                    items(settledRounds.take(15), key = { it.id }) { r ->
                        ObsidianCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text("${r.resolvedMarket()} • ${r.title}", style = MaterialTheme.typography.titleSmall)
                                    Text("Slot: ${r.periodCode}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                }
                                StatusPill("Jodi: ${r.winningOutcome}", GoldHighlight, AmberContainer)
                            }
                        }
                    }
                }
                if (myEntries.isEmpty()) {
                    item {
                        InfoNoticeBanner("You haven't placed any Gali / Disawar Jodi entries yet. Pick a 00–99 Jodi in Play tab!")
                    }
                } else {
                    item { Text("Your Jodi Tickets (${myEntries.size})", style = MaterialTheme.typography.titleMedium) }
                    items(myEntries, key = { it.id }) { e ->
                        GameTicketHistoryCard(e)
                    }
                }
            }

            GameSectionSubTab.RULES -> {
                item {
                    ObsidianCard(borderColor = GoldHighlight.copy(alpha = 0.5f)) {
                        Text("Gali / Disawar Jodi Payout Chart (90x)", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        Spacer(Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            PayoutMultiplierRow(
                                optionLabel = "₹10 on Exact Jodi (00–99)",
                                multiplierText = "90x",
                                exampleText = "Win ₹900 directly in Withdrawable Balance",
                                accent = EmeraldHighlight
                            )
                            PayoutMultiplierRow(
                                optionLabel = "₹50 on Exact Jodi (00–99)",
                                multiplierText = "90x",
                                exampleText = "Win ₹4,500 directly in Withdrawable Balance",
                                accent = GoldHighlight
                            )
                            PayoutMultiplierRow(
                                optionLabel = "₹100 on Exact Jodi (00–99)",
                                multiplierText = "90x",
                                exampleText = "Win ₹9,000 directly in Withdrawable Balance",
                                accent = AmberGold
                            )
                            PayoutMultiplierRow(
                                optionLabel = "₹500 on Exact Jodi (00–99)",
                                multiplierText = "90x",
                                exampleText = "Win ₹45,000 directly in Withdrawable Balance",
                                accent = RoyalPurpleBright
                            )
                        }
                    }
                }
                item {
                    RuleBulletCard(
                        title = "Official Gali & Disawar Market Rules",
                        bullets = listOf(
                            "Pick any 2-digit Jodi between 00 and 99 for GALI (23:30 IST), DISAWAR (05:00 IST), or custom Faridabad/Ghaziabad slots.",
                            "Exact Match Wins 90x: Only an exact 2-digit match to the declared winning Jodi qualifies for the 90x payout.",
                            "Multiple Tickets Allowed: You can place entries on multiple Jodi numbers in the same market slot before the countdown closes.",
                            "Settlement Mode: Admin settles each draw manually or via Auto Least-Payout fairness engine once the market closes.",
                            "Min Stake: ₹10 | Max Stake per ticket: ₹10,000 (up to 15% Bonus Cash accepted per entry)."
                        )
                    )
                }
            }
        }
    }
}

@Composable
private fun GaliDisawarScoreboardRow(latestGali: String, latestDisawar: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = SlateCard,
            border = BorderStroke(1.dp, GoldHighlight.copy(alpha = 0.5f)),
            modifier = Modifier.weight(1f)
        ) {
            Column(
                modifier = Modifier.padding(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("GALI LAST RESULT", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = latestGali,
                    style = TabularNumberStyle.copy(
                        fontSize = MaterialTheme.typography.headlineMedium.fontSize,
                        fontWeight = FontWeight.ExtraBold,
                        color = GoldHighlight
                    )
                )
            }
        }
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = SlateCard,
            border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.55f)),
            modifier = Modifier.weight(1f)
        ) {
            Column(
                modifier = Modifier.padding(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("DISAWAR LAST RESULT", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = latestDisawar,
                    style = TabularNumberStyle.copy(
                        fontSize = MaterialTheme.typography.headlineMedium.fontSize,
                        fontWeight = FontWeight.ExtraBold,
                        color = RoyalPurpleBright
                    )
                )
            }
        }
    }
}
