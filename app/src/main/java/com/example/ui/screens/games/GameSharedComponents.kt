package com.example.ui.screens.games

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.GameEntry
import com.example.data.GameRound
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
import kotlin.math.min

enum class GameSectionSubTab(val label: String, val icon: ImageVector) {
    PLAY("Play", Icons.Default.SportsEsports),
    HISTORY("History", Icons.Default.History),
    RULES("Rules", Icons.Default.MenuBook)
}

enum class WinGoHistoryTab(val label: String) {
    GAME_HISTORY("Game history"),
    CHART("Chart"),
    MY_HISTORY("My history")
}

@Composable
fun GameSubTabBar(
    selected: GameSectionSubTab,
    onSelect: (GameSectionSubTab) -> Unit,
    playLabel: String = "Play Arena",
    historyLabel: String = "History",
    rulesLabel: String = "Rules & Payout",
    testPrefix: String = "game"
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = SlateCard,
        border = BorderStroke(1.dp, SlateBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            GameSectionSubTab.entries.forEach { tab ->
                val isSelected = selected == tab
                val bg by animateColorAsState(
                    targetValue = if (isSelected) AmberGold else Color.Transparent,
                    animationSpec = tween(220),
                    label = "subtab_bg"
                )
                val fg by animateColorAsState(
                    targetValue = if (isSelected) ObsidianDeep else TextSecondary,
                    animationSpec = tween(220),
                    label = "subtab_fg"
                )
                val labelText = when (tab) {
                    GameSectionSubTab.PLAY -> playLabel
                    GameSectionSubTab.HISTORY -> historyLabel
                    GameSectionSubTab.RULES -> rulesLabel
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(bg)
                        .clickable { onSelect(tab) }
                        .padding(vertical = 10.dp, horizontal = 6.dp)
                        .testTag("${testPrefix}_subtab_${tab.name.lowercase()}"),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = null,
                            tint = fg,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = labelText,
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold
                            ),
                            color = fg,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun PulsingLiveBeacon(
    label: String,
    color: Color = EmeraldHighlight,
    containerColor: Color = EmeraldContainer.copy(alpha = 0.45f)
) {
    val infinite = rememberInfiniteTransition(label = "live_pulse")
    val dotAlpha by infinite.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(750, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "dot_alpha"
    )
    Surface(
        shape = RoundedCornerShape(50),
        color = containerColor,
        border = BorderStroke(1.dp, color.copy(alpha = 0.65f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .alpha(dotAlpha)
                    .background(color, CircleShape)
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.ExtraBold),
                color = color
            )
        }
    }
}

@Composable
fun GameHeroBannerCard(
    title: String,
    subtitle: String,
    badgeText: String,
    badgeColor: Color,
    accentGradient: List<Color>,
    trailingContent: @Composable () -> Unit = {}
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, badgeColor.copy(alpha = 0.55f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Brush.horizontalGradient(accentGradient))
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                PulsingLiveBeacon(
                    label = badgeText,
                    color = badgeColor,
                    containerColor = ObsidianDeep.copy(alpha = 0.65f)
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
                    color = TextPrimary
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
            }
            Spacer(Modifier.width(8.dp))
            trailingContent()
        }
    }
}

@Composable
fun GameEntryStatsCard(entries: List<GameEntry>, title: String) {
    val totalStaked = entries.sumOf { it.stake }
    val totalWon = entries.filter { it.status == "WON" }.sumOf { it.payout }
    val wins = entries.count { it.status == "WON" }
    val net = totalWon - totalStaked

    ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.45f)) {
        Text(title, style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            StatTile("Tickets", "${entries.size} ($wins Won)", TextPrimary, Modifier.weight(1f))
            StatTile("Total Bet", formatInr(totalStaked), AmberGold, Modifier.weight(1f))
            StatTile(
                "Net P&L",
                "${if (net >= 0) "+" else "-"}${formatInr(kotlin.math.abs(net))}",
                if (net >= 0) EmeraldHighlight else CrimsonAlert,
                Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun StatTile(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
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
                text = value,
                style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = color),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun GameTicketHistoryCard(entry: GameEntry) {
    val mktLabel = entry.market.ifBlank { entry.gameType }
    ObsidianCard(
        borderColor = when (entry.status) {
            "WON" -> EmeraldWin.copy(alpha = 0.55f)
            "LOST" -> CrimsonAlert.copy(alpha = 0.3f)
            else -> AmberGold.copy(alpha = 0.45f)
        }
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "$mktLabel • Pick: ${entry.selection}",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = TextPrimary
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "Stake: ${formatInr(entry.stake)} • Potential: ${formatInr(entry.potentialPayout, true)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = GoldHighlight
                )
                Text(
                    text = formatFirestoreTimestamp(entry.createdAt),
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary
                )
            }
            Spacer(Modifier.width(8.dp))
            StatusPill(
                text = if (entry.status == "WON") "WON ${formatInr(entry.payout)}" else entry.status,
                color = when (entry.status) {
                    "WON" -> EmeraldHighlight
                    "LOST" -> CrimsonAlert
                    else -> GoldHighlight
                },
                containerColor = when (entry.status) {
                    "WON" -> EmeraldContainer
                    "LOST" -> CrimsonContainer
                    else -> AmberContainer
                }
            )
        }
    }
}

@Composable
fun PayoutMultiplierRow(
    optionLabel: String,
    multiplierText: String,
    exampleText: String,
    accent: Color = EmeraldHighlight
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = SlateElevated,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.35f))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(optionLabel, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                Text(exampleText, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
            Spacer(Modifier.width(8.dp))
            StatusPill(multiplierText, accent, ObsidianDeep)
        }
    }
}

