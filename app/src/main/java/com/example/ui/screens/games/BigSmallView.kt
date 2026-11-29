package com.example.ui.screens.games

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.LockClock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.GameEntry
import com.example.data.GameRound
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.WalletModeTab
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.formatInr
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CrimsonContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.ObsidianViolet
import com.example.ui.theme.RoyalPurple
import com.example.ui.theme.RoyalPurpleBright
import com.example.ui.theme.RoyalPurpleContainer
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
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

private val JadeColor = Color(0xFF10B981)
private val JadeBright = Color(0xFF34D399)
private val CyanBetColor = Color(0xFF06B6D4)
private val CyanBetBright = Color(0xFF38BDF8)
private val VioletBetColor = Color(0xFF9333EA)
private val VioletBetBright = Color(0xFFA855F7)
private val SmallBlueStart = Color(0xFF2563EB)
private val SmallBlueEnd = Color(0xFF38BDF8)

private enum class ArenaDuration(
    val shortLabel: String,
    val title: String,
    val periodMs: Long,
    val markets: Set<String>
) {
    MIN_1("1Min", "Arena 1Min", 60_000L, setOf("BS_1M")),
    MIN_3("3Min", "Arena 3Min", 180_000L, setOf("BS_3M", "BIG_SMALL")),
    MIN_5("5Min", "Arena 5Min", 300_000L, setOf("BS_5M")),
    MIN_10("10Min", "Arena 10Min", 600_000L, setOf("BS_10M"))
}

