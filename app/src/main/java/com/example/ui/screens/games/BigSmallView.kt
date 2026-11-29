package com.example.ui.screens.games

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.LockClock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.GameRound
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.WalletModeTab
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.formatInr
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CrimsonContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyHighlight
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

private val SmallBlueStart = Color(0xFF0284C7)
private val SmallBlueEnd = Color(0xFF38BDF8)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BigSmallView(
    user: UserProfile,
    viewModel: ArenoraViewModel
) {
    val rounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val entries by viewModel.userGameEntries.collectAsStateWithLifecycle()
    val announcements by viewModel.announcements.collectAsStateWithLifecycle()
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current
    val scope = rememberCoroutineScope()

    var historyTab by remember { mutableStateOf(WinGoHistoryTab.GAME_HISTORY) }
    var historyPage by remember { mutableIntStateOf(1) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var lastSyncedBucketKey by remember { mutableStateOf("") }
    var lastAutoSettledRoundId by remember { mutableStateOf("") }

    var selection by remember { mutableStateOf("BIG") }
    var multiplier by remember { mutableIntStateOf(1) }
    var baseUnit by remember { mutableIntStateOf(10) }
    var showBetSheet by remember { mutableStateOf(false) }
    var showRulesDialog by remember { mutableStateOf(false) }
    var randomHighlightDigit by remember { mutableStateOf<Int?>(null) }
    var isRandomizing by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        viewModel.ensureLiveRounds()
        while (true) {
            nowMs = System.currentTimeMillis()
            val bucketKey = "${nowMs / 180_000L}"
            if (bucketKey != lastSyncedBucketKey) {
                lastSyncedBucketKey = bucketKey
                viewModel.ensureLiveRounds()
            }
            delay(1000L)
        }
    }

    val bsRounds = remember(rounds) {
        rounds.filter { r ->
            r.gameType == "BIG_SMALL" &&
                (r.market.isBlank() || r.market.uppercase() in setOf("BS_3M", "BIG_SMALL"))
        }
    }
    val openRound = remember(bsRounds, nowMs) {
        bsRounds.firstOrNull { r ->
            r.status == "OPEN" && (r.endsAtMillis == 0L || r.endsAtMillis > nowMs)
        } ?: bsRounds.firstOrNull { it.status == "OPEN" }
    }
    val settledRounds = remember(bsRounds) {
        bsRounds
            .filter { it.status == "SETTLED" }
            .sortedByDescending { it.endsAtMillis.takeIf { ts -> ts > 0L } ?: (it.createdAt?.seconds ?: 0L) * 1000L }
    }
    val myEntries = remember(entries) { entries.filter { it.gameType == "BIG_SMALL" } }

    val dailyLimit = appConfig?.dailyBetLimit ?: 10000.0
    val totalWallet = user.depositBalance + user.winningBalance + user.bonusBalance

    val remainingSec = remember(openRound?.endsAtMillis, nowMs) {
        val ends = openRound?.endsAtMillis ?: 0L
        if (ends > 0L) ((ends - nowMs) / 1000L).coerceAtLeast(0L) else -1L
    }
    val isLast30Locked = remainingSec in 0L..30L

    LaunchedEffect(openRound?.id, remainingSec) {
        val round = openRound ?: return@LaunchedEffect
        if (round.endsAtMillis > 0L && remainingSec == 0L && lastAutoSettledRoundId != round.id) {
            lastAutoSettledRoundId = round.id
            viewModel.triggerAutoSettleExpired()
        }
    }

    LaunchedEffect(settledRounds.size) {
        historyPage = 1
    }

    LaunchedEffect(isLast30Locked) {
        if (isLast30Locked && showBetSheet) {
            showBetSheet = false
        }
    }

    fun openBetFor(pick: String) {
        if (isLast30Locked || openRound == null) return
        textToolbar.hide()
        focusManager.clearFocus(force = true)
        selection = pick
        showBetSheet = true
    }

    val activeAnnouncement = announcements.firstOrNull { it.active }?.message
        ?: "Big / Small 3-Min Lobby • Final 30s entry lock active • Automatic Least-Payout fairness"

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ArenaWalletHeader(
                totalWallet = totalWallet,
                accentGradient = listOf(Color(0xFF1E293B), Color(0xFF0F172A), ObsidianBg),
                onRefresh = { viewModel.ensureLiveRounds() },
                onWithdraw = { viewModel.openWalletMode(WalletModeTab.WITHDRAW) },
                onDeposit = { viewModel.openWalletMode(WalletModeTab.DEPOSIT) }
            )
        }

        item {
            Surface(
                shape = RoundedCornerShape(50),
                color = SlateCard,
                border = BorderStroke(1.dp, SlateBorder),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                        contentDescription = "Announcement",
                        tint = GoldHighlight,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = activeAnnouncement,
                        style = MaterialTheme.typography.bodySmall,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(Modifier.width(8.dp))
                    Surface(
                        onClick = { showRulesDialog = true },
                        shape = RoundedCornerShape(50),
                        color = AmberGold,
                        modifier = Modifier.height(34.dp)
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Rules",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = ObsidianDeep
                            )
                        }
                    }
                }
            }
        }

        // Single 3-Min Lobby Info Pill
        item {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = SlateCard,
                border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.55f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Big / Small • 3-Min Lobby", style = MaterialTheme.typography.titleSmall, color = GoldHighlight)
                        Text("Small (0–4) • Big (5–9) • Numbers 0–9", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    }
                    StatusPill("3 MIN AUTO", EmeraldHighlight, ObsidianDeep)
                }
            }
        }

        // Perforated Ticket Countdown Card
        item {
            PerforatedTicketCard(
                lobbyTitle = "Big / Small 3-Min",
                openRound = openRound,
                remainingSec = remainingSec,
                isLast30Locked = isLast30Locked,
                ticketGradient = listOf(Color(0xFF1E293B), Color(0xFF0F172A)),
                onHowToPlay = { showRulesDialog = true }
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val recent = settledRounds.take(5)
                    if (recent.isEmpty()) {
                        repeat(5) { idx ->
                            BigSmallNumberChip(digit = idx, selected = false, size = 25.dp, placeholderMode = true)
                        }
                    } else {
                        recent.forEach { r ->
                            val d = parseOutcomeDigit(r.winningOutcome)
                                ?: if (r.winningOutcome.uppercase() == "BIG") 8 else 2
                            BigSmallNumberChip(digit = d, selected = false, size = 25.dp)
                        }
                    }
                }
            }
        }

        // Betting Board: ONLY Big/Small + Numbers 0-9 (NO Color Bets)
        item {
            if (openRound == null) {
                Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                    ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                        Text("Syncing 3-Min Big / Small Period...", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                        Spacer(Modifier.height(6.dp))
                        Text("Tap below to load the active 3-Min round.", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = { viewModel.ensureLiveRounds() },
                            colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text("Load 3-Min Period", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = SlateCard,
                    border = BorderStroke(
                        1.dp,
                        if (isLast30Locked) CrimsonAlert.copy(alpha = 0.7f) else SlateBorder
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp)
                ) {
                    Box(modifier = Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .alpha(if (isLast30Locked) 0.45f else 1f)
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            // Connected Big | Small Header Cards
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(54.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .border(
                                        1.dp,
                                        if (selection == "BIG" || selection == "SMALL") GoldHighlight else SlateBorder,
                                        RoundedCornerShape(14.dp)
                                    )
                            ) {
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .background(Brush.horizontalGradient(listOf(AmberGold, GoldHighlight)))
                                        .clickable(enabled = !isLast30Locked) { openBetFor("BIG") }
                                        .testTag("bs_choice_big"),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            text = "BIG (5–9)",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                            color = ObsidianDeep
                                        )
                                        Text("1.95x", style = MaterialTheme.typography.labelSmall, color = ObsidianDeep)
                                    }
                                }
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .background(Brush.horizontalGradient(listOf(SmallBlueStart, SmallBlueEnd)))
                                        .clickable(enabled = !isLast30Locked) { openBetFor("SMALL") }
                                        .testTag("bs_choice_small"),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            text = "SMALL (0–4)",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                            color = TextPrimary
                                        )
                                        Text("1.95x", style = MaterialTheme.typography.labelSmall, color = TextPrimary.copy(alpha = 0.9f))
                                    }
                                }
                            }

                            // 2x5 Number Spheres 0..9 (0-4 Small Blue, 5-9 Big Gold)
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = ObsidianDeep,
                                border = BorderStroke(1.dp, SlateBorder.copy(alpha = 0.7f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier.padding(10.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text("0–4: Small (Blue)", style = MaterialTheme.typography.labelSmall, color = SkyHighlight)
                                        Text("Exact Digit: 9.0x", style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
                                        Text("5–9: Big (Gold)", style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
                                    }
                                    listOf(0..4, 5..9).forEach { rowDigits ->
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            rowDigits.forEach { digit ->
                                                val code = digit.toString()
                                                val isSel = selection == code || randomHighlightDigit == digit
                                                val scale by animateFloatAsState(
                                                    targetValue = if (isSel && !isLast30Locked) 1.07f else 1f,
                                                    label = "bs_chip_scale_$digit"
                                                )
                                                Box(
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .height(54.dp)
                                                        .scale(scale)
                                                        .clip(CircleShape)
                                                        .clickable(enabled = !isLast30Locked && !isRandomizing) {
                                                            openBetFor(code)
                                                        }
                                                        .testTag("bs_digit_$code"),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    BigSmallNumberChip(digit = digit, selected = isSel, size = 50.dp)
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            // Random + Multiplier Strip (X1..X100)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    onClick = {
                                        if (!isLast30Locked && !isRandomizing) {
                                            scope.launch {
                                                isRandomizing = true
                                                repeat(8) {
                                                    randomHighlightDigit = Random.nextInt(0, 10)
                                                    delay(65L)
                                                }
                                                val picked = Random.nextInt(0, 10)
                                                randomHighlightDigit = null
                                                isRandomizing = false
                                                openBetFor(picked.toString())
                                            }
                                        }
                                    },
                                    enabled = !isLast30Locked && !isRandomizing,
                                    shape = RoundedCornerShape(8.dp),
                                    color = ObsidianDeep,
                                    border = BorderStroke(1.dp, AmberGold),
                                    modifier = Modifier
                                        .height(40.dp)
                                        .testTag("bs_random_btn")
                                ) {
                                    Box(
                                        modifier = Modifier.padding(horizontal = 10.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = if (isRandomizing) "..." else "Random",
                                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                            color = GoldHighlight
                                        )
                                    }
                                }

                                listOf(1, 5, 10, 20, 50, 100).forEach { mult ->
                                    val isSel = multiplier == mult
                                    Surface(
                                        onClick = { if (!isLast30Locked) multiplier = mult },
                                        enabled = !isLast30Locked,
                                        shape = RoundedCornerShape(8.dp),
                                        color = if (isSel) EmeraldWin else SlateElevated,
                                        border = BorderStroke(1.dp, if (isSel) EmeraldHighlight else SlateBorder),
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(40.dp)
                                            .testTag("bs_mult_x$mult")
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Text(
                                                text = "X$mult",
                                                style = TabularNumberStyle.copy(
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = if (isSel) ObsidianDeep else TextSecondary
                                                ),
                                                maxLines = 1
                                            )
                                        }
                                    }
                                }
                            }

                            // Quick Bet Bar
                            val activeMult = bsMultiplierForSelection(selection, openRound)
                            val quickStake = (baseUnit * multiplier).toDouble()
                            Surface(
                                onClick = { openBetFor(selection) },
                                enabled = !isLast30Locked && !isBusy,
                                shape = RoundedCornerShape(12.dp),
                                color = SkyContainer,
                                border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.6f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                                    .testTag("bs_place_entry_btn")
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(horizontal = 14.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = if (isLast30Locked) Icons.Default.LockClock else Icons.Default.Bolt,
                                            contentDescription = null,
                                            tint = GoldHighlight,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(Modifier.width(6.dp))
                                        Text(
                                            text = "Pick: $selection (${activeMult}x) • X$multiplier",
                                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                            color = TextPrimary
                                        )
                                    }
                                    Text(
                                        text = "Bet ${formatInr(quickStake)} ->",
                                        style = TabularNumberStyle.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            color = EmeraldHighlight
                                        )
                                    )
                                }
                            }
                        }

                        if (isLast30Locked) {
                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                color = ObsidianDeep.copy(alpha = 0.85f),
                                border = BorderStroke(1.5.dp, CrimsonAlert),
                                modifier = Modifier
                                    .matchParentSize()
                                    .testTag("bs_lock_banner")
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(24.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.Center
                                ) {
                                    Surface(
                                        shape = CircleShape,
                                        color = CrimsonContainer,
                                        border = BorderStroke(2.dp, CrimsonAlert),
                                        modifier = Modifier.size(64.dp)
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(
                                                imageVector = Icons.Default.LockClock,
                                                contentDescription = "Locked",
                                                tint = CrimsonAlert,
                                                modifier = Modifier.size(34.dp)
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(12.dp))
                                    Text(
                                        text = "FINAL 30s — BETTING LOCKED",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                        color = CrimsonAlert
                                    )
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        text = "Auto settlement executes at 00:00 via Least-Payout (or Admin override). Next 3-Min period opens right after.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextPrimary,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Bottom Tabs: Game history | Chart | My history
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                WinGoHistoryTab.entries.forEach { tab ->
                    val isSel = historyTab == tab
                    Surface(
                        onClick = { historyTab = tab },
                        shape = RoundedCornerShape(10.dp),
                        color = if (isSel) AmberGold else SlateCard,
                        border = BorderStroke(1.dp, if (isSel) GoldHighlight else SlateBorder),
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .testTag("bs_tab_${tab.name.lowercase()}")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                text = tab.label,
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontWeight = if (isSel) FontWeight.ExtraBold else FontWeight.SemiBold
                                ),
                                color = if (isSel) ObsidianDeep else TextSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        when (historyTab) {
            WinGoHistoryTab.GAME_HISTORY -> {
                item {
                    val pageSize = 10
                    val totalPages = ((settledRounds.size + pageSize - 1) / pageSize).coerceAtLeast(1)
                    val safePage = historyPage.coerceIn(1, totalPages)
                    val pageRows = settledRounds.drop((safePage - 1) * pageSize).take(pageSize)

                    BsGameHistoryTable(
                        rows = pageRows,
                        currentPage = safePage,
                        totalPages = totalPages,
                        onPrev = { if (safePage > 1) historyPage = safePage - 1 },
                        onNext = { if (safePage < totalPages) historyPage = safePage + 1 }
                    )
                }
            }

            WinGoHistoryTab.CHART -> {
                item {
                    BsTrendChartCard(settledRounds = settledRounds.take(15))
                }
            }

            WinGoHistoryTab.MY_HISTORY -> {
                item {
                    Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                        GameEntryStatsCard(entries = myEntries, title = "Your Big / Small Stats")
                    }
                }
                if (myEntries.isEmpty()) {
                    item {
                        Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                            InfoNoticeBanner("No Big / Small bets yet. Pick BIG, SMALL, or any digit 0–9 above!")
                        }
                    }
                } else {
                    items(myEntries, key = { it.id }) { e ->
                        Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                            GameTicketHistoryCard(e)
                        }
                    }
                }
            }
        }
    }

    if (showBetSheet && openRound != null) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        val digitVal = selection.toIntOrNull()
        val isBigPick = selection == "BIG" || (digitVal != null && digitVal >= 5)
        val sheetGradient = if (isBigPick) {
            listOf(AmberGold, GoldHighlight)
        } else {
            listOf(SmallBlueStart, SmallBlueEnd)
        }
        ModalBottomSheet(
            onDismissRequest = { showBetSheet = false },
            sheetState = sheetState,
            containerColor = SlateCard,
            contentColor = TextPrimary
        ) {
            BetPlacementSheetContent(
                lobbyTitle = "Big / Small 3-Min",
                openRound = openRound,
                selection = selection,
                effectiveMult = bsMultiplierForSelection(selection, openRound),
                headerGradient = sheetGradient,
                headerTextColor = if (isBigPick) ObsidianDeep else TextPrimary,
                baseUnit = baseUnit,
                multiplier = multiplier,
                totalWallet = totalWallet,
                dailyLimit = dailyLimit,
                isBusy = isBusy,
                isLast30Locked = isLast30Locked,
                onSelectBaseUnit = { baseUnit = it },
                onSelectMultiplier = { multiplier = it },
                onDismiss = { showBetSheet = false },
                onSubmit = { totalStake ->
                    textToolbar.hide()
                    focusManager.clearFocus(force = true)
                    viewModel.placeGameEntry(openRound.id, selection, totalStake)
                    showBetSheet = false
                }
            )
        }
    }

    if (showRulesDialog) {
        AlertDialog(
            onDismissRequest = { showRulesDialog = false },
            containerColor = SlateCard,
            titleContentColor = GoldHighlight,
            textContentColor = TextPrimary,
            title = { Text("How to Play • Big / Small 3-Min", fontWeight = FontWeight.ExtraBold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PayoutMultiplierRow("Exact Single Number (0–9)", "9.0x", "₹100 wins ₹900", GoldHighlight)
                    PayoutMultiplierRow("BIG (5, 6, 7, 8, 9)", "1.95x", "₹100 wins ₹195", AmberGold)
                    PayoutMultiplierRow("SMALL (0, 1, 2, 3, 4)", "1.95x", "₹100 wins ₹195", SkyHighlight)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "• Single 3-Minute continuous lobby (no 1m/5m/10m clutter).\n" +
                            "• Final 30s Lock: Entries close 30 seconds before draw.\n" +
                            "• Auto Least-Payout: Rounds settle automatically at 00:00 even if Admin is offline.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = { showRulesDialog = false },
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) {
                    Text("Got It", fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun BigSmallNumberChip(
    digit: Int,
    selected: Boolean,
    size: Dp,
    placeholderMode: Boolean = false
) {
    val primaryColor = if (digit >= 5) AmberGold else SmallBlueStart
    Box(modifier = Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val d = this.size.minDimension
            val r = d / 2f
            val c = Offset(this.size.width / 2f, this.size.height / 2f)
            if (placeholderMode) {
                drawCircle(color = SlateElevated, radius = r, center = c)
                drawCircle(color = SlateBorder, radius = r * 0.72f, center = c, style = Stroke(width = 1.5.dp.toPx()))
                return@Canvas
            }
            if (selected) {
                drawCircle(color = GoldHighlight, radius = r, center = c, style = Stroke(width = 2.5.dp.toPx()))
            }
            val chipR = if (selected) r * 0.9f else r * 0.96f
            drawCircle(color = primaryColor, radius = chipR, center = c)

            val tickDist = chipR * 0.85f
            for (angleDeg in 0 until 360 step 45) {
                val rad = Math.toRadians(angleDeg.toDouble())
                val x = c.x + (tickDist * cos(rad)).toFloat()
                val y = c.y + (tickDist * sin(rad)).toFloat()
                drawCircle(color = Color.White.copy(alpha = 0.65f), radius = chipR * 0.09f, center = Offset(x, y))
            }

            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFFFFFFFF), Color(0xFFE2E8F0)),
                    center = Offset(c.x - chipR * 0.15f, c.y - chipR * 0.15f),
                    radius = chipR * 0.72f
                ),
                radius = chipR * 0.66f,
                center = c
            )
        }

        if (!placeholderMode) {
            Text(
                text = digit.toString(),
                style = TabularNumberStyle.copy(
                    fontSize = if (size >= 40.dp) 18.sp else 12.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (digit >= 5) Color(0xFFB45309) else SmallBlueStart
                )
            )
        }
    }
}

