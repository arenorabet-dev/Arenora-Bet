package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Numbers
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.decodeBase64ToImageBitmap
import com.example.ui.components.encodeUriToBase64
import com.example.ui.components.formatFirestoreTimestamp
import com.example.ui.components.formatInr
import com.example.ui.screens.admin.AdminFreeFireSection
import com.example.ui.screens.admin.AdminGameRoundsSection
import com.example.ui.screens.admin.AdminPromoAndBonusSection
import com.example.ui.screens.admin.AdminReferralsSection
import com.example.ui.screens.admin.AdminTicketsAndLogsSection
import com.example.ui.screens.admin.AdminUserDataSection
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
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.launch

enum class AdminSubTab(val label: String, val icon: ImageVector) {
    OVERVIEW("Overview & Banners", Icons.Default.Dashboard),
    PAYMENTS("Payments", Icons.Default.AccountBalanceWallet),
    FREE_FIRE("Free Fire", Icons.Default.SportsEsports),
    BIG_SMALL("Big / Small", Icons.Default.Casino),
    COLOR_PREDICTION("Color Prediction", Icons.Default.Palette),
    GALI_DISAWAR("Gali / Disawar", Icons.Default.Numbers),
    PROMO_BONUS("Promo & Bonus", Icons.Default.LocalOffer),
    USERS("User Data", Icons.Default.People),
    REFERRALS("Referrals", Icons.Default.Groups),
    TICKETS_LOGS("Tickets & Logs", Icons.Default.SupportAgent)
}

