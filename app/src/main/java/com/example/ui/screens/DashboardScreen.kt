package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Numbers
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.GameModeTab
import com.example.ui.MainTab
import com.example.ui.WalletModeTab
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.decodeBase64ToImageBitmap
import com.example.ui.components.formatFirestoreTimestamp
import com.example.ui.components.formatInr
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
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

@Composable
fun DashboardScreen(
    user: UserProfile,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val announcements by viewModel.announcements.collectAsStateWithLifecycle()
    val tournaments by viewModel.tournaments.collectAsStateWithLifecycle()
    val gameRounds by viewModel.gameRounds.collectAsStateWithLifecycle()
    val transactions by viewModel.userTransactions.collectAsStateWithLifecycle()

    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            nowMs = System.currentTimeMillis()
            delay(1000L)
        }
    }

    val activeAnnouncements = announcements.filter { it.active }
    val liveAndUpcoming = tournaments.filter { it.status == "LIVE" || it.status == "UPCOMING" }
    val activeBs = remember(gameRounds, nowMs) {
        gameRounds.firstOrNull { it.gameType == "BIG_SMALL" && it.status == "OPEN" && (it.endsAtMillis == 0L || it.endsAtMillis > nowMs) }
            ?: gameRounds.firstOrNull { it.gameType == "BIG_SMALL" && it.status == "OPEN" }
    }
    val activeCp = remember(gameRounds, nowMs) {
        gameRounds.firstOrNull { it.gameType == "COLOR_PREDICTION" && it.status == "OPEN" && (it.endsAtMillis == 0L || it.endsAtMillis > nowMs) }
            ?: gameRounds.firstOrNull { it.gameType == "COLOR_PREDICTION" && it.status == "OPEN" }
    }
    val openDraws = remember(gameRounds) {
        gameRounds.filter { it.gameType == "NUMBER_DRAW" && it.status == "OPEN" }
    }
    val lastDraw = remember(gameRounds) {
        gameRounds.firstOrNull { it.gameType == "NUMBER_DRAW" && it.status == "SETTLED" }
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Active Admin Offer Banners & Announcements
        if (activeAnnouncements.isNotEmpty()) {
            items(activeAnnouncements.take(4), key = { it.id }) { ann ->
                val bannerImg = remember(ann.imageBase64) { decodeBase64ToImageBitmap(ann.imageBase64) }
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = SlateCard,
                    border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.6f))
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        if (bannerImg != null) {
                            Image(
                                bitmap = bannerImg,
                                contentDescription = ann.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxWidth().height(136.dp)
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(Icons.Default.Campaign, contentDescription = "Banner", tint = AmberGold)
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(ann.title, style = MaterialTheme.typography.titleSmall, color = GoldHighlight, modifier = Modifier.weight(1f))
                                    StatusPill(
                                        text = ann.bannerType.ifBlank { "OFFER" },
                                        color = GoldHighlight,
                                        containerColor = AmberContainer
                                    )
                                }
                                Spacer(Modifier.height(2.dp))
                                Text(ann.message, style = MaterialTheme.typography.bodySmall, color = TextPrimary)
                            }
                        }
                    }
                }
            }
        }

        // Real-Time Wallet Balance Hero Card
        item {
            val totalCash = user.depositBalance + user.winningBalance + user.bonusBalance
            ObsidianCard(
                containerColor = SlateCard,
                borderColor = EmeraldWin.copy(alpha = 0.45f)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("TOTAL INR BALANCE", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                        Text(
                            text = formatInr(totalCash, showDecimals = true),
                            style = TabularNumberStyle.copy(
                                fontSize = MaterialTheme.typography.headlineMedium.fontSize,
                                fontWeight = FontWeight.Bold,
                                color = EmeraldHighlight
                            )
                        )
                    }
                    StatusPill(
                        text = if (user.accountStatus == "BANNED") "BLOCKED" else "ACTIVE WALLET",
                        color = if (user.accountStatus == "BANNED") Color(0xFFEF4444) else EmeraldHighlight,
                        containerColor = if (user.accountStatus == "BANNED") Color(0xFF450A0A) else EmeraldContainer
                    )
                }

                Spacer(Modifier.height(14.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    WalletMiniPill("Deposit", user.depositBalance, SkyInfo, Modifier.weight(1f))
                    WalletMiniPill("Winnings", user.winningBalance, EmeraldWin, Modifier.weight(1f))
                    WalletMiniPill("Bonus", user.bonusBalance, AmberGold, Modifier.weight(1f))
                }

                Spacer(Modifier.height(14.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = { viewModel.openWalletMode(WalletModeTab.DEPOSIT) },
                        modifier = Modifier.weight(1f).height(48.dp).testTag("dash_deposit_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                    ) {
                        Icon(Icons.Default.AddCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Add Cash", fontWeight = FontWeight.Bold)
                    }
                    OutlinedButton(
                        onClick = { viewModel.openWalletMode(WalletModeTab.WITHDRAW) },
                        modifier = Modifier.weight(1f).height(48.dp).testTag("dash_withdraw_btn")
                    ) {
                        Icon(Icons.Default.ArrowDownward, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Withdraw", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Featured Free Fire Arena Banner
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { viewModel.openGameMode(GameModeTab.FREE_FIRE) }
                    .testTag("dash_ff_banner"),
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.55f))
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Image(
                        painter = painterResource(id = R.drawable.img_esports_tournament),
                        contentDescription = "Free Fire Custom Rooms",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().height(148.dp)
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(148.dp)
                            .background(
                                Brush.horizontalGradient(
                                    colors = listOf(ObsidianDeep.copy(alpha = 0.94f), ObsidianDeep.copy(alpha = 0.45f))
                                )
                            )
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.CenterStart)
                            .padding(16.dp)
                    ) {
                        StatusPill("CUSTOM ROOMS", GoldHighlight, AmberContainer)
                        Spacer(Modifier.height(6.dp))
                        Text("Free Fire Tournaments", style = MaterialTheme.typography.titleLarge, color = TextPrimary)
                        Text(
                            text = "${liveAndUpcoming.size} live / upcoming lobbies • Tap to join",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextSecondary
                        )
                    }
                }
            }
        }

        // Mini-Games Quick Entry Cards (Admin & Live Period synced)
        val showBigSmall = appConfig?.bigSmallEnabled ?: true
        val showColorPrediction = appConfig?.colorPredictionEnabled ?: true
        val showNumberDraw = appConfig?.numberDrawEnabled ?: true
        if (showBigSmall || showColorPrediction || showNumberDraw) {
            item {
                val bsTimerText = remember(activeBs, nowMs) {
                    val round = activeBs ?: return@remember "3-Min Auto • 1.95x / 9x"
                    if (round.endsAtMillis > 0L) {
                        val rem = ((round.endsAtMillis - nowMs) / 1000L).coerceAtLeast(0L)
                        "%02d:%02d • 1.95x / 9x".format(rem / 60L, rem % 60L)
                    } else {
                        "${round.periodCode} • LIVE"
                    }
                }
                val cpTimerText = remember(activeCp, nowMs) {
                    val round = activeCp ?: return@remember "3-Min Auto • 2x / 4.5x"
                    if (round.endsAtMillis > 0L) {
                        val rem = ((round.endsAtMillis - nowMs) / 1000L).coerceAtLeast(0L)
                        "%02d:%02d • Color Win".format(rem / 60L, rem % 60L)
                    } else {
                        "${round.periodCode} • LIVE"
                    }
                }
                val drawSubText = remember(openDraws, lastDraw) {
                    when {
                        lastDraw != null -> "Last ${lastDraw.market.ifBlank { "DRAW" }}: ${lastDraw.winningOutcome} • 90x"
                        openDraws.isNotEmpty() -> "${openDraws.size} open slots • 90x Jodi"
                        else -> "Gali & Disawar 00–99 • 90x Instant Win"
                    }
                }
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (showBigSmall || showColorPrediction) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (showBigSmall) {
                                ObsidianCard(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { viewModel.openGameMode(GameModeTab.BIG_SMALL) }
                                        .testTag("dash_big_small_card"),
                                    borderColor = SkyInfo.copy(alpha = 0.45f)
                                ) {
                                    Icon(Icons.Default.Casino, contentDescription = null, tint = SkyHighlight)
                                    Spacer(Modifier.height(6.dp))
                                    Text("Big / Small", style = MaterialTheme.typography.titleSmall)
                                    Text(bsTimerText, style = MaterialTheme.typography.bodySmall, color = GoldHighlight)
                                }
                            }
                            if (showColorPrediction) {
                                ObsidianCard(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { viewModel.openGameMode(GameModeTab.COLOR_PREDICTION) }
                                        .testTag("dash_color_win_card"),
                                    borderColor = EmeraldWin.copy(alpha = 0.45f)
                                ) {
                                    Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = EmeraldHighlight)
                                    Spacer(Modifier.height(6.dp))
                                    Text("Color Win", style = MaterialTheme.typography.titleSmall)
                                    Text(cpTimerText, style = MaterialTheme.typography.bodySmall, color = EmeraldHighlight)
                                }
                            }
                        }
                    }
                    if (showNumberDraw) {
                        ObsidianCard(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { viewModel.openGameMode(GameModeTab.NUMBER_DRAW) }
                                .testTag("dash_number_draw_card"),
                            borderColor = AmberGold.copy(alpha = 0.45f)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Numbers, contentDescription = null, tint = AmberGold)
                                    Spacer(Modifier.width(10.dp))
                                    Column {
                                        Text("Gali / Disawar Jodi", style = MaterialTheme.typography.titleSmall)
                                        Text(drawSubText, style = MaterialTheme.typography.bodySmall, color = GoldHighlight)
                                    }
                                }
                                StatusPill("90x", EmeraldHighlight, EmeraldContainer)
                            }
                        }
                    }
                }
            }
        }

        // Live & Upcoming Tournaments Section
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Live & Upcoming Lobbies", style = MaterialTheme.typography.titleMedium)
                Text(
                    text = "See all",
                    style = MaterialTheme.typography.labelLarge,
                    color = GoldHighlight,
                    modifier = Modifier.clickable { viewModel.openGameMode(GameModeTab.FREE_FIRE) }
                )
            }
        }

        if (liveAndUpcoming.isEmpty()) {
            item {
                ObsidianCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.SportsEsports, contentDescription = null, tint = TextSecondary)
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = "No tournaments scheduled right now. New Free Fire lobbies appear here once published by Admin.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            items(liveAndUpcoming.take(4), key = { it.id }) { tourney ->
                val bannerImg = remember(tourney.bannerImageBase64) {
                    decodeBase64ToImageBitmap(tourney.bannerImageBase64)
                }
                ObsidianCard(
                    modifier = Modifier.clickable { viewModel.openGameMode(GameModeTab.FREE_FIRE) }
                ) {
                    if (bannerImg != null) {
                        Image(
                            bitmap = bannerImg,
                            contentDescription = "${tourney.title} banner",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(110.dp)
                                .clip(RoundedCornerShape(10.dp))
                        )
                        Spacer(Modifier.height(8.dp))
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = tourney.title,
                                style = MaterialTheme.typography.titleSmall,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${tourney.mode} • ${tourney.mapName} • ${tourney.startTimeLabel}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                        StatusPill(
                            text = tourney.status,
                            color = if (tourney.status == "LIVE") EmeraldHighlight else GoldHighlight,
                            containerColor = if (tourney.status == "LIVE") EmeraldContainer else AmberContainer
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Entry: ${formatInr(tourney.entryFee)}",
                            style = TabularNumberStyle,
                            color = TextPrimary
                        )
                        Text(
                            text = "Prize: ${formatInr(tourney.prizePool)}",
                            style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold),
                            color = EmeraldHighlight
                        )
                        Text(
                            text = "${tourney.filledSlots}/${tourney.maxSlots} slots",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }
            }
        }

        // Recent Wallet Activity
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Recent Passbook Activity", style = MaterialTheme.typography.titleMedium)
                Text(
                    text = "Passbook",
                    style = MaterialTheme.typography.labelLarge,
                    color = GoldHighlight,
                    modifier = Modifier.clickable { viewModel.openWalletMode(WalletModeTab.PASSBOOK) }
                )
            }
        }

        if (transactions.isEmpty()) {
            item {
                InfoNoticeBanner("No wallet transactions yet. Use Add Cash to submit a manual UPI deposit.")
            }
        } else {
            items(transactions.take(5), key = { it.id }) { tx ->
                val isCredit = tx.type in listOf("DEPOSIT", "TOURNAMENT_WIN", "GAME_WIN", "WITHDRAWAL_REFUND", "REFERRAL_BONUS", "ADMIN_BONUS", "PROMO_BONUS")
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(tx.description, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = "${tx.walletBucket} • ${formatFirestoreTimestamp(tx.createdAt)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "${if (isCredit) "+" else "-"}${formatInr(tx.amount)}",
                            style = TabularNumberStyle.copy(
                                fontWeight = FontWeight.Bold,
                                color = if (isCredit) EmeraldHighlight else GoldHighlight
                            )
                        )
                    }
                }
            }
        }

        item {
            Spacer(Modifier.height(12.dp))
        }
    }
}

@Composable
private fun WalletMiniPill(
    label: String,
    amount: Double,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = SlateElevated,
        border = BorderStroke(1.dp, SlateBorder)
    ) {
        Column(modifier = Modifier.padding(10.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            Spacer(Modifier.height(2.dp))
            Text(
                text = formatInr(amount),
                style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = accent),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
