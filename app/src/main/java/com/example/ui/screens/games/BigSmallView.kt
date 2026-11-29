package com.example.ui.screens.games

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.material.icons.filled.LockClock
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
import androidx.compose.ui.draw.alpha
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

    var subTab by remember { mutableStateOf(GameSectionSubTab.PLAY) }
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

    val remainingSec = remember(openRound?.endsAtMillis, nowMs) {
        val ends = openRound?.endsAtMillis ?: 0L
        if (ends > 0L) ((ends - nowMs) / 1000L).coerceAtLeast(0L) else -1L
    }
    val isLast30Locked = remainingSec in 0L..30L

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            GameHeroBannerCard(
                title = "BIG / SMALL ARENA",
                subtitle = "3-Min Rounds • 1.95x Big/Small • 9x Exact Digit • Final 30s Lock",
                badgeText = if (isLast30Locked) "LOCKED • 30s" else "LIVE ARENA",
                badgeColor = if (isLast30Locked) CrimsonAlert else EmeraldHighlight,
                accentGradient = listOf(RoyalPurpleContainer, ObsidianViolet, SlateCard)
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
                playLabel = "Play Arena",
                historyLabel = "History (${myEntries.size})",
                rulesLabel = "Rules & Payout",
                testPrefix = "bs"
            )
        }

        when (subTab) {
            GameSectionSubTab.PLAY -> {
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

                        val countdownLabel = if (remainingSec >= 0L) {
                            "%02d:%02d".format(remainingSec / 60L, remainingSec % 60L)
                        } else "LIVE"
                        val timerTint by animateColorAsState(
                            targetValue = if (isLast30Locked) CrimsonAlert else GoldHighlight,
                            animationSpec = tween(250),
                            label = "timer_tint"
                        )

                        ObsidianCard(
                            borderColor = if (isLast30Locked) CrimsonAlert.copy(alpha = 0.75f) else GoldHighlight.copy(alpha = 0.55f)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(openRound.title, style = MaterialTheme.typography.titleLarge, color = TextPrimary)
                                    Text(
                                        text = "Period: ${openRound.periodCode} • Bal: ${formatInr(totalWallet)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = GoldHighlight
                                    )
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Surface(
                                        shape = RoundedCornerShape(50),
                                        color = if (isLast30Locked) CrimsonContainer else RoyalPurpleContainer,
                                        border = BorderStroke(1.dp, timerTint.copy(alpha = 0.7f))
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(
                                                imageVector = if (isLast30Locked) Icons.Default.LockClock else Icons.Default.Timer,
                                                contentDescription = "Countdown",
                                                tint = timerTint,
                                                modifier = Modifier.size(14.dp)
                                            )
                                            Spacer(Modifier.width(4.dp))
                                            Text(
                                                text = if (isLast30Locked) "LOCK $countdownLabel" else countdownLabel,
                                                style = TabularNumberStyle.copy(fontWeight = FontWeight.ExtraBold, color = timerTint)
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
                                    color = if (isLast30Locked) CrimsonAlert else AmberGold,
                                    trackColor = SlateElevated,
                                    modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp))
                                )
                            }

                            if (isLast30Locked) {
                                Spacer(Modifier.height(10.dp))
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = CrimsonContainer.copy(alpha = 0.85f),
                                    border = BorderStroke(1.dp, CrimsonAlert),
                                    modifier = Modifier.fillMaxWidth().testTag("bs_lock_banner")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.Default.LockClock, contentDescription = null, tint = CrimsonAlert, modifier = Modifier.size(20.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text(
                                            text = "Final 30 seconds! Betting is locked while results prepare. Next round opens at 00:00.",
                                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                            color = TextPrimary
                                        )
                                    }
                                }
                            }

                            Spacer(Modifier.height(14.dp))
                            Text("1. Pick Big or Small (${openRound.payoutMultiplier}x)", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                            Spacer(Modifier.height(6.dp))

                            Row(
                                modifier = Modifier.alpha(if (isLast30Locked) 0.45f else 1f),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                val bigSelected = selection == "BIG"
                                val bigScale by animateFloatAsState(if (bigSelected && !isLast30Locked) 1.02f else 1f, label = "big_scale")
                                Surface(
                                    onClick = { if (!isLast30Locked) selection = "BIG" },
                                    enabled = !isLast30Locked,
                                    modifier = Modifier.weight(1f).height(58.dp).scale(bigScale).testTag("bs_choice_big"),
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
                                val smallScale by animateFloatAsState(if (smallSelected && !isLast30Locked) 1.02f else 1f, label = "small_scale")
                                Surface(
                                    onClick = { if (!isLast30Locked) selection = "SMALL" },
                                    enabled = !isLast30Locked,
                                    modifier = Modifier.weight(1f).height(58.dp).scale(smallScale).testTag("bs_choice_small"),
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

                            Column(
                                modifier = Modifier.alpha(if (isLast30Locked) 0.45f else 1f),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                listOf(0..4, 5..9).forEach { range ->
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        range.forEach { digit ->
                                            val code = digit.toString()
                                            val isSel = selection == code
                                            val accent = if (digit >= 5) GoldHighlight else RoyalPurpleBright
                                            val orbScale by animateFloatAsState(if (isSel && !isLast30Locked) 1.08f else 1f, label = "orb_$digit")
                                            Surface(
                                                shape = CircleShape,
                                                color = if (isSel) accent else SlateElevated,
                                                border = BorderStroke(1.5.dp, if (isSel) TextPrimary else accent.copy(alpha = 0.55f)),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(46.dp)
                                                    .scale(orbScale)
                                                    .clip(CircleShape)
                                                    .clickable(enabled = !isLast30Locked) { selection = code }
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
                                        onClick = { if (!isLast30Locked) stakeInput = preset.toString() },
                                        enabled = !isLast30Locked,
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
                                enabled = !isLast30Locked,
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
                                        Text("Pick: $selection (${activeMultiplier}x)", style = MaterialTheme.typography.labelLarge, color = GoldHighlight)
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
                                    !isLast30Locked &&
                                    stake >= openRound.minStake &&
                                    stake <= minOf(openRound.maxStake, dailyLimit),
                                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("bs_place_entry_btn"),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (isLast30Locked) CrimsonContainer else EmeraldWin,
                                    contentColor = if (isLast30Locked) CrimsonAlert else ObsidianDeep
                                )
                            ) {
                                Icon(if (isLast30Locked) Icons.Default.LockClock else Icons.Default.Bolt, contentDescription = null)
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (isLast30Locked) "Betting Locked (Last 30s)" else "Play $selection • ${formatInr(stake)}",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }

                if (settledRounds.isNotEmpty()) {
                    item {
                        RecentBigSmallResultsStrip(settledRounds.take(12))
                    }
                }
            }

            GameSectionSubTab.HISTORY -> {
                item {
                    GameEntryStatsCard(entries = myEntries, title = "Your Big / Small Stats")
                }
                if (settledRounds.isNotEmpty()) {
                    item {
                        RecentBigSmallResultsStrip(settledRounds.take(20))
                    }
                }
                if (myEntries.isEmpty()) {
                    item {
                        InfoNoticeBanner("You haven't placed any Big / Small bets yet. Switch to Play Arena to enter the live 3-min period!")
                    }
                } else {
                    item { Text("Your Bet History (${myEntries.size})", style = MaterialTheme.typography.titleMedium) }
                    items(myEntries, key = { it.id }) { e ->
                        GameTicketHistoryCard(e)
                    }
                }
            }

            GameSectionSubTab.RULES -> {
                item {
                    ObsidianCard(borderColor = GoldHighlight.copy(alpha = 0.5f)) {
                        Text("Big / Small Payout Multiplier Chart", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        Spacer(Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            PayoutMultiplierRow(
                                optionLabel = "BIG (Winning Digit 5, 6, 7, 8, or 9)",
                                multiplierText = "1.95x",
                                exampleText = "Bet ₹100 -> Win ₹195 | Bet ₹500 -> Win ₹975",
                                accent = GoldHighlight
                            )
                            PayoutMultiplierRow(
                                optionLabel = "SMALL (Winning Digit 0, 1, 2, 3, or 4)",
                                multiplierText = "1.95x",
                                exampleText = "Bet ₹100 -> Win ₹195 | Bet ₹500 -> Win ₹975",
                                accent = RoyalPurpleBright
                            )
                            PayoutMultiplierRow(
                                optionLabel = "Exact Single Number (0 to 9)",
                                multiplierText = "9.0x",
                                exampleText = "Bet ₹100 -> Win ₹900 | Bet ₹500 -> Win ₹4,500",
                                accent = EmeraldHighlight
                            )
                        }
                    }
                }
                item {
                    RuleBulletCard(
                        title = "Official Big / Small Rules",
                        bullets = listOf(
                            "Each live round runs for 3 minutes (180 seconds) around the clock.",
                            "30-Second Final Lockout: Betting automatically locks during the last 30 seconds (00:30 to 00:00). You cannot place or modify entries inside the lock window.",
                            "If Admin declares an exact digit (e.g., 7), both Exact Digit '7' (9x) and 'BIG' (1.95x) tickets win!",
                            "Stakes deduct from Deposit/Winnings + up to 15% from Bonus Cash. All winnings credit directly to Withdrawable Winning Balance.",
                            "Min Stake: ₹10 | Max Stake per entry: ₹10,000 (subject to daily bet cap)."
                        )
                    )
                }
            }
        }
    }
}

@Composable
private fun RecentBigSmallResultsStrip(rounds: List<com.example.data.GameRound>) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Recent Period Results", style = MaterialTheme.typography.titleMedium)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(rounds, key = { "strip_${it.id}" }) { r ->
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
                            modifier = Modifier.size(34.dp).background(badgeColor, CircleShape),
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