private enum class WinGoHistoryTab(val label: String) {
    GAME_HISTORY("Game history"),
    CHART("Chart"),
    MY_HISTORY("My history")
}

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

    var selectedDuration by remember { mutableStateOf(ArenaDuration.MIN_3) }
    var historyTab by remember { mutableStateOf(WinGoHistoryTab.GAME_HISTORY) }
    var historyPage by remember { mutableIntStateOf(1) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var lastSyncedBucketKey by remember { mutableStateOf("") }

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
            val bucketKey = "${nowMs / 60_000L}_${nowMs / 180_000L}_${nowMs / 300_000L}_${nowMs / 600_000L}"
            if (bucketKey != lastSyncedBucketKey) {
                lastSyncedBucketKey = bucketKey
                viewModel.ensureLiveRounds()
            }
            delay(1000L)
        }
    }

    val bsRounds = remember(rounds) { rounds.filter { it.gameType == "BIG_SMALL" } }
    val filteredRounds = remember(bsRounds, selectedDuration) {
        bsRounds.filter { r ->
            val mkt = r.market.ifBlank { "BIG_SMALL" }.uppercase()
            mkt in selectedDuration.markets
        }
    }
    val openRound = remember(filteredRounds, nowMs) {
        filteredRounds.firstOrNull { r ->
            r.status == "OPEN" && (r.endsAtMillis == 0L || r.endsAtMillis > nowMs)
        } ?: filteredRounds.firstOrNull { it.status == "OPEN" }
    }
    val settledRounds = remember(filteredRounds) {
        filteredRounds
            .filter { it.status == "SETTLED" }
            .sortedByDescending { it.endsAtMillis.takeIf { ts -> ts > 0L } ?: (it.createdAt?.seconds ?: 0L) * 1000L }
    }
    val allSettledBsRounds = remember(bsRounds) {
        bsRounds
            .filter { it.status == "SETTLED" }
            .sortedByDescending { it.endsAtMillis.takeIf { ts -> ts > 0L } ?: (it.createdAt?.seconds ?: 0L) * 1000L }
    }
    val displaySettled = if (settledRounds.isNotEmpty()) settledRounds else allSettledBsRounds
    val myEntries = remember(entries) { entries.filter { it.gameType == "BIG_SMALL" } }

    val dailyLimit = appConfig?.dailyBetLimit ?: 10000.0
    val totalWallet = user.depositBalance + user.winningBalance + user.bonusBalance

    val remainingSec = remember(openRound?.endsAtMillis, nowMs) {
        val ends = openRound?.endsAtMillis ?: 0L
        if (ends > 0L) ((ends - nowMs) / 1000L).coerceAtLeast(0L) else -1L
    }
    val isLast30Locked = remainingSec in 0L..30L

    LaunchedEffect(selectedDuration, displaySettled.size) {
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
        ?: "Fair-play encrypted results • Final 30s entry lock active • Real INR instant winnings credit"

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Curved Royal Indigo Header + Wallet Card
        item {
            ArenaWalletHeader(
                totalWallet = totalWallet,
                onRefresh = { viewModel.ensureLiveRounds() },
                onWithdraw = { viewModel.openWalletMode(WalletModeTab.WITHDRAW) },
                onDeposit = { viewModel.openWalletMode(WalletModeTab.DEPOSIT) }
            )
        }

        // 2. Announcement Speaker Bar + Detail / Rules button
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
                        color = Color.Transparent,
                        modifier = Modifier.height(34.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .background(
                                    Brush.horizontalGradient(listOf(RoyalPurple, VioletBetBright)),
                                    RoundedCornerShape(50)
                                )
                                .padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Detail",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = TextPrimary
                            )
                        }
                    }
                }
            }
        }

        // 3. 4 Timer Variant Selector Cards (1Min / 3Min / 5Min / 10Min)
        item {
            DurationSelectorStrip(
                selected = selectedDuration,
                onSelect = { dur ->
                    textToolbar.hide()
                    focusManager.clearFocus(force = true)
                    selectedDuration = dur
                    viewModel.ensureLiveRounds()
                }
            )
        }

        // 4. Perforated Ticket Countdown Card
        item {
            PerforatedTicketCard(
                durationTitle = selectedDuration.title,
                openRound = openRound,
                recentBalls = displaySettled.take(5),
                remainingSec = remainingSec,
                isLast30Locked = isLast30Locked,
                onHowToPlay = { showRulesDialog = true }
            )
        }

        // 5. Betting Board (Color Buttons, 0-9 Glossy Chips, Random + Multipliers, Split Big | Small)
        item {
            if (openRound == null) {
                Box(modifier = Modifier.padding(horizontal = 14.dp)) {
                    ObsidianCard(borderColor = RoyalPurpleBright.copy(alpha = 0.5f)) {
                        Text(
                            text = "Syncing ${selectedDuration.title} Period...",
                            style = MaterialTheme.typography.titleMedium,
                            color = GoldHighlight
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Tap below to fetch the active ${selectedDuration.shortLabel} round from Firestore.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = { viewModel.ensureLiveRounds() },
                            colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text("Load ${selectedDuration.shortLabel} Period", fontWeight = FontWeight.Bold)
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
                            // 3 Color Buttons: Jade | Violet | Cyan
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                ColorBetChipButton(
                                    label = "Jade",
                                    sub = "2x",
                                    gradient = listOf(Color(0xFF059669), JadeColor),
                                    shape = RoundedCornerShape(topEnd = 12.dp, bottomStart = 12.dp, topStart = 6.dp, bottomEnd = 6.dp),
                                    isSelected = selection == "JADE",
                                    enabled = !isLast30Locked,
                                    testTag = "bs_choice_jade",
                                    modifier = Modifier.weight(1f),
                                    onClick = { openBetFor("JADE") }
                                )
                                ColorBetChipButton(
                                    label = "Violet",
                                    sub = "4.5x",
                                    gradient = listOf(RoyalPurple, VioletBetBright),
                                    shape = RoundedCornerShape(8.dp),
                                    isSelected = selection == "VIOLET",
                                    enabled = !isLast30Locked,
                                    testTag = "bs_choice_violet",
                                    modifier = Modifier.weight(1f),
                                    onClick = { openBetFor("VIOLET") }
                                )
                                ColorBetChipButton(
                                    label = "Cyan",
                                    sub = "2x",
                                    gradient = listOf(Color(0xFF0284C7), CyanBetColor),
                                    shape = RoundedCornerShape(topStart = 12.dp, bottomEnd = 12.dp, topEnd = 6.dp, bottomStart = 6.dp),
                                    isSelected = selection == "CYAN",
                                    enabled = !isLast30Locked,
                                    testTag = "bs_choice_cyan",
                                    modifier = Modifier.weight(1f),
                                    onClick = { openBetFor("CYAN") }
                                )
                            }

                            // 2x5 Glossy Number Spheres 0..9 in recessed dark tray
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
                                                    label = "chip_scale_$digit"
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
                                                    CasinoNumberChip(
                                                        digit = digit,
                                                        selected = isSel,
                                                        size = 50.dp
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            // Random + Multiplier Strip (X1, X5, X10, X20, X50, X100)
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
                                        color = if (isSel) JadeColor else SlateElevated,
                                        border = BorderStroke(
                                            1.dp,
                                            if (isSel) JadeBright else SlateBorder
                                        ),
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

                            // Connected Split Big | Small Pill Button
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp)
                                    .clip(RoundedCornerShape(50))
                                    .border(
                                        1.dp,
                                        if (selection == "BIG" || selection == "SMALL") TextPrimary.copy(alpha = 0.5f) else SlateBorder,
                                        RoundedCornerShape(50)
                                    )
                            ) {
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .background(
                                            Brush.horizontalGradient(listOf(AmberGold, GoldHighlight))
                                        )
                                        .clickable(enabled = !isLast30Locked) { openBetFor("BIG") }
                                        .testTag("bs_choice_big"),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "Big",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                        color = ObsidianDeep
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .background(
                                            Brush.horizontalGradient(listOf(SmallBlueStart, SmallBlueEnd))
                                        )
                                        .clickable(enabled = !isLast30Locked) { openBetFor("SMALL") }
                                        .testTag("bs_choice_small"),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "Small",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                        color = TextPrimary
                                    )
                                }
                            }

                            // Quick active ticket summary button
                            val activeMult = payoutMultiplierForSelection(selection, openRound)
                            val quickStake = (baseUnit * multiplier).toDouble()
                            Surface(
                                onClick = { openBetFor(selection) },
                                enabled = !isLast30Locked && !isBusy,
                                shape = RoundedCornerShape(12.dp),
                                color = RoyalPurpleContainer.copy(alpha = 0.75f),
                                border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.6f)),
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
                                color = ObsidianDeep.copy(alpha = 0.82f),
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
                                        text = "Entries close during the last 30 seconds while round settlement prepares. Next ${selectedDuration.shortLabel} period opens at 00:00.",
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

        // 6. 3 Bottom Tabs: Game history | Chart | My history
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
                        color = Color.Transparent,
                        border = BorderStroke(1.dp, if (isSel) GoldHighlight else SlateBorder),
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .testTag("bs_tab_${tab.name.lowercase()}")
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    if (isSel) Brush.horizontalGradient(listOf(RoyalPurple, RoyalPurpleBright))
                                    else Brush.horizontalGradient(listOf(SlateCard, SlateCard))
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = tab.label,
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontWeight = if (isSel) FontWeight.ExtraBold else FontWeight.SemiBold
                                ),
                                color = if (isSel) TextPrimary else TextSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        // 7. Selected Bottom Tab Body
        when (historyTab) {
            WinGoHistoryTab.GAME_HISTORY -> {
                item {
                    val pageSize = 10
                    val totalPages = ((displaySettled.size + pageSize - 1) / pageSize).coerceAtLeast(1)
                    val safePage = historyPage.coerceIn(1, totalPages)
                    val pageRows = displaySettled.drop((safePage - 1) * pageSize).take(pageSize)

                    GameHistoryTableCard(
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
                    TrendChartCard(settledRounds = displaySettled.take(15))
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
                            InfoNoticeBanner("No Big / Small bets yet. Tap any Color, Digit, Big, or Small button above to place your first entry.")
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

    // Bet Confirmation Bottom Sheet
    if (showBetSheet && openRound != null) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showBetSheet = false },
            sheetState = sheetState,
            containerColor = SlateCard,
            contentColor = TextPrimary
        ) {
            BetPlacementSheetContent(
                durationTitle = selectedDuration.title,
                openRound = openRound,
                selection = selection,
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

    // How to Play & Payout Rules Dialog
    if (showRulesDialog) {
        AlertDialog(
            onDismissRequest = { showRulesDialog = false },
            containerColor = SlateCard,
            titleContentColor = GoldHighlight,
            textContentColor = TextPrimary,
            title = {
                Text("How to Play • Arenora Big / Small", fontWeight = FontWeight.ExtraBold)
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PayoutMultiplierRow("Exact Single Digit (0–9)", "9.0x", "₹100 wins ₹900", GoldHighlight)
                    PayoutMultiplierRow("Big (5–9) / Small (0–4)", "1.95x", "₹100 wins ₹195", CyanBetBright)
                    PayoutMultiplierRow("Jade (1,3,5,7,9) / Cyan (0,2,4,6,8)", "2.0x", "₹100 wins ₹200", JadeBright)
                    PayoutMultiplierRow("Violet (0 or 5)", "4.5x", "₹100 wins ₹450", VioletBetBright)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "• Choose 1Min, 3Min, 5Min, or 10Min arena periods.\n" +
                            "• Dual-color numbers: Digit 0 pays Cyan + Violet; Digit 5 pays Jade + Violet.\n" +
                            "• Final 30s Lock: Entries automatically lock during the last 30 seconds before draw.",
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
private fun ArenaWalletHeader(
    totalWallet: Double,
    onRefresh: () -> Unit,
    onWithdraw: () -> Unit,
    onDeposit: () -> Unit
) {
    Box(modifier = Modifier.fillMaxWidth()) {
        // Curved Royal Purple / Indigo top arc behind wallet card
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(145.dp)
        ) {
            val w = size.width
            val h = size.height
            val path = Path().apply {
                moveTo(0f, 0f)
                lineTo(w, 0f)
                lineTo(w, h * 0.72f)
                quadraticTo(w * 0.5f, h * 1.12f, 0f, h * 0.72f)
                close()
            }
            drawPath(
                path = path,
                brush = Brush.verticalGradient(
                    colors = listOf(RoyalPurpleContainer, Color(0xFF3E1968), ObsidianViolet)
                )
            )
        }

        // Raised Wallet Card
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = SlateCard,
            border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.4f)),
            shadowElevation = 8.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = formatInr(totalWallet, showDecimals = true),
                        style = TabularNumberStyle.copy(
                            fontSize = 24.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = TextPrimary
                        )
                    )
                    Spacer(Modifier.width(8.dp))
                    IconButton(
                        onClick = onRefresh,
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Sync Wallet & Rounds",
                            tint = GoldHighlight,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.AccountBalanceWallet,
                        contentDescription = null,
                        tint = GoldHighlight,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Wallet balance",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Button(
                        onClick = onWithdraw,
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AmberGold,
                            contentColor = ObsidianDeep
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("bs_wallet_withdraw")
                    ) {
                        Text("Withdraw", fontWeight = FontWeight.ExtraBold)
                    }
                    Button(
                        onClick = onDeposit,
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = RoyalPurpleBright,
                            contentColor = TextPrimary
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("bs_wallet_deposit")
                    ) {
                        Text("Deposit", fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
    }
}

@Composable
private fun DurationSelectorStrip(
    selected: ArenaDuration,
    onSelect: (ArenaDuration) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = SlateCard,
        border = BorderStroke(1.dp, SlateBorder),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ArenaDuration.entries.forEach { dur ->
                val isSel = selected == dur
                Surface(
                    onClick = { onSelect(dur) },
                    shape = RoundedCornerShape(12.dp),
                    color = Color.Transparent,
                    border = if (isSel) BorderStroke(1.dp, GoldHighlight.copy(alpha = 0.7f)) else null,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("bs_dur_${dur.name.lowercase()}")
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                if (isSel) Brush.verticalGradient(listOf(RoyalPurple, RoyalPurpleContainer))
                                else Brush.verticalGradient(listOf(Color.Transparent, Color.Transparent))
                            )
                            .padding(vertical = 10.dp, horizontal = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        StopwatchBadgeCanvas(active = isSel, modifier = Modifier.size(34.dp))
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Arena\n${dur.shortLabel}",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = if (isSel) FontWeight.ExtraBold else FontWeight.Medium,
                                lineHeight = 14.sp
                            ),
                            color = if (isSel) GoldHighlight else TextSecondary,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StopwatchBadgeCanvas(active: Boolean, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val r = size.minDimension / 2f
        val c = Offset(size.width / 2f, size.height / 2f)
        drawCircle(
            brush = Brush.radialGradient(
                colors = if (active) listOf(GoldHighlight, AmberGold) else listOf(SlateElevated, SlateBorder),
                center = c,
                radius = r
            ),
            radius = r,
            center = c
        )
        drawCircle(
            color = if (active) TextPrimary else TextMuted,
            radius = r * 0.76f,
            center = c,
            style = Stroke(width = 2.dp.toPx())
        )
        // Hands pointing to ~12 & ~2
        val handColor = if (active) ObsidianDeep else TextSecondary
        drawLine(
            color = handColor,
            start = c,
            end = Offset(c.x, c.y - r * 0.45f),
            strokeWidth = 2.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = handColor,
            start = c,
            end = Offset(c.x + r * 0.34f, c.y + r * 0.18f),
            strokeWidth = 2.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawCircle(color = handColor, radius = 2.2.dp.toPx(), center = c)
    }
}

@Composable
private fun PerforatedTicketCard(
    durationTitle: String,
    openRound: GameRound?,
    recentBalls: List<GameRound>,
    remainingSec: Long,
    isLast30Locked: Boolean,
    onHowToPlay: () -> Unit
) {
    val countdownStr = if (remainingSec >= 0L) {
        "%02d:%02d".format(remainingSec / 60L, remainingSec % 60L)
    } else "00:00"
    val d0 = countdownStr[0]
    val d1 = countdownStr[1]
    val d3 = countdownStr[3]
    val d4 = countdownStr[4]

    val topStartColor by animateColorAsState(
        targetValue = if (isLast30Locked) Color(0xFF5E1220) else RoyalPurple,
        animationSpec = tween(300),
        label = "ticket_grad"
    )
    val topEndColor by animateColorAsState(
        targetValue = if (isLast30Locked) Color(0xFF2D0A12) else RoyalPurpleContainer,
        animationSpec = tween(300),
        label = "ticket_grad_end"
    )

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
            .height(126.dp)
    ) {
        // Ticket background with semicircular top/bottom notches and center dashed divider
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val corner = 16.dp.toPx()
            val notchR = 10.dp.toPx()
            val midX = w * 0.50f

            drawRoundRect(
                brush = Brush.horizontalGradient(listOf(topStartColor, topEndColor)),
                cornerRadius = CornerRadius(corner, corner)
            )
            drawRoundRect(
                color = (if (isLast30Locked) CrimsonAlert else GoldHighlight).copy(alpha = 0.45f),
                cornerRadius = CornerRadius(corner, corner),
                style = Stroke(width = 1.dp.toPx())
            )
            // Top & bottom ticket bite notches
            drawCircle(color = ObsidianBg, radius = notchR, center = Offset(midX, 0f))
            drawCircle(color = ObsidianBg, radius = notchR, center = Offset(midX, h))
            // Dashed perforation line
            drawLine(
                color = ObsidianBg.copy(alpha = 0.65f),
                start = Offset(midX, notchR + 4.dp.toPx()),
                end = Offset(midX, h - notchR - 4.dp.toPx()),
                strokeWidth = 1.5.dp.toPx(),
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
            )
        }

        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Left: How to play pill + Mode Title + Last 5 spheres
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(end = 8.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    onClick = onHowToPlay,
                    shape = RoundedCornerShape(50),
                    color = ObsidianDeep.copy(alpha = 0.35f),
                    border = BorderStroke(1.dp, TextPrimary.copy(alpha = 0.7f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(34.dp)
                        .testTag("bs_how_to_play")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Description,
                            contentDescription = null,
                            tint = GoldHighlight,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = "How to play",
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = TextPrimary,
                            maxLines = 1
                        )
                    }
                }

                Text(
                    text = durationTitle,
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = TextPrimary.copy(alpha = 0.9f)
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (recentBalls.isEmpty()) {
                        repeat(5) { idx ->
                            CasinoNumberChip(digit = idx, selected = false, size = 25.dp, placeholderMode = true)
                        }
                    } else {
                        recentBalls.take(5).forEach { r ->
                            val d = parseOutcomeDigit(r.winningOutcome)
                            if (d != null) {
                                CasinoNumberChip(digit = d, selected = false, size = 25.dp)
                            } else {
                                val fallbackDigit = if (r.winningOutcome.uppercase() == "BIG") 8 else 2
                                CasinoNumberChip(digit = fallbackDigit, selected = false, size = 25.dp)
                            }
                        }
                    }
                }
            }

            // Right: Time remaining + Flip Clock Digit Tiles + Period Code
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 10.dp),
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = if (isLast30Locked) "BETTING LOCKED" else "Time remaining",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = if (isLast30Locked) CrimsonAlert else TextPrimary
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FlipDigitTile(d0, isLast30Locked)
                    FlipDigitTile(d1, isLast30Locked)
                    FlipColonTile(isLast30Locked)
                    FlipDigitTile(d3, isLast30Locked)
                    FlipDigitTile(d4, isLast30Locked)
                }

                Text(
                    text = openRound?.periodCode ?: "SYNCING...",
                    style = TabularNumberStyle.copy(
                        fontSize = 13.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = GoldHighlight
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun FlipDigitTile(ch: Char, isAlert: Boolean) {
    Surface(
        shape = RoundedCornerShape(5.dp),
        color = if (isAlert) CrimsonContainer else ObsidianDeep,
        border = BorderStroke(1.dp, if (isAlert) CrimsonAlert else SlateBorder),
        modifier = Modifier.size(width = 26.dp, height = 36.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = ch.toString(),
                style = TabularNumberStyle.copy(
                    fontSize = 19.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (isAlert) CrimsonAlert else GoldHighlight
                )
            )
            HorizontalDivider(
                color = SlateBorder.copy(alpha = 0.45f),
                modifier = Modifier.align(Alignment.Center)
            )
        }
    }
}

@Composable
private fun FlipColonTile(isAlert: Boolean) {
    Surface(
        shape = RoundedCornerShape(5.dp),
        color = if (isAlert) CrimsonContainer else ObsidianDeep,
        border = BorderStroke(1.dp, if (isAlert) CrimsonAlert else SlateBorder),
        modifier = Modifier.size(width = 14.dp, height = 36.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = ":",
                style = TabularNumberStyle.copy(
                    fontSize = 18.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (isAlert) CrimsonAlert else TextPrimary
                )
            )
        }
    }
}

@Composable
private fun ColorBetChipButton(
    label: String,
    sub: String,
    gradient: List<Color>,
    shape: RoundedCornerShape,
    isSelected: Boolean,
    enabled: Boolean,
    testTag: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        shape = shape,
        color = Color.Transparent,
        border = if (isSelected) BorderStroke(2.dp, GoldHighlight) else null,
        modifier = modifier
            .height(48.dp)
            .testTag(testTag)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.horizontalGradient(gradient)),
            contentAlignment = Alignment.Center
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold),
                    color = TextPrimary
                )
                Text(
                    text = sub,
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                    color = TextPrimary.copy(alpha = 0.85f)
                )
            }
        }
    }
}

