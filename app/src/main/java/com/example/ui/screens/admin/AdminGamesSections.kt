package com.example.ui.screens.admin

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Refresh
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.LeastPayoutEngine
import com.example.data.RoundPoolSummary
import com.example.data.Tournament
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.decodeBase64ToImageBitmap
import com.example.ui.components.encodeUriToBase64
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
import com.example.ui.theme.SkyHighlight
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

// Local Violet exclusively for Color Prediction's VIOLET option
private val ColorPredViolet = Color(0xFFA855F7)
private val ColorPredVioletContainer = Color(0xFF3B0764)

@Composable
fun AdminFreeFireSection(viewModel: ArenoraViewModel) {
    val context = LocalContext.current
    val tournaments by viewModel.tournaments.collectAsStateWithLifecycle()
    val allRegs by viewModel.allRegistrations.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var tTitle by remember { mutableStateOf("") }
    var tMode by remember { mutableStateOf("SOLO") }
    var tMap by remember { mutableStateOf("Bermuda") }
    var tEntry by remember { mutableStateOf("50") }
    var tPrize by remember { mutableStateOf("1000") }
    var tKill by remember { mutableStateOf("15") }
    var tSlots by remember { mutableStateOf("48") }
    var tTime by remember { mutableStateOf("Tonight 9:00 PM") }
    var tBannerBase64 by remember { mutableStateOf("") }

    var prizeTourney by remember { mutableStateOf<Tournament?>(null) }

    val bannerPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val encoded = encodeUriToBase64(context, uri)
            if (encoded != null) {
                tBannerBase64 = encoded
                viewModel.showToast("Tournament banner attached.")
            } else {
                viewModel.showToast("Banner image too large.", isError = true)
            }
        }
    }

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
                Text("Create Free Fire Tournament", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = tTitle,
                    onValueChange = { tTitle = it.take(100) },
                    label = { Text("Tournament Title") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_ff_title_input")
                )
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("SOLO", "DUO", "SQUAD").forEach { m ->
                        FilterChip(
                            selected = tMode == m,
                            onClick = { tMode = m },
                            label = { Text(m) },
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
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { bannerPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_ff_banner_picker")
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(if (tBannerBase64.isBlank()) "Attach Tournament Banner Image (Optional)" else "Banner Attached (Tap to change)")
                }
                val previewImg = remember(tBannerBase64) { decodeBase64ToImageBitmap(tBannerBase64) }
                if (previewImg != null) {
                    Spacer(Modifier.height(8.dp))
                    Image(
                        bitmap = previewImg,
                        contentDescription = "Tournament Banner Preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(10.dp))
                    )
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
                            startTimeLabel = tTime,
                            bannerImageBase64 = tBannerBase64
                        )
                        tTitle = ""
                        tBannerBase64 = ""
                    },
                    enabled = !isBusy && tTitle.trim().length >= 3,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_ff_publish_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) { Text("Publish Tournament", fontWeight = FontWeight.Bold) }
            }
        }

        if (tournaments.isEmpty()) {
            item { InfoNoticeBanner("No tournaments created yet.") }
        } else {
            items(tournaments, key = { it.id }) { t ->
                var rId by remember(t.id, t.roomId) { mutableStateOf(t.roomId) }
                var rPass by remember(t.id, t.roomPassword) { mutableStateOf(t.roomPassword) }
                var released by remember(t.id, t.roomReleased) { mutableStateOf(t.roomReleased) }
                var status by remember(t.id, t.status) { mutableStateOf(t.status) }
                val cardImg = remember(t.bannerImageBase64) { decodeBase64ToImageBitmap(t.bannerImageBase64) }

                ObsidianCard {
                    if (cardImg != null) {
                        Image(
                            bitmap = cardImg,
                            contentDescription = t.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxWidth().height(100.dp).clip(RoundedCornerShape(10.dp))
                        )
                        Spacer(Modifier.height(8.dp))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(Modifier.weight(1f)) {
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
        }
    }
}

@Composable
fun AdminGameRoundsSection(
    gameType: String,
    viewModel: ArenoraViewModel
) {
    val rounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val allEntries by viewModel.allGameEntries.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    val openRounds = remember(rounds, gameType) {
        rounds.filter { it.gameType == gameType && it.status == "OPEN" }
    }
    val settledRounds = remember(rounds, gameType) {
        rounds.filter { it.gameType == gameType && it.status == "SETTLED" }
    }

    var customMarket by remember(gameType) {
        mutableStateOf(
            when (gameType) {
                "BIG_SMALL" -> "BS_3M"
                "COLOR_PREDICTION" -> "CP_3M"
                else -> "GALI"
            }
        )
    }
    var customTitle by remember(gameType) {
        mutableStateOf(
            when (gameType) {
                "BIG_SMALL" -> "Big / Small 3-Min Auto"
                "COLOR_PREDICTION" -> "Color Prediction 3-Min Auto"
                else -> "Gali Super Jodi"
            }
        )
    }
    var customPeriod by remember(gameType) { mutableStateOf("") }
    var customMult by remember(gameType) {
        mutableStateOf(
            when (gameType) {
                "BIG_SMALL" -> "1.95"
                "COLOR_PREDICTION" -> "2.0"
                else -> "90.0"
            }
        )
    }

    val sectionTitle = when (gameType) {
        "BIG_SMALL" -> "Big / Small 3-Min Lobby Control"
        "COLOR_PREDICTION" -> "Color Prediction 3-Min Control"
        else -> "Gali / Disawar Jodi Control"
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.5f)) {
                Text(sectionTitle, style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (gameType == "NUMBER_DRAW") {
                        "Settle Gali / Disawar 00–99 Jodi manually or run Auto Least-Payout."
                    } else {
                        "Single 3-Min Lobby. Betting locks in last 30s and settles automatically at 00:00 via Least-Payout if no manual pick is set."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = { viewModel.adminQuickOpenStandardRounds() },
                    enabled = !isBusy,
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text("Sync Live Lobby Slot", fontWeight = FontWeight.Bold, color = GoldHighlight)
                }

                Spacer(Modifier.height(10.dp))
                if (gameType == "NUMBER_DRAW") {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("GALI" to "Gali", "DISAWAR" to "Disawar", "FARIDABAD" to "Faridabad", "GHAZIABAD" to "Ghaziabad").forEach { (mkt, lbl) ->
                            FilterChip(
                                selected = customMarket == mkt,
                                onClick = {
                                    customMarket = mkt
                                    customTitle = "$lbl Jodi Draw"
                                },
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
                }
                OutlinedTextField(
                    value = customTitle,
                    onValueChange = { customTitle = it.take(80) },
                    label = { Text("Round Title") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = customPeriod,
                        onValueChange = { customPeriod = it.take(40) },
                        label = { Text("Period Code") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = customMult,
                        onValueChange = { customMult = it },
                        label = { Text("Multiplier") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = {
                        viewModel.adminCreateGameRound(
                            gameType = gameType,
                            title = customTitle,
                            periodCode = customPeriod,
                            multiplier = customMult.toDoubleOrNull() ?: 1.95,
                            minStake = 10.0,
                            maxStake = 10000.0,
                            market = customMarket,
                            endsAtMillis = if (gameType == "NUMBER_DRAW") 0L else System.currentTimeMillis() + 180_000L
                        )
                        customPeriod = ""
                    },
                    enabled = !isBusy && customTitle.trim().length >= 2 && customPeriod.trim().length >= 2,
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) { Text("Open Custom Round", fontWeight = FontWeight.Bold) }
            }
        }

        if (openRounds.isEmpty()) {
            item { InfoNoticeBanner("No active $gameType round open right now. Tap Sync Live Lobby Slot above.") }
        } else {
            items(openRounds, key = { it.id }) { round ->
                val roundEntries = remember(allEntries, round.id) {
                    allEntries.filter { it.roundId == round.id && it.status == "OPEN" }
                }
                val poolSummary = remember(round.id, round.gameType, roundEntries) {
                    LeastPayoutEngine.summarizeRoundPool(round.gameType, roundEntries)
                }
                val currentMode = round.settlementMode.ifBlank { "AUTO" }
                var outcome by remember(round.id) { mutableStateOf(poolSummary.leastPayoutOutcome) }

                ObsidianCard(
                    borderColor = if (currentMode == "AUTO") EmeraldWin.copy(alpha = 0.65f) else AmberGold.copy(alpha = 0.55f)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(round.title, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                            Text("${round.periodCode} • ${round.market.ifBlank { round.gameType }}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                        StatusPill(
                            text = if (currentMode == "AUTO") "AUTO MODE" else "MANUAL MODE",
                            color = if (currentMode == "AUTO") EmeraldHighlight else GoldHighlight,
                            containerColor = if (currentMode == "AUTO") EmeraldContainer else AmberContainer
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    Text("Settlement Mode (Auto Least-Payout fallback always runs if left unset)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                    Spacer(Modifier.height(4.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = currentMode == "AUTO",
                            onClick = { viewModel.adminSetRoundSettlementMode(round.id, "AUTO") },
                            enabled = !isBusy,
                            leadingIcon = { Icon(Icons.Default.AutoAwesome, contentDescription = null) },
                            label = { Text("Auto (Least Payout)") },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldWin,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateElevated,
                                labelColor = TextSecondary
                            )
                        )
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
                    }

                    Spacer(Modifier.height(10.dp))
                    AdminRoundPoolCard(
                        gameType = round.gameType,
                        poolSummary = poolSummary,
                        selectedOutcome = outcome,
                        onSelectOutcome = { outcome = it }
                    )

                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { viewModel.adminAutoSettleLeastPayoutRound(round.id) },
                        enabled = !isBusy,
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_auto_settle_${round.id}"),
                        colors = ButtonDefaults.buttonColors(containerColor = SkyInfo, contentColor = ObsidianDeep)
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
                        label = {
                            Text(
                                when (round.gameType) {
                                    "BIG_SMALL" -> "Manual Digit / Side (0–9, BIG, or SMALL)"
                                    "COLOR_PREDICTION" -> "Manual Digit / Color (0–9, GREEN, RED, VIOLET)"
                                    else -> "Manual Winning Jodi (00–99)"
                                }
                            )
                        },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                outcome = if (round.gameType == "BIG_SMALL" || round.gameType == "COLOR_PREDICTION") {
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

        if (settledRounds.isNotEmpty()) {
            item { Text("Recent Settled Rounds (${settledRounds.size})", style = MaterialTheme.typography.titleMedium) }
            items(settledRounds.take(10), key = { "settled_${it.id}" }) { r ->
                ObsidianCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("${r.title} (${r.periodCode})", style = MaterialTheme.typography.titleSmall)
                            Text("Mode: ${r.settlementMode.ifBlank { "AUTO" }}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                        StatusPill("OUTCOME: ${r.winningOutcome}", EmeraldHighlight, EmeraldContainer)
                    }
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
                        text = "#${poolSummary.leastPayoutOutcome} (Pay ${formatInr(poolSummary.leastPayoutAmount)})",
                        style = TabularNumberStyle.copy(color = EmeraldHighlight, fontWeight = FontWeight.Bold)
                    )
                }
            }

            when (gameType) {
                "BIG_SMALL" -> {
                    val bigStake = poolSummary.stakeBySelection["BIG"] ?: 0.0
                    val bigCnt = poolSummary.ticketsBySelection["BIG"] ?: 0
                    val smallStake = poolSummary.stakeBySelection["SMALL"] ?: 0.0
                    val smallCnt = poolSummary.ticketsBySelection["SMALL"] ?: 0

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        PoolSideCard("BIG (5–9)", bigStake, bigCnt, GoldHighlight, AmberGold.copy(alpha = 0.45f), Modifier.weight(1f))
                        PoolSideCard("SMALL (0–4)", smallStake, smallCnt, SkyHighlight, SkyInfo.copy(alpha = 0.45f), Modifier.weight(1f))
                    }
                    AdminDigitGrid(poolSummary, selectedOutcome, onSelectOutcome)
                }

                "COLOR_PREDICTION" -> {
                    val greenStake = poolSummary.stakeBySelection["GREEN"] ?: 0.0
                    val greenCnt = poolSummary.ticketsBySelection["GREEN"] ?: 0
                    val violetStake = poolSummary.stakeBySelection["VIOLET"] ?: 0.0
                    val violetCnt = poolSummary.ticketsBySelection["VIOLET"] ?: 0
                    val redStake = poolSummary.stakeBySelection["RED"] ?: 0.0
                    val redCnt = poolSummary.ticketsBySelection["RED"] ?: 0

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        PoolSideCard("GREEN (1,3,5,7,9)", greenStake, greenCnt, EmeraldHighlight, EmeraldWin.copy(alpha = 0.5f), Modifier.weight(1f))
                        PoolSideCard("VIOLET (0,5)", violetStake, violetCnt, ColorPredViolet, ColorPredViolet.copy(alpha = 0.5f), Modifier.weight(1f))
                        PoolSideCard("RED (0,2,4,6,8)", redStake, redCnt, CrimsonAlert, CrimsonAlert.copy(alpha = 0.5f), Modifier.weight(1f))
                    }
                    AdminDigitGrid(poolSummary, selectedOutcome, onSelectOutcome)
                }

                else -> {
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
                                Text("Jodi #${jodi.outcome} (${jodi.ticketCount} bet)", style = TabularNumberStyle.copy(color = GoldHighlight, fontWeight = FontWeight.Bold))
                                Text("Staked ${formatInr(jodi.directStake)} → Pay ${formatInr(jodi.totalPayoutLiability)}", style = TabularNumberStyle.copy(color = TextPrimary))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PoolSideCard(
    title: String,
    stake: Double,
    count: Int,
    accent: Color,
    borderColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = SlateCard,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, borderColor),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(8.dp)) {
            Text(title, style = MaterialTheme.typography.labelSmall, color = accent, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(formatInr(stake), style = TabularNumberStyle.copy(color = TextPrimary, fontWeight = FontWeight.Bold))
            Text("$count ticket(s)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
        }
    }
}

@Composable
private fun AdminDigitGrid(
    poolSummary: RoundPoolSummary,
    selectedOutcome: String,
    onSelectOutcome: (String) -> Unit
) {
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
}