@Composable
fun AdminScreen(
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
    if (!isAdmin) {
        Column(modifier = modifier.fillMaxSize().padding(16.dp)) {
            InfoNoticeBanner("Admin access is restricted exclusively to arenorabet@gmail.com.")
        }
        return
    }

    var selectedTab by remember { mutableStateOf(AdminSubTab.OVERVIEW) }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isWide = maxWidth >= 700.dp

        if (isWide) {
            Row(modifier = Modifier.fillMaxSize()) {
                Surface(
                    color = SlateSurface,
                    border = BorderStroke(1.dp, SlateBorder),
                    modifier = Modifier.width(228.dp).fillMaxHeight()
                ) {
                    AdminSidebarContent(
                        selectedTab = selectedTab,
                        onSelectTab = { selectedTab = it }
                    )
                }
                Box(modifier = Modifier.weight(1f).fillMaxHeight()) {
                    AdminSectionContent(selectedTab = selectedTab, viewModel = viewModel)
                }
            }
        } else {
            ModalNavigationDrawer(
                drawerState = drawerState,
                drawerContent = {
                    ModalDrawerSheet(
                        drawerContainerColor = SlateSurface,
                        drawerContentColor = TextPrimary,
                        modifier = Modifier.width(268.dp)
                    ) {
                        AdminSidebarContent(
                            selectedTab = selectedTab,
                            onSelectTab = { tab ->
                                selectedTab = tab
                                scope.launch { drawerState.close() }
                            }
                        )
                    }
                }
            ) {
                Column(modifier = Modifier.fillMaxSize()) {
                    Surface(
                        color = SlateSurface,
                        border = BorderStroke(1.dp, SlateBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                IconButton(
                                    onClick = { scope.launch { drawerState.open() } },
                                    modifier = Modifier.testTag("admin_sidebar_menu_btn")
                                ) {
                                    Icon(Icons.Default.Menu, contentDescription = "Open Admin Sidebar", tint = AmberGold)
                                }
                                Icon(selectedTab.icon, contentDescription = null, tint = GoldHighlight, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(selectedTab.label, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                            }
                            StatusPill("SIDEBAR", GoldHighlight, AmberContainer)
                        }
                    }
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        AdminSectionContent(selectedTab = selectedTab, viewModel = viewModel)
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminSidebarContent(
    selectedTab: AdminSubTab,
    onSelectTab: (AdminSubTab) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(vertical = 12.dp, horizontal = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(
            text = "ARENORA ADMIN",
            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.ExtraBold),
            color = GoldHighlight,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
        )
        Text(
            text = "arenorabet@gmail.com",
            style = MaterialTheme.typography.labelSmall,
            color = TextSecondary,
            modifier = Modifier.padding(horizontal = 12.dp)
        )
        Spacer(Modifier.height(6.dp))
        HorizontalDivider(color = SlateBorder)
        Spacer(Modifier.height(6.dp))

        AdminSubTab.entries.forEach { tab ->
            val isSelected = selectedTab == tab
            NavigationDrawerItem(
                selected = isSelected,
                onClick = { onSelectTab(tab) },
                icon = { Icon(tab.icon, contentDescription = null) },
                label = { Text(tab.label, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium) },
                modifier = Modifier.testTag("admin_tab_${tab.name.lowercase()}"),
                shape = RoundedCornerShape(10.dp),
                colors = NavigationDrawerItemDefaults.colors(
                    selectedContainerColor = AmberGold,
                    selectedIconColor = ObsidianDeep,
                    selectedTextColor = ObsidianDeep,
                    unselectedContainerColor = Color.Transparent,
                    unselectedIconColor = TextSecondary,
                    unselectedTextColor = TextPrimary
                )
            )
        }
    }
}

@Composable
private fun AdminSectionContent(
    selectedTab: AdminSubTab,
    viewModel: ArenoraViewModel
) {
    when (selectedTab) {
        AdminSubTab.OVERVIEW -> AdminOverviewSection(viewModel)
        AdminSubTab.PAYMENTS -> AdminPaymentsSection(viewModel)
        AdminSubTab.FREE_FIRE -> AdminFreeFireSection(viewModel)
        AdminSubTab.BIG_SMALL -> AdminGameRoundsSection("BIG_SMALL", viewModel)
        AdminSubTab.COLOR_PREDICTION -> AdminGameRoundsSection("COLOR_PREDICTION", viewModel)
        AdminSubTab.GALI_DISAWAR -> AdminGameRoundsSection("NUMBER_DRAW", viewModel)
        AdminSubTab.PROMO_BONUS -> AdminPromoAndBonusSection(viewModel)
        AdminSubTab.USERS -> AdminUserDataSection(viewModel)
        AdminSubTab.REFERRALS -> AdminReferralsSection(viewModel)
        AdminSubTab.TICKETS_LOGS -> AdminTicketsAndLogsSection(viewModel)
    }
}

@Composable
private fun AdminOverviewSection(viewModel: ArenoraViewModel) {
    val context = LocalContext.current
    val users by viewModel.allUsers.collectAsStateWithLifecycle()
    val deposits by viewModel.allDeposits.collectAsStateWithLifecycle()
    val withdrawals by viewModel.allWithdrawals.collectAsStateWithLifecycle()
    val tournaments by viewModel.tournaments.collectAsStateWithLifecycle()
    val announcements by viewModel.announcements.collectAsStateWithLifecycle()
    val promoCodes by viewModel.promoCodes.collectAsStateWithLifecycle()
    val tickets by viewModel.allTickets.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var annTitle by remember { mutableStateOf("") }
    var annMessage by remember { mutableStateOf("") }
    var annBannerType by remember { mutableStateOf("OFFER") }
    var annImageBase64 by remember { mutableStateOf("") }

    val bannerPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val encoded = encodeUriToBase64(context, uri)
            if (encoded != null) {
                annImageBase64 = encoded
                viewModel.showToast("Banner image attached.")
            } else {
                viewModel.showToast("Banner image too large.", isError = true)
            }
        }
    }

    val pendingDeposits = deposits.filter { it.status == "PENDING" }
    val pendingWithdrawals = withdrawals.filter { it.status == "PENDING" }
    val activePromos = promoCodes.count { it.active }
    val openTickets = tickets.count { it.status != "CLOSED" }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(ObsidianBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ObsidianCard(modifier = Modifier.weight(1f)) {
                    Text("Registered Players", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                    Text("${users.size}", style = TabularNumberStyle.copy(fontSize = MaterialTheme.typography.headlineSmall.fontSize, fontWeight = FontWeight.Bold))
                    Text("$activePromos active promo(s)", style = MaterialTheme.typography.bodySmall, color = GoldHighlight)
                }
                ObsidianCard(modifier = Modifier.weight(1f)) {
                    Text("Pending Cashflow", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                    Text("${pendingDeposits.size} Dep / ${pendingWithdrawals.size} Wd", style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = EmeraldHighlight))
                    Text("${tournaments.size} matches • $openTickets tickets", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                }
            }
        }

        item {
            ObsidianCard(borderColor = AmberGold.copy(alpha = 0.5f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Campaign, contentDescription = null, tint = AmberGold)
                    Spacer(Modifier.width(8.dp))
                    Text("Publish Dashboard Banner / Offer", style = MaterialTheme.typography.titleMedium, color = GoldHighlight)
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("OFFER", "ANNOUNCEMENT", "PROMO").forEach { bType ->
                        FilterChip(
                            selected = annBannerType == bType,
                            onClick = { annBannerType = bType },
                            label = { Text(bType) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AmberGold,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateElevated,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                OutlinedTextField(
                    value = annTitle,
                    onValueChange = { annTitle = it.take(120) },
                    label = { Text("Banner Title") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_banner_title_input")
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = annMessage,
                    onValueChange = { annMessage = it.take(1000) },
                    label = { Text("Offer / Announcement Text") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth().testTag("admin_banner_msg_input")
                )
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { bannerPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(if (annImageBase64.isBlank()) "Attach Offer Banner Image (Optional)" else "Image Attached (Tap to replace)")
                }
                val bannerPreview = remember(annImageBase64) { decodeBase64ToImageBitmap(annImageBase64) }
                if (bannerPreview != null) {
                    Spacer(Modifier.height(8.dp))
                    Image(
                        bitmap = bannerPreview,
                        contentDescription = "Offer banner preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(10.dp))
                    )
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminCreateAnnouncement(annTitle, annMessage, annImageBase64, annBannerType)
                        annTitle = ""
                        annMessage = ""
                        annImageBase64 = ""
                    },
                    enabled = !isBusy && annTitle.trim().length >= 2 && annMessage.trim().length >= 2,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_publish_banner_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                ) {
                    Text("Publish Live Banner", fontWeight = FontWeight.Bold)
                }
            }
        }

        items(announcements, key = { it.id }) { ann ->
            val annImg = remember(ann.imageBase64) { decodeBase64ToImageBitmap(ann.imageBase64) }
            ObsidianCard {
                if (annImg != null) {
                    Image(
                        bitmap = annImg,
                        contentDescription = ann.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxWidth().height(100.dp).clip(RoundedCornerShape(10.dp))
                    )
                    Spacer(Modifier.height(8.dp))
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${ann.bannerType.ifBlank { "OFFER" }} • ${ann.title}", style = MaterialTheme.typography.titleSmall, color = GoldHighlight)
                        Text(ann.message, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(
                            checked = ann.active,
                            onCheckedChange = { viewModel.adminToggleAnnouncement(ann.id, it) }
                        )
                        IconButton(onClick = { viewModel.adminDeleteAnnouncement(ann.id) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete Banner", tint = CrimsonAlert)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminPaymentsSection(viewModel: ArenoraViewModel) {
    val context = LocalContext.current
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val deposits by viewModel.allDeposits.collectAsStateWithLifecycle()
    val withdrawals by viewModel.allWithdrawals.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var upiId by remember(appConfig?.activeUpiId) { mutableStateOf(appConfig?.activeUpiId ?: "") }
    var merchantName by remember(appConfig?.merchantName) { mutableStateOf(appConfig?.merchantName ?: "Arenora Esports") }
    var qrBase64 by remember(appConfig?.upiQrImageBase64) { mutableStateOf(appConfig?.upiQrImageBase64 ?: "") }
    var cryptoEnabled by remember(appConfig?.cryptoEnabled) { mutableStateOf(appConfig?.cryptoEnabled ?: false) }
    var cryptoNetwork by remember(appConfig?.cryptoNetwork) { mutableStateOf(appConfig?.cryptoNetwork ?: "USDT (TRC20)") }
    var cryptoWallet by remember(appConfig?.cryptoWalletAddress) { mutableStateOf(appConfig?.cryptoWalletAddress ?: "") }
    var cryptoInrRate by remember(appConfig?.cryptoInrRate) { mutableStateOf((appConfig?.cryptoInrRate ?: 85.0).toString()) }
    var minDep by remember(appConfig?.minDeposit) { mutableStateOf((appConfig?.minDeposit ?: 50.0).toInt().toString()) }
    var maxDep by remember(appConfig?.maxDeposit) { mutableStateOf((appConfig?.maxDeposit ?: 50000.0).toInt().toString()) }
    var minWd by remember(appConfig?.minWithdraw) { mutableStateOf((appConfig?.minWithdraw ?: 200.0).toInt().toString()) }
    var maxWd by remember(appConfig?.maxWithdraw) { mutableStateOf((appConfig?.maxWithdraw ?: 50000.0).toInt().toString()) }
    var bigSmallEnabled by remember(appConfig?.bigSmallEnabled) { mutableStateOf(appConfig?.bigSmallEnabled ?: true) }
    var colorPredEnabled by remember(appConfig?.colorPredictionEnabled) { mutableStateOf(appConfig?.colorPredictionEnabled ?: true) }
    var numberDrawEnabled by remember(appConfig?.numberDrawEnabled) { mutableStateOf(appConfig?.numberDrawEnabled ?: true) }
    var dailyLimit by remember(appConfig?.dailyBetLimit) { mutableStateOf((appConfig?.dailyBetLimit ?: 10000.0).toInt().toString()) }

    val qrPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val encoded = encodeUriToBase64(context, uri)
            if (encoded != null) {
                qrBase64 = encoded
                viewModel.showToast("UPI QR image attached.")
            } else {
                viewModel.showToast("QR image too large.", isError = true)
            }
        }
    }

    val pendingDeposits = deposits.filter { it.status == "PENDING" }
    val pendingWithdrawals = withdrawals.filter { it.status == "PENDING" }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(ObsidianBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ObsidianCard(borderColor = EmeraldWin.copy(alpha = 0.5f)) {
                Text("Payment UPI, Crypto & Game Settings", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = upiId,
                    onValueChange = { upiId = it.take(100) },
                    label = { Text("Active Admin UPI ID (e.g. arenora@okicici)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("admin_upi_input")
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = merchantName,
                    onValueChange = { merchantName = it.take(80) },
                    label = { Text("Merchant Display Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { qrPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(if (qrBase64.isBlank()) "Upload UPI QR Image (Optional)" else "Custom QR Ready (Tap to replace)")
                }

                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Enable Crypto (USDT) Payments", fontWeight = FontWeight.SemiBold)
                    Switch(checked = cryptoEnabled, onCheckedChange = { cryptoEnabled = it })
                }
                if (cryptoEnabled) {
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = cryptoNetwork,
                        onValueChange = { cryptoNetwork = it.take(50) },
                        label = { Text("Crypto Network (e.g. USDT (TRC20))") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = cryptoWallet,
                        onValueChange = { cryptoWallet = it.take(140) },
                        label = { Text("Admin Crypto Wallet Address") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("admin_crypto_wallet_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = cryptoInrRate,
                        onValueChange = { cryptoInrRate = it },
                        label = { Text("1 USDT = ₹ INR Rate") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = minDep, onValueChange = { minDep = it.filter { c -> c.isDigit() } }, label = { Text("Min Dep ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(value = maxDep, onValueChange = { maxDep = it.filter { c -> c.isDigit() } }, label = { Text("Max Dep ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = minWd, onValueChange = { minWd = it.filter { c -> c.isDigit() } }, label = { Text("Min Wd ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                    OutlinedTextField(value = maxWd, onValueChange = { maxWd = it.filter { c -> c.isDigit() } }, label = { Text("Max Wd ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = dailyLimit,
                    onValueChange = { dailyLimit = it.filter { c -> c.isDigit() } },
                    label = { Text("Daily Mini-Game Bet Cap ₹") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Enable Big / Small 3-Min")
                    Switch(checked = bigSmallEnabled, onCheckedChange = { bigSmallEnabled = it })
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Enable Color Prediction 3-Min")
                    Switch(checked = colorPredEnabled, onCheckedChange = { colorPredEnabled = it })
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Enable Gali / Disawar")
                    Switch(checked = numberDrawEnabled, onCheckedChange = { numberDrawEnabled = it })
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        viewModel.adminSaveAppConfig(
                            activeUpiId = upiId,
                            merchantName = merchantName,
                            qrBase64 = qrBase64,
                            minDep = minDep.toDoubleOrNull() ?: 50.0,
                            maxDep = maxDep.toDoubleOrNull() ?: 50000.0,
                            minWd = minWd.toDoubleOrNull() ?: 200.0,
                            maxWd = maxWd.toDoubleOrNull() ?: 50000.0,
                            bigSmallEnabled = bigSmallEnabled,
                            colorPredictionEnabled = colorPredEnabled,
                            numberDrawEnabled = numberDrawEnabled,
                            dailyBetLimit = dailyLimit.toDoubleOrNull() ?: 10000.0,
                            cryptoEnabled = cryptoEnabled,
                            cryptoNetwork = cryptoNetwork,
                            cryptoWalletAddress = cryptoWallet,
                            cryptoInrRate = cryptoInrRate.toDoubleOrNull() ?: 85.0
                        )
                    },
                    enabled = !isBusy && upiId.trim().length >= 3,
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_save_config_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) {
                    Icon(Icons.Default.Save, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Save Payment & Game Settings", fontWeight = FontWeight.Bold)
                }
            }
        }

        item { Text("Pending UPI & Crypto Deposits (${pendingDeposits.size})", style = MaterialTheme.typography.titleMedium) }
        if (pendingDeposits.isEmpty()) {
            item { InfoNoticeBanner("No pending deposit requests.") }
        } else {
            items(pendingDeposits, key = { it.id }) { dep ->
                var remark by remember(dep.id) { mutableStateOf("") }
                val receiptImg = remember(dep.screenshotBase64) { decodeBase64ToImageBitmap(dep.screenshotBase64) }
                val isCrypto = dep.paymentMethod == "CRYPTO"

                ObsidianCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(Modifier.weight(1f)) {
                            Text("${dep.userName} • ${formatInr(dep.amount)} (${dep.paymentMethod.ifBlank { "UPI" }})", style = MaterialTheme.typography.titleSmall)
                            Text(
                                text = "${if (isCrypto) "TxHash" else "UTR"}: ${dep.utrNumber} • ${formatFirestoreTimestamp(dep.createdAt)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = GoldHighlight
                            )
                            if (dep.promoCode.isNotBlank() && dep.promoBonusAmount > 0.0) {
                                Text(
                                    text = "Promo ${dep.promoCode}: +${formatInr(dep.promoBonusAmount)} Bonus Cash on approval",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = EmeraldHighlight
                                )
                            }
                            if (isCrypto && dep.cryptoAmount.isNotBlank()) {
                                Text("${dep.cryptoNetwork}: ${dep.cryptoAmount}", style = MaterialTheme.typography.labelSmall, color = SkyInfo)
                            }
                        }
                        StatusPill("PENDING", GoldHighlight, AmberContainer)
                    }
                    if (receiptImg != null) {
                        Spacer(Modifier.height(8.dp))
                        Image(
                            bitmap = receiptImg,
                            contentDescription = "Deposit receipt",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(10.dp))
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = remark,
                        onValueChange = { remark = it.take(180) },
                        label = { Text("Verification Remark") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { viewModel.adminProcessDeposit(dep.id, approve = true, remark = remark) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) {
                            Icon(Icons.Default.Check, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Approve", fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = { viewModel.adminProcessDeposit(dep.id, approve = false, remark = remark) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) {
                            Icon(Icons.Default.Close, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text("Reject", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        item { Text("Pending Manual Withdrawals (${pendingWithdrawals.size})", style = MaterialTheme.typography.titleMedium) }
        if (pendingWithdrawals.isEmpty()) {
            item { InfoNoticeBanner("No pending withdrawal requests.") }
        } else {
            items(pendingWithdrawals, key = { it.id }) { wd ->
                var payoutUtr by remember(wd.id) { mutableStateOf("") }
                var remark by remember(wd.id) { mutableStateOf("") }
                val destLabel = when (wd.payoutMethod) {
                    "UPI" -> wd.upiId
                    "CRYPTO" -> "${wd.cryptoNetwork}: ${wd.cryptoAddress}"
                    else -> "${wd.bankAccount} (${wd.bankIfsc})"
                }

                ObsidianCard {
                    Text("${wd.userName} • Net Payout ${formatInr(wd.netPayoutAmount, true)}", style = MaterialTheme.typography.titleSmall, color = EmeraldHighlight)
                    Text(
                        text = "Gross ${formatInr(wd.grossAmount)} | TDS ${formatInr(wd.tdsAmount)} | ${wd.payoutMethod}: $destLabel",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = payoutUtr,
                        onValueChange = { payoutUtr = it.take(96) },
                        label = { Text("Bank/UPI UTR or Crypto TxHash (required to Mark Paid)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = remark,
                        onValueChange = { remark = it.take(180) },
                        label = { Text("Remark (Optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { viewModel.adminProcessWithdrawal(wd.id, approve = true, payoutUtr = payoutUtr, remark = remark) },
                            enabled = !isBusy && payoutUtr.trim().length >= 6,
                            modifier = Modifier.weight(1f).height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) {
                            Text("Mark Paid", fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = { viewModel.adminProcessWithdrawal(wd.id, approve = false, payoutUtr = "", remark = remark) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = CrimsonContainer, contentColor = CrimsonAlert)
                        ) {
                            Text("Reject & Refund", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}