@Composable
fun RuleBulletCard(title: String, bullets: List<String>, borderColor: Color = SkyInfo.copy(alpha = 0.45f)) {
    ObsidianCard(borderColor = borderColor) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Gavel, contentDescription = null, tint = GoldHighlight, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(title, style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
        }
        Spacer(Modifier.height(10.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            bullets.forEachIndexed { idx, line ->
                Row(verticalAlignment = Alignment.Top) {
                    Surface(
                        shape = CircleShape,
                        color = SkyContainer,
                        border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.55f)),
                        modifier = Modifier.size(22.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                text = "${idx + 1}",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = SkyHighlight
                            )
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = line,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextPrimary
                    )
                }
            }
        }
    }
}

@Composable
fun ArenaWalletHeader(
    totalWallet: Double,
    accentGradient: List<Color>,
    onRefresh: () -> Unit,
    onWithdraw: () -> Unit,
    onDeposit: () -> Unit
) {
    Box(modifier = Modifier.fillMaxWidth()) {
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
                brush = Brush.verticalGradient(colors = accentGradient)
            )
        }

        Surface(
            shape = RoundedCornerShape(20.dp),
            color = SlateCard,
            border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.45f)),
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
                    IconButton(onClick = onRefresh, modifier = Modifier.size(34.dp)) {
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
                            .testTag("arena_wallet_withdraw")
                    ) {
                        Text("Withdraw", fontWeight = FontWeight.ExtraBold)
                    }
                    Button(
                        onClick = onDeposit,
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = EmeraldWin,
                            contentColor = ObsidianDeep
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("arena_wallet_deposit")
                    ) {
                        Text("Deposit", fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
    }
}

@Composable
fun PerforatedTicketCard(
    lobbyTitle: String,
    openRound: GameRound?,
    remainingSec: Long,
    isLast30Locked: Boolean,
    ticketGradient: List<Color>,
    onHowToPlay: () -> Unit,
    recentBadgesContent: @Composable () -> Unit
) {
    val countdownStr = if (remainingSec >= 0L) {
        "%02d:%02d".format(remainingSec / 60L, remainingSec % 60L)
    } else "00:00"
    val d0 = countdownStr[0]
    val d1 = countdownStr[1]
    val d3 = countdownStr[3]
    val d4 = countdownStr[4]

    val startCol by animateColorAsState(
        targetValue = if (isLast30Locked) Color(0xFF5E1220) else ticketGradient.first(),
        animationSpec = tween(300),
        label = "ticket_grad_start"
    )
    val endCol by animateColorAsState(
        targetValue = if (isLast30Locked) Color(0xFF2D0A12) else ticketGradient.last(),
        animationSpec = tween(300),
        label = "ticket_grad_end"
    )

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
            .height(126.dp)
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val corner = 16.dp.toPx()
            val notchR = 10.dp.toPx()
            val midX = w * 0.50f

            drawRoundRect(
                brush = Brush.horizontalGradient(listOf(startCol, endCol)),
                cornerRadius = CornerRadius(corner, corner)
            )
            drawRoundRect(
                color = (if (isLast30Locked) CrimsonAlert else GoldHighlight).copy(alpha = 0.45f),
                cornerRadius = CornerRadius(corner, corner),
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(color = ObsidianBg, radius = notchR, center = Offset(midX, 0f))
            drawCircle(color = ObsidianBg, radius = notchR, center = Offset(midX, h))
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
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(end = 8.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Surface(
                    onClick = onHowToPlay,
                    shape = RoundedCornerShape(50),
                    color = ObsidianDeep.copy(alpha = 0.4f),
                    border = BorderStroke(1.dp, TextPrimary.copy(alpha = 0.65f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(34.dp)
                        .testTag("arena_how_to_play")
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
                    text = lobbyTitle,
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = TextPrimary.copy(alpha = 0.9f)
                )

                recentBadgesContent()
            }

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
fun FlipDigitTile(ch: Char, isAlert: Boolean) {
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
fun FlipColonTile(isAlert: Boolean) {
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
fun ChartStatRow(label: String, values: List<String>) {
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
fun BetPlacementSheetContent(
    lobbyTitle: String,
    openRound: GameRound,
    selection: String,
    effectiveMult: Double,
    headerGradient: List<Color>,
    headerTextColor: Color,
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
    val potentialWin = totalStake * effectiveMult
    val maxAllowed = min(openRound.maxStake, dailyLimit)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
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
                    text = "$lobbyTitle • ${openRound.periodCode}",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                    color = headerTextColor
                )
                Spacer(Modifier.height(4.dp))
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = ObsidianDeep.copy(alpha = 0.25f)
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
                    color = SlateElevated,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Remove, contentDescription = "Decrease quantity", tint = TextPrimary)
                    }
                }
                OutlinedTextField(
                    value = customQtyInput,
                    onValueChange = { raw -> customQtyInput = raw.filter { it.isDigit() }.take(3) },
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
                    color = SlateElevated,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(Icons.Default.Add, contentDescription = "Increase quantity", tint = TextPrimary)
                    }
                }
            }
        }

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
                    color = if (isSel) EmeraldWin else SlateElevated,
                    border = BorderStroke(1.dp, if (isSel) EmeraldHighlight else SlateBorder),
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
                    .testTag("arena_sheet_confirm_btn")
            ) {
                Text(
                    text = "Total amount ${formatInr(totalStake)}",
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }
    }
}

fun parseOutcomeDigit(raw: String): Int? {
    val clean = raw.trim()
    return if (clean.length == 1 && clean[0].isDigit()) clean.toIntOrNull() else null
}
