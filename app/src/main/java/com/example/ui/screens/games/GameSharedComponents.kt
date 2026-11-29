package com.example.ui.screens.games

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.GameEntry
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

enum class GameSectionSubTab(val label: String, val icon: ImageVector) {
    PLAY("Play", Icons.Default.SportsEsports),
    HISTORY("History", Icons.Default.History),
    RULES("Rules", Icons.Default.MenuBook)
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

    ObsidianCard(borderColor = RoyalPurpleBright.copy(alpha = 0.45f)) {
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
fun RuleBulletCard(title: String, bullets: List<String>, borderColor: Color = RoyalPurple.copy(alpha = 0.5f)) {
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
                        color = RoyalPurpleContainer,
                        border = BorderStroke(1.dp, RoyalPurpleBright.copy(alpha = 0.5f)),
                        modifier = Modifier.size(22.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                text = "${idx + 1}",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = GoldHighlight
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