@Composable
private fun CasinoNumberChip(
    digit: Int,
    selected: Boolean,
    size: Dp,
    placeholderMode: Boolean = false
) {
    val primaryColor = if (digit % 2 == 1) JadeColor else CyanBetColor
    val secondaryColor = when (digit) {
        0, 5 -> VioletBetColor
        else -> primaryColor
    }

    Box(
        modifier = Modifier.size(size),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val d = this.size.minDimension
            val r = d / 2f
            val c = Offset(this.size.width / 2f, this.size.height / 2f)

            if (placeholderMode) {
                drawCircle(color = SlateElevated, radius = r, center = c)
                drawCircle(
                    color = SlateBorder,
                    radius = r * 0.72f,
                    center = c,
                    style = Stroke(width = 1.5.dp.toPx())
                )
                return@Canvas
            }

            // Outer selection halo
            if (selected) {
                drawCircle(
                    color = GoldHighlight,
                    radius = r,
                    center = c,
                    style = Stroke(width = 2.5.dp.toPx())
                )
            }

            val chipR = if (selected) r * 0.9f else r * 0.96f
            // Top-left half vs Bottom-right half for split colors on 0 and 5
            if (primaryColor == secondaryColor) {
                drawCircle(color = primaryColor, radius = chipR, center = c)
            } else {
                val rect = Rect(c.x - chipR, c.y - chipR, c.x + chipR, c.y + chipR)
                drawArc(
                    color = primaryColor,
                    startAngle = 135f,
                    sweepAngle = 180f,
                    useCenter = true,
                    topLeft = rect.topLeft,
                    size = rect.size
                )
                drawArc(
                    color = secondaryColor,
                    startAngle = 315f,
                    sweepAngle = 180f,
                    useCenter = true,
                    topLeft = rect.topLeft,
                    size = rect.size
                )
            }

            // Casino chip edge notches (white ticks around perimeter)
            val tickDist = chipR * 0.85f
            for (angleDeg in 0 until 360 step 45) {
                val rad = Math.toRadians(angleDeg.toDouble())
                val x = c.x + (tickDist * cos(rad)).toFloat()
                val y = c.y + (tickDist * sin(rad)).toFloat()
                drawCircle(
                    color = Color.White.copy(alpha = 0.65f),
                    radius = chipR * 0.09f,
                    center = Offset(x, y)
                )
            }

            // Glossy inner white disc
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFFFFFFFF), Color(0xFFE2E8F0)),
                    center = Offset(c.x - chipR * 0.15f, c.y - chipR * 0.15f),
                    radius = chipR * 0.72f
                ),
                radius = chipR * 0.66f,
                center = c
            )

            // Subtle inner colored border
            drawCircle(
                color = primaryColor.copy(alpha = 0.35f),
                radius = chipR * 0.66f,
                center = c,
                style = Stroke(width = 1.dp.toPx())
            )
        }

        if (!placeholderMode) {
            Text(
                text = digit.toString(),
                style = TabularNumberStyle.copy(
                    fontSize = if (size >= 40.dp) 18.sp else 12.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = primaryColor
                )
            )
        }
    }
}

