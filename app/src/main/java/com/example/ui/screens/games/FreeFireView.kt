package com.example.ui.screens.games

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.Tournament
import com.example.data.TournamentRegistration
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.components.CopyableChip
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
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun FreeFireView(
    user: UserProfile,
    viewModel: ArenoraViewModel
) {
    val tournaments by viewModel.tournaments.collectAsStateWithLifecycle()
    val registrations by viewModel.userRegistrations.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var subTab by remember { mutableStateOf(GameSectionSubTab.PLAY) }
    var filter by remember { mutableStateOf("ALL") }
    var joinTarget by remember { mutableStateOf<Tournament?>(null) }
    var ignInput by remember { mutableStateOf("") }
    var uidInput by remember { mutableStateOf("") }

    val regByTournament = remember(registrations) {
        registrations.associateBy { it.tournamentId }
    }
    val tourneyById = remember(tournaments) {
        tournaments.associateBy { it.id }
    }

    val filtered = remember(tournaments, filter, regByTournament) {
        when (filter) {
            "UPCOMING" -> tournaments.filter { it.status == "UPCOMING" }
            "LIVE" -> tournaments.filter { it.status == "LIVE" }
            "COMPLETED" -> tournaments.filter { it.status == "COMPLETED" }
            "MY" -> tournaments.filter { regByTournament.containsKey(it.id) }
            else -> tournaments
        }
    }

    joinTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { joinTarget = null },
            containerColor = SlateCard,
            title = { Text("Join ${target.title}", color = TextPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "${target.mode} • ${target.mapName} • Entry Fee: ${formatInr(target.entryFee)}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = GoldHighlight
                    )
                    OutlinedTextField(
                        value = ignInput,
                        onValueChange = { ignInput = it.take(40) },
                        label = { Text("Free Fire In-Game Name (IGN)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("ff_join_ign_input")
                    )
                    OutlinedTextField(
                        value = uidInput,
                        onValueChange = { uidInput = it.filter { ch -> ch.isDigit() }.take(20) },
                        label = { Text("Numeric Free Fire UID") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("ff_join_uid_input")
                    )
                    Text(
                        text = "Entry fee is deducted atomically from your wallet. Room ID & Password unlock here once released by Admin.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.joinTournament(target.id, ignInput, uidInput)
                        joinTarget = null
                    },
                    enabled = !isBusy,
                    modifier = Modifier.testTag("ff_confirm_join_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) {
                    Text("Confirm & Pay ${formatInr(target.entryFee)}", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { joinTarget = null }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Surface(
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.5f))
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Image(
                        painter = painterResource(id = R.drawable.img_esports_tournament),
                        contentDescription = "Free Fire Custom Rooms",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().height(126.dp)
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(126.dp)
                            .background(Brush.verticalGradient(listOf(Color.Transparent, ObsidianDeep.copy(alpha = 0.94f))))
                    )
                    Column(
                        modifier = Modifier.align(Alignment.BottomStart).padding(14.dp)
                    ) {
                        PulsingLiveBeacon("ESPORTS LOBBIES", GoldHighlight, ObsidianDeep.copy(alpha = 0.7f))
                        Spacer(Modifier.height(4.dp))
                        Text("FREE FIRE CUSTOM ROOMS", style = MaterialTheme.typography.titleLarge, color = GoldHighlight)
                        Text(
                            text = "Real INR prizes • Per-kill rewards • Fair-play monitored",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }
            }
        }

        item {
            GameSubTabBar(
                selected = subTab,
                onSelect = { subTab = it },
                playLabel = "Lobbies",
                historyLabel = "History (${registrations.size})",
                rulesLabel = "Rules & Payout",
                testPrefix = "ff"
            )
        }

        when (subTab) {
            GameSectionSubTab.PLAY -> {
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf("ALL" to "All", "UPCOMING" to "Upcoming", "LIVE" to "Live", "MY" to "My Matches", "COMPLETED" to "Results").forEach { (key, label) ->
                            FilterChip(
                                selected = filter == key,
                                onClick = { filter = key },
                                label = { Text(label) },
                                modifier = Modifier.testTag("ff_filter_${key.lowercase()}"),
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

                if (filtered.isEmpty()) {
                    item {
                        ObsidianCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.SportsEsports, contentDescription = null, tint = TextSecondary)
                                Spacer(Modifier.width(10.dp))
                                Text(
                                    text = "No tournaments in this category yet.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextSecondary
                                )
                            }
                        }
                    }
                } else {
                    items(filtered, key = { it.id }) { tourney ->
                        val reg = regByTournament[tourney.id]
                        val isRegistered = reg != null
                        val progress = if (tourney.maxSlots > 0) {
                            (tourney.filledSlots.toFloat() / tourney.maxSlots.toFloat()).coerceIn(0f, 1f)
                        } else 0f

                        val bannerBitmap = remember(tourney.bannerImageBase64) {
                            decodeBase64ToImageBitmap(tourney.bannerImageBase64)
                        }

                        ObsidianCard(
                            borderColor = if (isRegistered) EmeraldWin.copy(alpha = 0.5f) else SlateBorder
                        ) {
                            if (bannerBitmap != null) {
                                Image(
                                    bitmap = bannerBitmap,
                                    contentDescription = "${tourney.title} banner",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(132.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                )
                                Spacer(Modifier.height(10.dp))
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(tourney.title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                    Text(
                                        text = "${tourney.mode} • ${tourney.mapName} • ${tourney.startTimeLabel}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                }
                                StatusPill(
                                    text = tourney.status,
                                    color = when (tourney.status) {
                                        "LIVE" -> EmeraldHighlight
                                        "COMPLETED" -> SkyInfo
                                        "CANCELLED" -> CrimsonAlert
                                        else -> GoldHighlight
                                    },
                                    containerColor = when (tourney.status) {
                                        "LIVE" -> EmeraldContainer
                                        "COMPLETED" -> SlateElevated
                                        "CANCELLED" -> CrimsonContainer
                                        else -> AmberContainer
                                    }
                                )
                            }

                            Spacer(Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column {
                                    Text("Entry Fee", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                    Text(formatInr(tourney.entryFee), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold))
                                }
                                Column {
                                    Text("Prize Pool", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                    Text(formatInr(tourney.prizePool), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = EmeraldHighlight))
                                }
                                Column {
                                    Text("Per Kill", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                    Text(formatInr(tourney.perKillReward), style = TabularNumberStyle.copy(color = GoldHighlight))
                                }
                            }

                            Spacer(Modifier.height(10.dp))
                            LinearProgressIndicator(
                                progress = { progress },
                                modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)),
                                color = AmberGold,
                                trackColor = SlateElevated
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "${tourney.filledSlots} / ${tourney.maxSlots} players joined",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )

                            Spacer(Modifier.height(12.dp))
                            if (isRegistered && reg != null) {
                                RegisteredRoomPanel(tourney = tourney, reg = reg, onCopied = { viewModel.showToast(it) })
                            } else if (tourney.status == "UPCOMING" && tourney.filledSlots < tourney.maxSlots) {
                                Button(
                                    onClick = {
                                        ignInput = ""
                                        uidInput = ""
                                        joinTarget = tourney
                                    },
                                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("join_tourney_${tourney.id}"),
                                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                                ) {
                                    Icon(Icons.Default.Key, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Join Lobby (${formatInr(tourney.entryFee)})", fontWeight = FontWeight.Bold)
                                }
                            } else if (tourney.resultSummary.isNotBlank()) {
                                Text(
                                    text = "Result: ${tourney.resultSummary}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = SkyInfo
                                )
                            }
                        }
                    }
                }
            }

            GameSectionSubTab.HISTORY -> {
                val totalEntryPaid = registrations.sumOf { it.entryFeePaid }
                val totalWon = registrations.sumOf { it.prizeWon }
                val totalKills = registrations.sumOf { it.kills }

                item {
                    ObsidianCard(borderColor = GoldHighlight.copy(alpha = 0.5f)) {
                        Text("Your Free Fire Career Stats", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        Spacer(Modifier.height(8.dp))
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Column {
                                Text("Matches", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                Text("${registrations.size} ($totalKills Kills)", style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold))
                            }
                            Column {
                                Text("Entry Paid", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                Text(formatInr(totalEntryPaid), style = TabularNumberStyle.copy(color = AmberGold, fontWeight = FontWeight.Bold))
                            }
                            Column {
                                Text("Total Won", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                Text(formatInr(totalWon), style = TabularNumberStyle.copy(color = EmeraldHighlight, fontWeight = FontWeight.Bold))
                            }
                        }
                    }
                }

                if (registrations.isEmpty()) {
                    item {
                        InfoNoticeBanner("You haven't joined any Free Fire custom rooms yet. Browse Lobbies to register!")
                    }
                } else {
                    items(registrations, key = { it.id }) { reg ->
                        val tourney = tourneyById[reg.tournamentId]
                        ObsidianCard(borderColor = if (reg.prizeWon > 0) EmeraldWin.copy(alpha = 0.5f) else SlateBorder) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(tourney?.title ?: "Custom Match", style = MaterialTheme.typography.titleSmall)
                                    Text("IGN: ${reg.ign} (UID: ${reg.uid})", style = MaterialTheme.typography.bodySmall, color = GoldHighlight)
                                    Text(
                                        text = "Paid ${formatInr(reg.entryFeePaid)} • ${reg.kills} Kills • ${formatFirestoreTimestamp(reg.createdAt)}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TextSecondary
                                    )
                                }
                                StatusPill(
                                    text = if (reg.prizeWon > 0) "WON ${formatInr(reg.prizeWon)}" else (tourney?.status ?: "JOINED"),
                                    color = if (reg.prizeWon > 0) EmeraldHighlight else GoldHighlight,
                                    containerColor = if (reg.prizeWon > 0) EmeraldContainer else AmberContainer
                                )
                            }
                        }
                    }
                }
            }

            GameSectionSubTab.RULES -> {
                item {
                    ObsidianCard(borderColor = GoldHighlight.copy(alpha = 0.5f)) {
                        Text("Free Fire Custom Room Payout Structure", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        Spacer(Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            PayoutMultiplierRow(
                                optionLabel = "Booyah / Match Winner Prize Pool",
                                multiplierText = "Top Rank",
                                exampleText = "Credited directly to Winning Balance (e.g. ₹1,000 Pool in ₹50 Solo)",
                                accent = EmeraldHighlight
                            )
                            PayoutMultiplierRow(
                                optionLabel = "Per-Kill Elimination Reward",
                                multiplierText = "Per Kill",
                                exampleText = "Every confirmed elimination adds Per-Kill ₹ (e.g. ₹15 x 6 kills = ₹90)",
                                accent = GoldHighlight
                            )
                        }
                    }
                }
                item {
                    RuleBulletCard(
                        title = "Free Fire Fair-Play & Room Rules",
                        bullets = listOf(
                            "Register with your exact Free Fire IGN & numeric UID. Incorrect UID players may be kicked before match start.",
                            "Room ID & Password unlock automatically inside your Lobbies tab 10–15 minutes prior to start time.",
                            "Strictly NO emulators, hacks, third-party GFX/aim scripts, or cross-teaming in Solo/Duo.",
                            "Do not share Room ID/Password with non-registered players — violators forfeit prizes and face account ban.",
                            "Up to 15% of tournament entry fee can be paid from Bonus Cash."
                        )
                    )
                }
            }
        }
    }
}

@Composable
private fun RegisteredRoomPanel(
    tourney: Tournament,
    reg: TournamentRegistration,
    onCopied: (String) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = EmeraldContainer.copy(alpha = 0.25f),
        border = BorderStroke(1.dp, EmeraldWin.copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Verified, contentDescription = null, tint = EmeraldHighlight, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "Registered: ${reg.ign} (UID: ${reg.uid})",
                    style = MaterialTheme.typography.labelLarge,
                    color = EmeraldHighlight
                )
            }

            if (tourney.roomReleased && tourney.roomId.isNotBlank()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CopyableChip(
                        label = "Room ID",
                        value = tourney.roomId,
                        onCopied = onCopied,
                        modifier = Modifier.weight(1f)
                    )
                    CopyableChip(
                        label = "Password",
                        value = tourney.roomPassword.ifBlank { "No Pass" },
                        onCopied = onCopied,
                        modifier = Modifier.weight(1f)
                    )
                }
            } else {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = AmberGold, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Room ID & Password locked — Admin releases credentials before match start.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
            }

            if (tourney.status == "COMPLETED") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = GoldHighlight, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Your Result: ${reg.kills} kills • Won ${formatInr(reg.prizeWon)}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = GoldHighlight
                    )
                }
            }
        }
    }
}