@Composable
private fun BsGameHistoryTable(
    rows: List<GameRound>,
    currentPage: Int,
    totalPages: Int,
    onPrev: () -> Unit,
    onNext: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = SlateCard,
            border = BorderStroke(1.dp, SlateBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SlateElevated)
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Period", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = GoldHighlight, modifier = Modifier.weight(1.8f))
                    Text("Number", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = GoldHighlight, textAlign = TextAlign.Center, modifier = Modifier.weight(1.0f))
                    Text("Result", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = GoldHighlight, textAlign = TextAlign.Center, modifier = Modifier.weight(1.2f))
                }

                if (rows.isEmpty()) {
                    Text(
                        text = "No settled Big / Small 3-Min rounds yet.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        modifier = Modifier.padding(16.dp)
                    )
                } else {
                    rows.forEachIndexed { idx, r ->
                        val digit = parseOutcomeDigit(r.winningOutcome)
                        val isBig = if (digit != null) digit >= 5 else r.winningOutcome.uppercase() == "BIG"
                        val accent = if (isBig) GoldHighlight else SkyHighlight

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(if (idx % 2 == 0) SlateCard else ObsidianDeep.copy(alpha = 0.4f))
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = r.periodCode,
                                style = TabularNumberStyle.copy(fontSize = 12.sp, color = TextPrimary),
                                modifier = Modifier.weight(1.8f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = digit?.toString() ?: if (isBig) "B" else "S",
                                style = TabularNumberStyle.copy(fontSize = 19.sp, fontWeight = FontWeight.ExtraBold, color = accent),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.weight(1.0f)
                            )
                            Box(modifier = Modifier.weight(1.2f), contentAlignment = Alignment.Center) {
                                StatusPill(
                                    text = if (isBig) "BIG" else "SMALL",
                                    color = accent,
                                    containerColor = if (isBig) Color(0xFF451A03) else SkyContainer
                                )
                            }
                        }
                        if (idx < rows.lastIndex) {
                            HorizontalDivider(color = SlateBorder.copy(alpha = 0.45f))
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                onClick = onPrev,
                enabled = currentPage > 1,
                shape = RoundedCornerShape(8.dp),
                color = if (currentPage > 1) SkyInfo else SlateCard,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = "Previous", tint = if (currentPage > 1) ObsidianDeep else TextMuted)
                }
            }
            Spacer(Modifier.width(20.dp))
            Text("$currentPage / $totalPages", style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = TextPrimary))
            Spacer(Modifier.width(20.dp))
            Surface(
                onClick = onNext,
                enabled = currentPage < totalPages,
                shape = RoundedCornerShape(8.dp),
                color = if (currentPage < totalPages) AmberGold else SlateCard,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = "Next", tint = if (currentPage < totalPages) ObsidianDeep else TextMuted)
                }
            }
        }
    }
}