@Composable
private fun GameHistoryTableCard(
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
                // Header strip
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Brush.horizontalGradient(listOf(RoyalPurple, RoyalPurpleContainer)))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Period", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, modifier = Modifier.weight(1.7f))
                    Text("Number", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, textAlign = TextAlign.Center, modifier = Modifier.weight(0.9f))
                    Text("Big Small", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, textAlign = TextAlign.Center, modifier = Modifier.weight(1.0f))
                    Text("Color", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, textAlign = TextAlign.Center, modifier = Modifier.weight(0.8f))
                }

                if (rows.isEmpty()) {
                    Text(
                        text = "No settled rounds yet for this arena timer.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        modifier = Modifier.padding(16.dp)
                    )
                } else {
                    rows.forEachIndexed { idx, r ->
                        val digit = parseOutcomeDigit(r.winningOutcome)
                        val isBig = if (digit != null) digit >= 5 else r.winningOutcome.uppercase() == "BIG"
                        val primaryDot = when {
                            digit != null -> if (digit % 2 == 1) JadeColor else CyanBetColor
                            r.winningOutcome.uppercase() == "JADE" -> JadeColor
                            r.winningOutcome.uppercase() == "CYAN" -> CyanBetColor
                            r.winningOutcome.uppercase() == "VIOLET" -> VioletBetBright
                            isBig -> GoldHighlight
                            else -> SmallBlueEnd
                        }
                        val hasVioletDot = (digit == 0 || digit == 5) || r.winningOutcome.uppercase() == "VIOLET"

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
                                modifier = Modifier.weight(1.7f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = digit?.toString() ?: r.winningOutcome.take(1),
                                style = TabularNumberStyle.copy(
                                    fontSize = 19.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = primaryDot
                                ),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.weight(0.9f)
                            )
                            Text(
                                text = if (isBig) "Big" else "Small",
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (isBig) GoldHighlight else CyanBetBright
                                ),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.weight(1.0f)
                            )
                            Row(
                                modifier = Modifier.weight(0.8f),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .background(primaryDot, CircleShape)
                                )
                                if (hasVioletDot && primaryDot != VioletBetBright) {
                                    Spacer(Modifier.width(4.dp))
                                    Box(
                                        modifier = Modifier
                                            .size(10.dp)
                                            .background(VioletBetBright, CircleShape)
                                    )
                                }
                            }
                        }
                        if (idx < rows.lastIndex) {
                            HorizontalDivider(color = SlateBorder.copy(alpha = 0.45f))
                        }
                    }
                }
            }
        }

        // Pagination footer < 1/N >
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                onClick = onPrev,
                enabled = currentPage > 1,
                shape = RoundedCornerShape(8.dp),
                color = if (currentPage > 1) RoyalPurple else SlateCard,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
                        contentDescription = "Previous page",
                        tint = if (currentPage > 1) TextPrimary else TextMuted
                    )
                }
            }
            Spacer(Modifier.width(20.dp))
            Text(
                text = "$currentPage / $totalPages",
                style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = TextPrimary)
            )
            Spacer(Modifier.width(20.dp))
            Surface(
                onClick = onNext,
                enabled = currentPage < totalPages,
                shape = RoundedCornerShape(8.dp),
                color = if (currentPage < totalPages) AmberGold else SlateCard,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                        contentDescription = "Next page",
                        tint = if (currentPage < totalPages) ObsidianDeep else TextMuted
                    )
                }
            }
        }
    }
}

