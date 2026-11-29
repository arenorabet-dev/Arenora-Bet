package com.example.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Numbers
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.GameModeTab
import com.example.ui.screens.games.BigSmallView
import com.example.ui.screens.games.ColorPredictionView
import com.example.ui.screens.games.FreeFireView
import com.example.ui.screens.games.NumberDrawView
import com.example.ui.theme.AmberGold
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SlateCard
import com.example.ui.theme.TextSecondary

@Composable
fun GamesScreen(
    user: UserProfile,
    selectedMode: GameModeTab,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val bigSmallEnabled = appConfig?.bigSmallEnabled ?: true
    val colorPredictionEnabled = appConfig?.colorPredictionEnabled ?: true
    val numberDrawEnabled = appConfig?.numberDrawEnabled ?: true

    val availableTabs = buildList {
        add(GameModeTab.FREE_FIRE)
        if (bigSmallEnabled) add(GameModeTab.BIG_SMALL)
        if (colorPredictionEnabled) add(GameModeTab.COLOR_PREDICTION)
        if (numberDrawEnabled) add(GameModeTab.NUMBER_DRAW)
    }

    val activeMode = if (selectedMode in availableTabs) selectedMode else GameModeTab.FREE_FIRE

    Column(modifier = modifier.fillMaxSize()) {
        if (availableTabs.size > 1) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                availableTabs.forEach { tab ->
                    val isSelected = activeMode == tab
                    val icon = when (tab) {
                        GameModeTab.FREE_FIRE -> Icons.Default.SportsEsports
                        GameModeTab.BIG_SMALL -> Icons.Default.Casino
                        GameModeTab.COLOR_PREDICTION -> Icons.Default.Palette
                        GameModeTab.NUMBER_DRAW -> Icons.Default.Numbers
                    }
                    FilterChip(
                        selected = isSelected,
                        onClick = { viewModel.openGameMode(tab) },
                        leadingIcon = {
                            Icon(
                                imageVector = icon,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                        },
                        label = {
                            Text(
                                text = tab.label,
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.Medium
                                ),
                                maxLines = 1
                            )
                        },
                        modifier = Modifier.testTag("game_tab_${tab.name.lowercase()}"),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AmberGold,
                            selectedLabelColor = ObsidianDeep,
                            selectedLeadingIconColor = ObsidianDeep,
                            containerColor = SlateCard,
                            labelColor = TextSecondary
                        )
                    )
                }
            }
        } else {
            Spacer(Modifier.height(4.dp))
        }

        when (activeMode) {
            GameModeTab.FREE_FIRE -> FreeFireView(user = user, viewModel = viewModel)
            GameModeTab.BIG_SMALL -> BigSmallView(user = user, viewModel = viewModel)
            GameModeTab.COLOR_PREDICTION -> ColorPredictionView(user = user, viewModel = viewModel)
            GameModeTab.NUMBER_DRAW -> NumberDrawView(user = user, viewModel = viewModel)
        }
    }
}
