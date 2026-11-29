package com.example.ui.screens.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.LeastPayoutEngine
import com.example.data.RoundPoolSummary
import com.example.data.Tournament
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.decodeBase64ToImageBitmap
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
import com.example.ui.theme.RoyalPurple
import com.example.ui.theme.RoyalPurpleBright
import com.example.ui.theme.RoyalPurpleContainer
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun AdminMatchesSection(viewModel: ArenoraViewModel) {
    val tournaments by viewModel.tournaments.collectAsStateWithLifecycle()
    val allRegs by viewModel.allRegistrations.collectAsStateWithLifecycle()
    val rounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val allEntries by viewModel.allGameEntries.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    // Create Tournament state
    var tTitle by remember { mutableStateOf("") }
    var tMode by remember { mutableStateOf("SOLO") }
    var tMap by remember { mutableStateOf("Bermuda") }
    var tEntry by remember { mutableStateOf("50") }
    var tPrize by remember { mutableStateOf("1000") }
    var tKill by remember { mutableStateOf("15") }
    var tSlots by remember { mutableStateOf("48") }
    var tTime by remember { mutableStateOf("Tonight 9:00 PM") }

    // Create Mini-Game Round state
    var rType by remember { mutableStateOf("BIG_SMALL") }
    var rMarket by remember { mutableStateOf("BIG_SMALL") }
    var rTitle by remember { mutableStateOf("Big / Small 3-Min Arena") }
    var rPeriod by remember { mutableStateOf("") }
    var rMult by remember { mutableStateOf("1.95") }

    // Prize distribution modal
    var prizeTourney by remember { mutableStateOf<Tournament?>(null) }

    prizeTourney?.let { t ->
        val regs = allRegs.filter { it.tournamentId == t.id }
        var selectedRegId by remember(t.id) { mutableStateOf(regs.firstOrNull()?.id ?: "") }
        var killsInput by remember(t.id) { mutableStateOf("5") }
        var prizeInput by remember(t.id) { mutableStateOf(t.prizePool.toInt().toString()) }
        var summaryInput by remember(t.id) { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { prizeTourney = null },
            containerColor = SlateCard,
            title = { Text("Distribute Prize: ${t.title}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (regs.isEmpty()) {
                        Text("No registered players yet.", color = TextSecondary)
                    } else {
                        regs.take(6).forEach { reg ->
                            FilterChip(
                                selected = selectedRegId == reg.id,
                                onClick = { selectedRegId = reg.id },
                                label = { Text("${reg.ign} (${reg.uid})") }
                            )
                        }
                        OutlinedTextField(
                            value = killsInput,
                            onValueChange = { killsInput = it.filter { c -> c.isDigit() } },
                            label = { Text("Kills") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = prizeInput,
                            onValueChange = { prizeInput = it.filter { c -> c.isDigit() } },
                            label = { Text("Prize Credit ₹") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = summaryInput,
                            onValueChange = { summaryInput = it.take(200) },
                            label = { Text("Result Summary") },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                if (regs.isNotEmpty()) {
                    Button(
                        onClick = {
                            viewModel.adminDistributePrize(
                                tournamentId = t.id,
                                registrationId = selectedRegId,
                                kills = killsInput.toLongOrNull() ?: 0L,
                                prizeAmount = prizeInput.toDoubleOrNull() ?: 0.0,
                                resultSummary = summaryInput
                            )
                            prizeTourney = null
                        },
                        enabled = !isBusy && selectedRegId.isNotBlank(),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) { Text("Credit Winner", fontWeight = FontWeight.Bold) }
                }
            },
            dismissButton = {
                TextButton(onClick = { prizeTourney = null }) { Text("Close") }
            }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                Text("Create Free Fire Tournament", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = tTitle, onValueChange = { tTitle = it.take(100) }, label = { Text("Tournament Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("SOLO", "DUO", "SQUAD").forEach { m ->
                        FilterChip(selected = tMode == m, onClick = { tMode = m }, label = { Text(m) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = tMap, onValueChange = { tMap = it.take(40) }, label = { Text("Map") }, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = tTime, onValueChange = { tTime = it.take(50) }, label = { Text("Start Time") }, modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = tEntry, onValueChange = { tEntry = it.filter { c -> c.isDigit() } }, label = { Text("Entry ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(value = tPrize, onValueChange = { tPrize = it.filter { c -> c.isDigit() } }, label = { Text("Prize ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(value = tKill, onValueChange = { tKill = it.filter { c -> c.isDigit() } }, label = { Text("Kill ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(value = tSlots, onValueChange = { tSlots = it.filter { c -> c.isDigit() } }, label = { Text("Slots") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminCreateTournament(
                            title = tTitle,
                            mode = tMode,
                            mapName = tMap,
                            entryFee = tEntry.toDoubleOrNull() ?: 0.0,
                            prizePool = tPrize.toDoubleOrNull() ?: 0.0,
                            perKillReward = tKill.toDoubleOrNull() ?: 0.0,
                            maxSlots = tSlots.toLongOrNull() ?: 48L,
                            startTimeLabel = tTime
                        )
                        tTitle = ""
                    },
                    enabled = !isBusy && tTitle.trim().length >= 3,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) { Text("Publish Tournament", fontWeight = FontWeight.Bold) }
            }
        }

        items(tournaments, key = { it.id }) { t ->
            var rId by remember(t.id, t.roomId) { mutableStateOf(t.roomId) }
            var rPass by remember(t.id, t.roomPassword) { mutableStateOf(t.roomPassword) }
            var released by remember(t.id, t.roomReleased) { mutableStateOf(t.roomReleased) }
            var status by remember(t.id, t.status) { mutableStateOf(t.status) }

            ObsidianCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text(t.title, style = MaterialTheme.typography.titleSmall)
                        Text("${t.mode} • ${t.filledSlots}/${t.maxSlots} joined", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    }
                    StatusPill(t.status, GoldHighlight, AmberContainer)
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = rId, onValueChange = { rId = it.take(40) }, label = { Text("Room ID") }, singleLine = true, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = rPass, onValueChange = { rPass = it.take(40) }, label = { Text("Password") }, singleLine = true, modifier = Modifier.weight(1f))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Reveal Room to Joined Players")
                    Switch(checked = released, onCheckedChange = { released = it })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("UPCOMING", "LIVE", "COMPLETED").forEach { st ->
                        FilterChip(selected = status == st, onClick = { status = st }, label = { Text(st) })
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { viewModel.adminUpdateTournamentRoom(t.id, rId, rPass, released, status) },
                        enabled = !isBusy,
                        modifier = Modifier.weight(1f).height(46.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) { Text("Save Room", fontWeight = FontWeight.Bold) }
                    OutlinedButton(
                        onClick = { prizeTourney = t },
                        modifier = Modifier.weight(1f).height(46.dp)
                    ) { Text("Pay Winner") }
                }
            }
        }

        // Mini-Game Rounds Control
        item {
            ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.5f)) {
                Text("Big / Small & Gali / Disawar Control", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(6.dp))
                OutlinedButton(
                    onClick = { viewModel.adminQuickOpenStandardRounds() },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) {
                    Text("Sync Live Big/Small + Gali & Disawar Slots", fontWeight = FontWeight.Bold, color = GoldHighlight)
                }
                Spacer(Modifier.height(10.dp))
                Text("Or Open Custom Market Slot", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(
                        Triple("BIG_SMALL", "BIG_SMALL", "Big / Small"),
                        Triple("NUMBER_DRAW", "GALI", "Gali"),
                        Triple("NUMBER_DRAW", "DISAWAR", "Disawar"),
                        Triple("NUMBER_DRAW", "FARIDABAD", "Faridabad")
                    ).forEach { (type, mkt, lbl) ->
                        FilterChip(
                            selected = rMarket == mkt,
                            onClick = {
                                rType = type
                                rMarket = mkt
                                rMult = if (type == "BIG_SMALL") "1.95" else "90.0"
                                rTitle = when (mkt) {
                                    "BIG_SMALL" -> "Big / Small 3-Min Arena"
                                    "GALI" -> "Gali Super Jodi"
                                    "DISAWAR" -> "Disawar Royal Jodi"
                                    else -> "Faridabad Special Jodi"
                                }
                            },
                            label = { Text(lbl) }
                        )
                    }
                }
                OutlinedTextField(value = rTitle, onValueChange = { rTitle = it.take(80) }, label = { Text("Round Title") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = rPeriod, onValueChange = { rPeriod = it.take(40) }, label = { Text("Period / Slot Code") }, singleLine = true, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = rMult, onValueChange = { rMult = it }, label = { Text("Multiplier") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = {
                        viewModel.adminCreateGameRound(
                            gameType = rType,
                            title = rTitle,
                            periodCode = rPeriod,
                            multiplier = rMult.toDoubleOrNull() ?: if (rType == "BIG_SMALL") 1.95 else 90.0,
                            minStake = 10.0,
                            maxStake = 10000.0,
                            market = rMarket
                        )
                        rPeriod = ""
                    },
                    enabled = !isBusy && rTitle.trim().length >= 2 && rPeriod.trim().length >= 2,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) { Text("Open Custom Round", fontWeight = FontWeight.Bold) }
            }
        }

        items(rounds.filter { it.status == "OPEN" }, key = { it.id }) { round ->
            val roundEntries = remember(allEntries, round.id) {
                allEntries.filter { it.roundId == round.id && it.status == "OPEN" }
            }
            val poolSummary = remember(round.id, round.gameType, roundEntries) {
                LeastPayoutEngine.summarizeRoundPool(round.gameType, roundEntries)
            }
            val currentMode = round.settlementMode.ifBlank { "MANUAL" }
            var outcome by remember(round.id) {
                mutableStateOf(
                    if (round.gameType == "BIG_SMALL") poolSummary.leastPayoutOutcome else poolSummary.leastPayoutOutcome
                )
            }

            ObsidianCard(
                borderColor = if (currentMode == "AUTO") RoyalPurpleBright.copy(alpha = 0.7f) else AmberGold.copy(alpha = 0.45f)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(round.title, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                        Text(
                            text = "${round.periodCode} • ${round.market.ifBlank { round.gameType }}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                    StatusPill(
                        text = if (currentMode == "AUTO") "AUTO MODE" else "MANUAL MODE",
                        color = if (currentMode == "AUTO") RoyalPurpleBright else GoldHighlight,
                        containerColor = if (currentMode == "AUTO") RoyalPurpleContainer else AmberContainer
                    )
                }

                Spacer(Modifier.height(8.dp))

                // Settlement Mode Toggle (Manual vs Auto Least-Payout)
                Text("Settlement Mode", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = currentMode == "MANUAL",
                        onClick = { viewModel.adminSetRoundSettlementMode(round.id, "MANUAL") },
                        enabled = !isBusy,
                        leadingIcon = { Icon(Icons.Default.Gavel, contentDescription = null) },
                        label = { Text("Manual Pick") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AmberGold,
                            selectedLabelColor = ObsidianDeep,
                            containerColor = SlateElevated,
                            labelColor = TextSecondary
                        )
                    )
                    FilterChip(
                        selected = currentMode == "AUTO",
                        onClick = { viewModel.adminSetRoundSettlementMode(round.id, "AUTO") },
                        enabled = !isBusy,
                        leadingIcon = { Icon(Icons.Default.AutoAwesome, contentDescription = null) },
                        label = { Text("Auto (Least Payout)") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = RoyalPurpleBright,
                            selectedLabelColor = ObsidianDeep,
                            containerColor = SlateElevated,
                            labelColor = TextSecondary
                        )
                    )
                }

                Spacer(Modifier.height(10.dp))

                // Live Bet Pool Breakdown
                AdminRoundPoolCard(
                    gameType = round.gameType,
                    poolSummary = poolSummary,
                    selectedOutcome = outcome,
                    onSelectOutcome = { outcome = it }
                )

                Spacer(Modifier.height(10.dp))

                // 1-Tap Auto-Settle (Least Payout) Action
                Button(
                    onClick = { viewModel.adminAutoSettleLeastPayoutRound(round.id) },
                    enabled = !isBusy,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("admin_auto_settle_${round.id}"),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = RoyalPurpleBright,
                        contentColor = ObsidianDeep
                    )
                ) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Auto-Settle Least Payout (${poolSummary.leastPayoutOutcome} • Pay ${formatInr(poolSummary.leastPayoutAmount)})",
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Spacer(Modifier.height(10.dp))
                HorizontalDivider(color = SlateBorder)
                Spacer(Modifier.height(10.dp))

                OutlinedTextField(
                    value = outcome,
                    onValueChange = { outcome = it.uppercase().take(20) },
                    label = { Text(if (round.gameType == "BIG_SMALL") "Manual Outcome (0–9, BIG, or SMALL)" else "Manual Winning Jodi (00–99)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = {
                            outcome = if (round.gameType == "BIG_SMALL") {
                                kotlin.random.Random.nextInt(0, 10).toString()
                            } else {
                                kotlin.random.Random.nextInt(0, 100).toString().padStart(2, '0')
                            }
                        },
                        modifier = Modifier.height(48.dp)
                    ) {
                        Icon(Icons.Default.Casino, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Random")
                    }
                    Button(
                        onClick = { viewModel.adminSettleGameRound(round.id, outcome) },
                        enabled = !isBusy && outcome.isNotBlank(),
                        modifier = Modifier.weight(1f).height(48.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) { Text("Manual Settle & Credit", fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
}

@Composable
private fun AdminRoundPoolCard(
    gameType: String,
    poolSummary: RoundPoolSummary,
    selectedOutcome: String,
    onSelectOutcome: (String) -> Unit
) {
    Surface(
        color = SlateElevated.copy(alpha = 0.72f),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, SlateBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Live Bet Pool Breakdown", style = MaterialTheme.typography.labelLarge, color = GoldHighlight)
                Text(
                    text = "${poolSummary.totalTickets} Bets • ${formatInr(poolSummary.totalStake)}",
                    style = TabularNumberStyle.copy(color = EmeraldHighlight, fontWeight = FontWeight.Bold)
                )
            }

            Surface(
                color = EmeraldContainer.copy(alpha = 0.55f),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, EmeraldWin.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Suggested Least Payout:", style = MaterialTheme.typography.bodySmall, color = TextPrimary)
                    Text(
                        text = "#${poolSummary.leastPayoutOutcome} (Liability ${formatInr(poolSummary.leastPayoutAmount)})",
                        style = TabularNumberStyle.copy(color = EmeraldHighlight, fontWeight = FontWeight.Bold)
                    )
                }
            }

            if (gameType == "BIG_SMALL") {
                val bigStake = poolSummary.stakeBySelection["BIG"] ?: 0.0
                val bigCnt = poolSummary.ticketsBySelection["BIG"] ?: 0
                val smallStake = poolSummary.stakeBySelection["SMALL"] ?: 0.0
                val smallCnt = poolSummary.ticketsBySelection["SMALL"] ?: 0
                val jadeStake = poolSummary.stakeBySelection["JADE"] ?: 0.0
                val jadeCnt = poolSummary.ticketsBySelection["JADE"] ?: 0
                val violetStake = poolSummary.stakeBySelection["VIOLET"] ?: 0.0
                val violetCnt = poolSummary.ticketsBySelection["VIOLET"] ?: 0
                val cyanStake = poolSummary.stakeBySelection["CYAN"] ?: 0.0
                val cyanCnt = poolSummary.ticketsBySelection["CYAN"] ?: 0

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(
                        color = SlateCard,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.4f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(8.dp)) {
                            Text("BIG (5–9)", style = MaterialTheme.typography.labelMedium, color = GoldHighlight)
                            Text(formatInr(bigStake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
                            Text("$bigCnt ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                    }
                    Surface(
                        color = SlateCard,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.4f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(8.dp)) {
                            Text("SMALL (0–4)", style = MaterialTheme.typography.labelMedium, color = SkyInfo)
                            Text(formatInr(smallStake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
                            Text("$smallCnt ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Surface(
                        color = SlateCard,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, EmeraldWin.copy(alpha = 0.4f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(8.dp)) {
                            Text("JADE (Odd)", style = MaterialTheme.typography.labelSmall, color = EmeraldHighlight)
                            Text(formatInr(jadeStake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
                            Text("$jadeCnt ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                    }
                    Surface(
                        color = SlateCard,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.45f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(8.dp)) {
                            Text("VIOLET (0,5)", style = MaterialTheme.typography.labelSmall, color = RoyalPurpleBright)
                            Text(formatInr(violetStake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
                            Text("$violetCnt ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                    }
                    Surface(
                        color = SlateCard,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.4f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(8.dp)) {
                            Text("CYAN (Even)", style = MaterialTheme.typography.labelSmall, color = SkyInfo)
                            Text(formatInr(cyanStake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
                            Text("$cyanCnt ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                    }
                }

                Text("Tap a digit (0–9) to inspect liability or pre-fill manual result:", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                val minPay = poolSummary.outcomeLiabilities.minOfOrNull { it.totalPayoutLiability } ?: 0.0
                listOf((0..4).toList(), (5..9).toList()).forEach { rowDigits ->
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                        rowDigits.forEach { d ->
                            val item = poolSummary.outcomeLiabilities.find { it.outcome == d.toString() }
                            val isLowest = item != null && kotlin.math.abs(item.totalPayoutLiability - minPay) < 0.01
                            val isSelected = selectedOutcome == d.toString()
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        when {
                                            isSelected -> AmberGold.copy(alpha = 0.28f)
                                            isLowest -> EmeraldContainer.copy(alpha = 0.55f)
                                            else -> SlateCard
                                        }
                                    )
                                    .border(
                                        1.dp,
                                        when {
                                            isSelected -> GoldHighlight
                                            isLowest -> EmeraldWin
                                            else -> SlateBorder
                                        },
                                        RoundedCornerShape(10.dp)
                                    )
                                    .clickable { onSelectOutcome(d.toString()) }
                                    .padding(vertical = 6.dp, horizontal = 4.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(
                                        text = d.toString(),
                                        style = TabularNumberStyle.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            color = if (isLowest) EmeraldHighlight else TextPrimary
                                        )
                                    )
                                    Text(
                                        text = "₹${(item?.directStake ?: 0.0).toInt()}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = GoldHighlight,
                                        maxLines = 1
                                    )
                                    Text(
                                        text = "Pay ₹${(item?.totalPayoutLiability ?: 0.0).toInt()}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isLowest) EmeraldHighlight else TextSecondary,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
            } else {
                val activeJodis = poolSummary.outcomeLiabilities
                    .filter { it.directStake > 0.0 }
                    .sortedByDescending { it.totalPayoutLiability }

                if (activeJodis.isEmpty()) {
                    Text(
                        "No Jodi bets placed yet. Any 00–99 Jodi currently has ₹0 payout liability.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                } else {
                    Text(
                        "Active Jodi Bets (tap to pick) • ${100 - activeJodis.size} un-bet Jodis have ₹0 payout:",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    activeJodis.take(12).forEach { jodi ->
                        val isSelected = selectedOutcome == jodi.outcome
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (isSelected) AmberGold.copy(alpha = 0.2f) else SlateCard)
                                .border(1.dp, if (isSelected) GoldHighlight else SlateBorder, RoundedCornerShape(10.dp))
                                .clickable { onSelectOutcome(jodi.outcome) }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Jodi #${jodi.outcome} (${jodi.ticketCount} bet)",
                                style = TabularNumberStyle.copy(color = GoldHighlight, fontWeight = FontWeight.Bold)
                            )
                            Text(
                                text = "Staked ${formatInr(jodi.directStake)} → Pay ${formatInr(jodi.totalPayoutLiability)}",
                                style = TabularNumberStyle.copy(color = TextPrimary)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AdminUsersAndKycSection(viewModel: ArenoraViewModel) {
    val users by viewModel.allUsers.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var searchQuery by remember { mutableStateOf("") }
    var adjustTarget by remember { mutableStateOf<UserProfile?>(null) }

    val pendingKyc = users.filter { it.kycStatus == "PENDING" }
    val filteredUsers = remember(users, searchQuery) {
        if (searchQuery.isBlank()) users
        else users.filter {
            it.name.contains(searchQuery, true) || it.email.contains(searchQuery, true) || it.phone.contains(searchQuery, true)
        }
    }

    adjustTarget?.let { target ->
        var bucket by remember(target.userId) { mutableStateOf("DEPOSIT") }
        var deltaInput by remember(target.userId) { mutableStateOf("100") }
        var reason by remember(target.userId) { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { adjustTarget = null },
            containerColor = SlateCard,
            title = { Text("Adjust Wallet: ${target.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("DEPOSIT", "WINNING", "BONUS").forEach { b ->
                            FilterChip(selected = bucket == b, onClick = { bucket = b }, label = { Text(b) })
                        }
                    }
                    OutlinedTextField(
                        value = deltaInput,
                        onValueChange = { deltaInput = it },
                        label = { Text("Amount (use - for deduction)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it.take(150) },
                        label = { Text("Mandatory Audit Reason") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.adminAdjustWallet(
                            targetUserId = target.userId,
                            bucket = bucket,
                            deltaAmount = deltaInput.toDoubleOrNull() ?: 0.0,
                            reason = reason
                        )
                        adjustTarget = null
                    },
                    enabled = !isBusy && reason.trim().length >= 3 && (deltaInput.toDoubleOrNull() ?: 0.0) != 0.0
                ) { Text("Apply Adjustment") }
            },
            dismissButton = {
                TextButton(onClick = { adjustTarget = null }) { Text("Cancel") }
            }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Text("Pending KYC Verification (${pendingKyc.size})", style = MaterialTheme.typography.titleMedium) }
        if (pendingKyc.isEmpty()) {
            item { InfoNoticeBanner("No pending KYC submissions.") }
        } else {
            items(pendingKyc, key = { "kyc_${it.userId}" }) { u ->
                val img = remember(u.kycImageBase64) { decodeBase64ToImageBitmap(u.kycImageBase64) }
                ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                    Text("${u.name} (${u.email})", style = MaterialTheme.typography.titleSmall)
                    Text("PAN: ${u.kycPanNumber} | Govt ID: ${u.kycGovIdNumber}", style = MaterialTheme.typography.bodySmall, color = GoldHighlight)
                    if (img != null) {
                        Spacer(Modifier.height(8.dp))
                        Image(
                            bitmap = img,
                            contentDescription = "KYC document photo",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(10.dp))
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { viewModel.adminReviewKyc(u.userId, approve = true) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(46.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) { Text("Verify KYC", fontWeight = FontWeight.Bold) }
                        Button(
                            onClick = { viewModel.adminReviewKyc(u.userId, approve = false) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(46.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) { Text("Reject", fontWeight = FontWeight.Bold) }
                    }
                }
            }
        }

        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                label = { Text("Search Players (Name, Email, Phone)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        items(filteredUsers, key = { it.userId }) { u ->
            ObsidianCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(u.name, style = MaterialTheme.typography.titleSmall)
                        Text("${u.email} • ${u.phone}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        Text(
                            text = "Dep: ${formatInr(u.depositBalance)} | Win: ${formatInr(u.winningBalance)} | Bon: ${formatInr(u.bonusBalance)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = EmeraldHighlight
                        )
                    }
                    StatusPill(
                        text = u.accountStatus,
                        color = if (u.accountStatus == "BANNED") CrimsonAlert else EmeraldHighlight,
                        containerColor = if (u.accountStatus == "BANNED") CrimsonContainer else EmeraldContainer
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = { adjustTarget = u },
                        modifier = Modifier.weight(1f).height(44.dp)
                    ) { Text("Adjust Wallet") }
                    Button(
                        onClick = { viewModel.adminToggleBanUser(u.userId, ban = u.accountStatus != "BANNED") },
                        enabled = !isBusy,
                        modifier = Modifier.weight(1f).height(44.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (u.accountStatus == "BANNED") EmeraldWin else CrimsonContainer,
                            contentColor = if (u.accountStatus == "BANNED") ObsidianDeep else CrimsonAlert
                        )
                    ) { Text(if (u.accountStatus == "BANNED") "Unban" else "Ban User") }
                }
            }
        }
    }
}

@Composable
fun AdminTicketsAndLogsSection(viewModel: ArenoraViewModel) {
    val tickets by viewModel.allTickets.collectAsStateWithLifecycle()
    val logs by viewModel.auditLogs.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Text("Support Tickets (${tickets.size})", style = MaterialTheme.typography.titleMedium) }
        if (tickets.isEmpty()) {
            item { InfoNoticeBanner("No support tickets raised yet.") }
        } else {
            items(tickets, key = { it.id }) { t ->
                var reply by remember(t.id, t.adminReply) { mutableStateOf(t.adminReply) }
                ObsidianCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("${t.userName} • ${t.category}", style = MaterialTheme.typography.titleSmall)
                        StatusPill(t.status, GoldHighlight, AmberContainer)
                    }
                    Text(t.subject, style = MaterialTheme.typography.bodyMedium, color = GoldHighlight)
                    Text(t.message, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = reply,
                        onValueChange = { reply = it.take(1500) },
                        label = { Text("Admin Reply") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { viewModel.adminReplyTicket(t.id, reply, closeTicket = false) },
                            enabled = !isBusy && reply.trim().isNotEmpty(),
                            modifier = Modifier.weight(1f).height(44.dp)
                        ) { Text("Send Reply") }
                        Button(
                            onClick = { viewModel.adminReplyTicket(t.id, reply, closeTicket = true) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) { Text("Close Ticket") }
                    }
                }
            }
        }

        item { Text("Admin Audit Logs (${logs.size})", style = MaterialTheme.typography.titleMedium) }
        items(logs, key = { it.id }) { log ->
            ObsidianCard {
                Text("${log.action} • ${formatFirestoreTimestamp(log.createdAt)}", style = MaterialTheme.typography.labelLarge, color = SkyInfo)
                Text(log.details, style = MaterialTheme.typography.bodySmall)
                Text("By: ${log.adminEmail} | Target: ${log.targetUserId}", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            }
        }
    }
}