@Composable
private fun TrendChartCard(settledRounds: List<GameRound>) {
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
            // Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Brush.horizontalGradient(listOf(RoyalPurple, RoyalPurpleContainer)))
                    .padding(horizontal = 10.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Period", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, modifier = Modifier.weight(1.25f))
                Text("Number (0–9 Trend)", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = TextPrimary, textAlign = TextAlign.Center, modifier = Modifier.weight(2.2f))
            }

            // Summary Stats Block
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
                Text(
                    text = "No settled rounds yet to plot the digit trend.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    modifier = Modifier.padding(16.dp)
                )
            } else {
                val digitsList = settledRounds.map { r ->
                    parseOutcomeDigit(r.winningOutcome) ?: if (r.winningOutcome.uppercase() == "BIG") 8 else 2
                }
                Box(modifier = Modifier.fillMaxWidth()) {
                    // Overlay connecting trend polyline on the right 65% column area
                    Canvas(
                        modifier = Modifier
                            .matchParentSize()
                            .padding(vertical = 18.dp)
                    ) {
                        if (digitsList.size >= 2) {
                            val rowH = size.height / (digitsList.size - 1).coerceAtLeast(1)
                            val gridLeft = size.width * 0.36f
                            val gridWidth = size.width * 0.54f
                            val stepX = gridWidth / 10f
                            val points = digitsList.mapIndexed { idx, d ->
                                Offset(
                                    x = gridLeft + stepX * d + stepX / 2f,
                                    y = idx * rowH
                                )
                            }
                            for (i in 0 until points.lastIndex) {
                                drawLine(
                                    color = RoyalPurpleBright.copy(alpha = 0.7f),
                                    start = points[i],
                                    end = points[i + 1],
                                    strokeWidth = 2.dp.toPx()
                                )
                            }
                        }
                    }

                    Column(modifier = Modifier.fillMaxWidth()) {
                        settledRounds.forEachIndexed { idx, r ->
                            val winDigit = digitsList[idx]
                            val isBig = winDigit >= 5
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = r.periodCode.takeLast(9),
                                    style = TabularNumberStyle.copy(fontSize = 11.sp, color = TextSecondary),
                                    modifier = Modifier.weight(0.36f),
                                    maxLines = 1
                                )
                                Row(
                                    modifier = Modifier.weight(0.54f),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    (0..9).forEach { d ->
                                        val isHit = d == winDigit
                                        val hitBg = when {
                                            d == 0 || d == 5 -> VioletBetBright
                                            d % 2 == 1 -> JadeColor
                                            else -> CyanBetColor
                                        }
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
                                                    color = if (isHit) TextPrimary else TextMuted
                                                )
                                            )
                                        }
                                    }
                                }
                                Box(
                                    modifier = Modifier
                                        .weight(0.10f)
                                        .padding(start = 4.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clip(CircleShape)
                                            .background(if (isBig) AmberGold else SmallBlueStart),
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
                            if (idx < settledRounds.lastIndex) {
                                HorizontalDivider(color = SlateBorder.copy(alpha = 0.35f))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChartStatRow(label: String, values: List<String>) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = TextSecondary,
            modifier = Modifier.weight(0.36f)
        )
        Row(
            modifier = Modifier.weight(0.64f),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            values.forEach { v ->
                Text(
                    text = v,
                    style = TabularNumberStyle.copy(fontSize = 10.sp, color = TextPrimary),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun BetPlacementSheetContent(
    durationTitle: String,
    openRound: GameRound,
    selection: String,
    baseUnit: Int,
    multiplier: Int,
    totalWallet: Double,
    dailyLimit: Double,
    isBusy: Boolean,
    isLast30Locked: Boolean,
    onSelectBaseUnit: (Int) -> Unit,
    onSelectMultiplier: (Int) -> Unit,
    onDismiss: () -> Unit,
    onSubmit: (Double) -> Unit
) {
    var customQtyInput by remember(multiplier) { mutableStateOf(multiplier.toString()) }
    val activeQty = customQtyInput.toIntOrNull()?.coerceAtLeast(1) ?: multiplier
    val totalStake = (baseUnit * activeQty).toDouble()
    val effectiveMult = payoutMultiplierForSelection(selection, openRound)
    val potentialWin = totalStake * effectiveMult
    val maxAllowed = min(openRound.maxStake, dailyLimit)

    val headerGradient = when (selection.uppercase()) {
        "JADE" -> listOf(Color(0xFF059669), JadeColor)
        "VIOLET" -> listOf(RoyalPurple, VioletBetBright)
        "CYAN" -> listOf(Color(0xFF0284C7), CyanBetColor)
        "BIG" -> listOf(AmberGold, GoldHighlight)
        "SMALL" -> listOf(SmallBlueStart, SmallBlueEnd)
        else -> {
            val d = selection.toIntOrNull()
            when {
                d == 0 || d == 5 -> listOf(RoyalPurple, VioletBetBright)
                d != null && d % 2 == 1 -> listOf(Color(0xFF059669), JadeColor)
                else -> listOf(Color(0xFF0284C7), CyanBetColor)
            }
        }
    }
    val headerTextColor = if (selection.uppercase() == "BIG") ObsidianDeep else TextPrimary

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Colored Pick Banner
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = Color.Transparent,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Brush.horizontalGradient(headerGradient))
                    .padding(vertical = 12.dp, horizontal = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "$durationTitle • ${openRound.periodCode}",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                    color = headerTextColor
                )
                Spacer(Modifier.height(4.dp))
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = ObsidianDeep.copy(alpha = 0.2f)
                ) {
                    Text(
                        text = "Select  $selection  (${effectiveMult}x Payout)",
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                        color = headerTextColor,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                    )
                }
            }
        }

        // Balance Unit Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Unit Stake", style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                Text("Wallet: ${formatInr(totalWallet, true)}", style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(10, 50, 100, 500).forEach { unit ->
                    val isSel = baseUnit == unit
                    Surface(
                        onClick = { onSelectBaseUnit(unit) },
                        shape = RoundedCornerShape(8.dp),
                        color = if (isSel) AmberGold else SlateElevated,
                        border = BorderStroke(1.dp, if (isSel) GoldHighlight else SlateBorder),
                        modifier = Modifier.height(38.dp)
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "₹$unit",
                                style = TabularNumberStyle.copy(
                                    fontWeight = FontWeight.Bold,
                                    color = if (isSel) ObsidianDeep else TextPrimary
                                )
                            )
                        }
                    }
                }
            }
        }

        // Quantity Stepper
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Quantity", style = MaterialTheme.typography.titleSmall, color = TextPrimary)
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    onClick = {
                        val next = (activeQty - 1).coerceAtLeast(1)
                        customQtyInput = next.toString()
                        onSelectMultiplier(next)
                    },
                    shape = RoundedCornerShape(8.dp),
                    color = RoyalPurple,
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Remove, contentDescription = "Decrease quantity", tint = TextPrimary)
                    }
                }
                OutlinedTextField(
                    value = customQtyInput,
                    onValueChange = { raw ->
                        customQtyInput = raw.filter { it.isDigit() }.take(3)
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    textStyle = TabularNumberStyle.copy(textAlign = TextAlign.Center, color = TextPrimary),
                    modifier = Modifier.width(68.dp)
                )
                Surface(
                    onClick = {
                        val next = (activeQty + 1).coerceAtMost(500)
                        customQtyInput = next.toString()
                        onSelectMultiplier(next)
                    },
                    shape = RoundedCornerShape(8.dp),
                    color = RoyalPurple,
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Add, contentDescription = "Increase quantity", tint = TextPrimary)
                    }
                }
            }
        }

        // X1..X100 Preset Strip
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            listOf(1, 5, 10, 20, 50, 100).forEach { mult ->
                val isSel = activeQty == mult
                Surface(
                    onClick = {
                        customQtyInput = mult.toString()
                        onSelectMultiplier(mult)
                    },
                    shape = RoundedCornerShape(8.dp),
                    color = if (isSel) JadeColor else SlateElevated,
                    border = BorderStroke(1.dp, if (isSel) JadeBright else SlateBorder),
                    modifier = Modifier
                        .weight(1f)
                        .height(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = "X$mult",
                            style = TabularNumberStyle.copy(
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (isSel) ObsidianDeep else TextPrimary
                            )
                        )
                    }
                }
            }
        }

        // Potential payout summary
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = ObsidianDeep,
            border = BorderStroke(1.dp, SlateBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Potential Winning Credit", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                Text(
                    text = formatInr(potentialWin, showDecimals = true),
                    style = TabularNumberStyle.copy(fontWeight = FontWeight.ExtraBold, color = EmeraldHighlight)
                )
            }
        }

        if (totalStake < openRound.minStake || totalStake > maxAllowed) {
            Text(
                text = "Stake must be between ₹${openRound.minStake.toInt()} and ₹${maxAllowed.toInt()}.",
                style = MaterialTheme.typography.labelSmall,
                color = CrimsonAlert
            )
        }

        // Action Bar: Cancel | Total amount
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .weight(0.38f)
                    .height(50.dp),
                border = BorderStroke(1.dp, SlateBorder)
            ) {
                Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(16.dp), tint = TextSecondary)
                Spacer(Modifier.width(4.dp))
                Text("Cancel", color = TextSecondary)
            }
            Button(
                onClick = { onSubmit(totalStake) },
                enabled = !isBusy && !isLast30Locked && totalStake >= openRound.minStake && totalStake <= maxAllowed,
                colors = ButtonDefaults.buttonColors(
                    containerColor = AmberGold,
                    contentColor = ObsidianDeep
                ),
                modifier = Modifier
                    .weight(0.62f)
                    .height(50.dp)
                    .testTag("bs_sheet_confirm_btn")
            ) {
                Text(
                    text = "Total amount ${formatInr(totalStake)}",
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }
    }
}

private fun payoutMultiplierForSelection(selection: String, round: GameRound): Double {
    val clean = selection.trim().uppercase()
    return when {
        clean.length == 1 && clean[0].isDigit() -> round.singleNumberMultiplier
        clean == "VIOLET" -> 4.5
        clean == "JADE" || clean == "CYAN" -> 2.0
        else -> round.payoutMultiplier
    }
}

private fun parseOutcomeDigit(raw: String): Int? {
    val clean = raw.trim()
    return if (clean.length == 1 && clean[0].isDigit()) clean.toIntOrNull() else null
}