@Composable
private fun BsTrendChartCard(settledRounds: List<GameRound>) {
    val freq = remember(settledRounds) {
        (0..9).map { d -> settledRounds.count { parseOutcomeDigit(it.winningOutcome) == d } }
    }
    val missing = remember(settledRounds) {
        (0..9).map { d ->
            val idx = settledRounds.indexOfFirst { parseOutcomeDigit(it.winningOutcome) == d }
            if (idx < 0) settledRounds.size else idx
        }
    }

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = SlateCard,
        border = BorderStroke(1.dp, SlateBorder),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SlateElevated)
                    .padding(horizontal = 10.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Period", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = GoldHighlight, modifier = Modifier.weight(1.25f))
                Text("Number (0–9 Trend)", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = GoldHighlight, textAlign = TextAlign.Center, modifier = Modifier.weight(2.2f))
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text("Statistic (last ${settledRounds.size} periods)", style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
                ChartStatRow("Frequency", freq.map { it.toString() })
                ChartStatRow("Missing", missing.map { it.toString() })
            }

            HorizontalDivider(color = SlateBorder)

            if (settledRounds.isEmpty()) {
                Text("No settled rounds yet to plot the digit trend.", style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.padding(16.dp))
            } else {
                val digitsList = settledRounds.map { r ->
                    parseOutcomeDigit(r.winningOutcome) ?: if (r.winningOutcome.uppercase() == "BIG") 8 else 2
                }
                Box(modifier = Modifier.fillMaxWidth()) {
                    Canvas(modifier = Modifier.matchParentSize().padding(vertical = 18.dp)) {
                        if (digitsList.size >= 2) {
                            val rowH = size.height / (digitsList.size - 1).coerceAtLeast(1)
                            val gridLeft = size.width * 0.36f
                            val gridWidth = size.width * 0.54f
                            val stepX = gridWidth / 10f
                            val points = digitsList.mapIndexed { idx, d ->
                                Offset(x = gridLeft + stepX * d + stepX / 2f, y = idx * rowH)
                            }
                            for (i in 0 until points.lastIndex) {
                                drawLine(color = AmberGold.copy(alpha = 0.7f), start = points[i], end = points[i + 1], strokeWidth = 2.dp.toPx())
                            }
                        }
                    }
                    Column(modifier = Modifier.fillMaxWidth()) {
                        settledRounds.forEachIndexed { idx, r ->
                            val winDigit = digitsList[idx]
                            val isBig = winDigit >= 5
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(r.periodCode.takeLast(9), style = TabularNumberStyle.copy(fontSize = 11.sp, color = TextSecondary), modifier = Modifier.weight(0.36f), maxLines = 1)
                                Row(
                                    modifier = Modifier.weight(0.54f),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    (0..9).forEach { d ->
                                        val isHit = d == winDigit
                                        val hitBg = if (d >= 5) AmberGold else SmallBlueStart
                                        Box(
                                            modifier = Modifier
                                                .size(17.dp)
                                                .clip(CircleShape)
                                                .background(if (isHit) hitBg else Color.Transparent)
                                                .border(
                                                    width = if (isHit) 0.dp else 0.7.dp,
                                                    color = if (isHit) Color.Transparent else SlateBorder.copy(alpha = 0.7f),
                                                    shape = CircleShape
                                                ),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = d.toString(),
                                                style = TabularNumberStyle.copy(
                                                    fontSize = 9.sp,
                                                    fontWeight = if (isHit) FontWeight.ExtraBold else FontWeight.Normal,
                                                    color = if (isHit) (if (d >= 5) ObsidianDeep else TextPrimary) else TextMuted
                                                )
                                            )
                                        }
                                    }
                                }
                                Box(modifier = Modifier.weight(0.10f).padding(start = 4.dp), contentAlignment = Alignment.Center) {
                                    Box(
                                        modifier = Modifier.size(20.dp).clip(CircleShape).background(if (isBig) AmberGold else SmallBlueStart),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = if (isBig) "B" else "S",
                                            style = TabularNumberStyle.copy(
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = if (isBig) ObsidianDeep else TextPrimary
                                            )
                                        )
                                    }
                                }
                            }
                            if (idx < settledRounds.lastIndex) HorizontalDivider(color = SlateBorder.copy(alpha = 0.35f))
                        }
                    }
                }
            }
        }
    }
}

private fun bsMultiplierForSelection(selection: String, round: GameRound): Double {
    val clean = selection.trim().uppercase()
    return if (clean.length == 1 && clean[0].isDigit()) round.singleNumberMultiplier else round.payoutMultiplier
}
