package com.example

import android.os.Bundle
import android.view.ActionMode
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Casino
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Casino
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.data.ArenoraFirestoreRepository
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.GameModeTab
import com.example.ui.MainTab
import com.example.ui.ToastBanner
import com.example.ui.UiState
import com.example.ui.WalletModeTab
import com.example.ui.auth.authStateFlow
import com.example.ui.auth.signOutEmailAuth
import com.example.ui.components.ArenoraToastOverlay
import com.example.ui.components.ObsidianCard
import com.example.ui.components.SafeTextToolbarRegistry
import com.example.ui.components.formatInr
import com.example.ui.screens.AdminScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.BannedAccountScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.GamesScreen
import com.example.ui.screens.OnboardingGateScreen
import com.example.ui.screens.ProfileComplianceScreen
import com.example.ui.screens.SupportScreen
import com.example.ui.screens.WalletScreen
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.ArenoraBetTheme
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {
    private val textToolbarRegistry = SafeTextToolbarRegistry()

    override fun onActionModeStarted(mode: ActionMode?) {
        super.onActionModeStarted(mode)
        if (mode != null) {
            textToolbarRegistry.onActionModeStarted(mode)
        }
    }

    override fun onActionModeFinished(mode: ActionMode?) {
        super.onActionModeFinished(mode)
        if (mode != null) {
            textToolbarRegistry.onActionModeFinished(mode)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val deepLinkRef = intent?.data?.getQueryParameter("ref")
            ?.trim()
            ?.uppercase()
            ?.take(24)
            ?: ""
        setContent {
            ArenoraBetTheme {
                val rootView = LocalView.current
                val safeToolbar = remember(rootView) { textToolbarRegistry.createToolbar(rootView) }
                CompositionLocalProvider(LocalTextToolbar provides safeToolbar) {
                    AppContent(initialReferralCode = deepLinkRef)
                }
            }
        }
    }
}

private data class NavDestination(
    val tab: MainTab,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
)

@Composable
fun AppContent(initialReferralCode: String = "") {
    val currentUser by Firebase.auth.authStateFlow().collectAsStateWithLifecycle(
        initialValue = Firebase.auth.currentUser
    )
    var authBanner by remember { mutableStateOf<ToastBanner?>(null) }
    var showSplash by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        delay(1250L)
        showSplash = false
    }

    LaunchedEffect(authBanner?.id) {
        if (authBanner != null) {
            delay(3800)
            authBanner = null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
    ) {
        val user = currentUser
        if (user == null) {
            Scaffold(
                containerColor = ObsidianBg,
                contentWindowInsets = WindowInsets.navigationBars
            ) { innerPadding ->
                AuthScreen(
                    initialReferralCode = initialReferralCode,
                    onAuthSuccess = { msg ->
                        authBanner = if (msg.isNotBlank()) ToastBanner(message = msg, isError = false) else null
                    },
                    onAuthError = { msg -> authBanner = ToastBanner(message = msg, isError = true) },
                    modifier = Modifier
                        .padding(innerPadding)
                        .statusBarsPadding()
                )
            }

            ArenoraToastOverlay(
                toast = authBanner,
                onDismiss = { authBanner = null },
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 6.dp)
            )
        } else {
            key(user.uid) {
                AuthenticatedArenoraHost(
                    firebaseUser = user,
                    initialReferralCode = initialReferralCode,
                    onSignOut = { signOutEmailAuth() }
                )
            }
        }

        AnimatedVisibility(
            visible = showSplash,
            enter = fadeIn(),
            exit = fadeOut(animationSpec = tween(360))
        ) {
            ArenoraSplashScreen()
        }
    }
}

@Composable
private fun ArenoraSplashScreen() {
    val infinite = rememberInfiniteTransition(label = "splash")
    val pulse by infinite.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.04f,
        animationSpec = infiniteRepeatable(
            animation = tween(850, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "crest_pulse"
    )
    val glowAlpha by infinite.animateFloat(
        initialValue = 0.25f,
        targetValue = 0.55f,
        animationSpec = infiniteRepeatable(
            animation = tween(850, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glow_alpha"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(ObsidianDeep, ObsidianBg, Color(0xFF0C121D))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val step = 52.dp.toPx()
            var x = 0f
            while (x < size.width) {
                drawLine(
                    color = SlateBorder.copy(alpha = 0.16f),
                    start = Offset(x, 0f),
                    end = Offset(x, size.height),
                    strokeWidth = 1f
                )
                x += step
            }
            var y = 0f
            while (y < size.height) {
                drawLine(
                    color = SlateBorder.copy(alpha = 0.14f),
                    start = Offset(0f, y),
                    end = Offset(size.width, y),
                    strokeWidth = 1f
                )
                y += step
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(AmberGold.copy(alpha = glowAlpha * 0.42f), Color.Transparent),
                    center = center,
                    radius = size.minDimension * 0.48f
                ),
                radius = size.minDimension * 0.48f,
                center = center
            )
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(horizontal = 32.dp)
        ) {
            Surface(
                shape = CircleShape,
                color = SlateCard,
                border = BorderStroke(2.dp, AmberGold.copy(alpha = 0.7f)),
                shadowElevation = 18.dp,
                modifier = Modifier
                    .size(128.dp)
                    .scale(pulse)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.arenora_icon),
                    contentDescription = "Arenora Bet Emblem",
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape)
                        .padding(4.dp)
                )
            }
            Spacer(Modifier.height(22.dp))
            Text(
                text = "ARENORA BET",
                style = MaterialTheme.typography.headlineLarge.copy(
                    fontWeight = FontWeight.Black,
                    letterSpacing = 2.4.sp
                ),
                color = GoldHighlight
            )
            Spacer(Modifier.height(6.dp))
            Surface(
                shape = CircleShape,
                color = SlateSurface,
                border = BorderStroke(1.dp, SlateBorder)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .background(EmeraldWin, CircleShape)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "PRO ESPORTS & REAL INR ARENA",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp
                        ),
                        color = TextPrimary
                    )
                }
            }
            Spacer(Modifier.height(28.dp))
            LinearProgressIndicator(
                color = AmberGold,
                trackColor = SlateCard,
                strokeCap = StrokeCap.Round,
                modifier = Modifier
                    .width(180.dp)
                    .height(4.dp)
                    .clip(CircleShape)
            )
            Spacer(Modifier.height(10.dp))
            Text(
                text = "Initializing encrypted wallet & live lobbies...",
                style = MaterialTheme.typography.labelSmall,
                color = TextMuted
            )
        }
    }
}

@Composable
private fun AuthenticatedArenoraHost(
    firebaseUser: FirebaseUser,
    initialReferralCode: String = "",
    onSignOut: () -> Unit
) {
    val uid = firebaseUser.uid
    val email = firebaseUser.email ?: ""

    val viewModel: ArenoraViewModel = viewModel(
        key = uid,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val databaseId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(databaseId)
                ArenoraViewModel(
                    repository = ArenoraFirestoreRepository(db, Firebase.auth),
                    currentUserId = uid,
                    currentUserEmail = email
                )
            }
        }
    )

    val profileState by viewModel.userProfileState.collectAsStateWithLifecycle()
    val toast by viewModel.toast.collectAsStateWithLifecycle()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
    ) {
        when (val state = profileState) {
            UiState.Loading -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(color = AmberGold)
                        Spacer(Modifier.height(12.dp))
                        Text("Loading Arenora Wallet...", color = TextSecondary)
                    }
                }
            }

            is UiState.Error -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(20.dp),
                    contentAlignment = Alignment.Center
                ) {
                    ObsidianCard(modifier = Modifier.widthIn(max = 480.dp)) {
                        Text("Connection Error", style = MaterialTheme.typography.titleLarge, color = CrimsonAlert)
                        Spacer(Modifier.height(6.dp))
                        Text(state.message, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                        Spacer(Modifier.height(14.dp))
                        Button(onClick = onSignOut, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                            Text("Sign Out")
                        }
                    }
                }
            }

            is UiState.Success -> {
                val profile = state.data
                if (profile == null) {
                    Scaffold(
                        containerColor = ObsidianBg,
                        contentWindowInsets = WindowInsets.navigationBars
                    ) { innerPadding ->
                        OnboardingGateScreen(
                            email = email,
                            defaultName = firebaseUser.displayName ?: "",
                            initialReferralCode = initialReferralCode,
                            viewModel = viewModel,
                            onSignOut = onSignOut,
                            modifier = Modifier
                                .padding(innerPadding)
                                .statusBarsPadding()
                        )
                    }
                } else if (profile.accountStatus == "BANNED") {
                    Scaffold(
                        containerColor = ObsidianBg,
                        contentWindowInsets = WindowInsets.navigationBars
                    ) { innerPadding ->
                        BannedAccountScreen(
                            email = email,
                            onSignOut = onSignOut,
                            modifier = Modifier
                                .padding(innerPadding)
                                .statusBarsPadding()
                        )
                    }
                } else {
                    ArenoraMainShell(user = profile, viewModel = viewModel)
                }
            }
        }

        ArenoraToastOverlay(
            toast = toast,
            onDismiss = { viewModel.dismissToast() },
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 6.dp)
        )
    }
}

@Composable
private fun ArenoraMainShell(
    user: UserProfile,
    viewModel: ArenoraViewModel
) {
    val currentTab by viewModel.currentTab.collectAsStateWithLifecycle()
    val selectedGameMode by viewModel.selectedGameMode.collectAsStateWithLifecycle()
    val selectedWalletMode by viewModel.selectedWalletMode.collectAsStateWithLifecycle()
    val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current

    LaunchedEffect(currentTab, selectedGameMode, selectedWalletMode) {
        textToolbar.hide()
        focusManager.clearFocus(force = true)
    }

    if (currentTab != MainTab.HOME) {
        BackHandler {
            viewModel.selectTab(MainTab.HOME)
        }
    }

    val destinations = buildList {
        add(NavDestination(MainTab.HOME, Icons.Filled.Home, Icons.Outlined.Home))
        add(NavDestination(MainTab.PLAY, Icons.Filled.Casino, Icons.Outlined.Casino))
        add(NavDestination(MainTab.WALLET, Icons.Filled.AccountBalanceWallet, Icons.Outlined.AccountBalanceWallet))
        add(NavDestination(MainTab.SUPPORT, Icons.Filled.SupportAgent, Icons.Outlined.SupportAgent))
        add(NavDestination(MainTab.PROFILE, Icons.Filled.Person, Icons.Outlined.Person))
        if (isAdmin) {
            add(NavDestination(MainTab.ADMIN, Icons.Filled.AdminPanelSettings, Icons.Outlined.AdminPanelSettings))
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 640.dp

        if (useRail) {
            Scaffold(
                containerColor = ObsidianBg,
                topBar = { ArenoraTopHeader(user = user, isAdmin = isAdmin, viewModel = viewModel) },
                contentWindowInsets = WindowInsets.navigationBars
            ) { innerPadding ->
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                ) {
                    NavigationRail(
                        containerColor = SlateSurface,
                        contentColor = TextPrimary,
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        destinations.forEach { dest ->
                            val selected = currentTab == dest.tab
                            NavigationRailItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(dest.tab) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) dest.selectedIcon else dest.unselectedIcon,
                                        contentDescription = dest.tab.label
                                    )
                                },
                                label = { Text(dest.tab.label, maxLines = 1) },
                                modifier = Modifier.testTag("nav_${dest.tab.name.lowercase()}"),
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = ObsidianDeep,
                                    selectedTextColor = GoldHighlight,
                                    indicatorColor = AmberGold,
                                    unselectedIconColor = TextSecondary,
                                    unselectedTextColor = TextSecondary
                                )
                            )
                        }
                    }
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.TopCenter
                    ) {
                        ScreenContent(
                            currentTab = currentTab,
                            user = user,
                            selectedGameMode = selectedGameMode,
                            selectedWalletMode = selectedWalletMode,
                            viewModel = viewModel,
                            modifier = Modifier.widthIn(max = 880.dp)
                        )
                    }
                }
            }
        } else {
            Scaffold(
                containerColor = ObsidianBg,
                topBar = { ArenoraTopHeader(user = user, isAdmin = isAdmin, viewModel = viewModel) },
                bottomBar = {
                    NavigationBar(
                        containerColor = SlateSurface,
                        contentColor = TextPrimary,
                        windowInsets = WindowInsets.navigationBars
                    ) {
                        destinations.forEach { dest ->
                            val selected = currentTab == dest.tab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(dest.tab) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) dest.selectedIcon else dest.unselectedIcon,
                                        contentDescription = dest.tab.label
                                    )
                                },
                                label = {
                                    Text(
                                        text = dest.tab.label,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                modifier = Modifier.testTag("nav_${dest.tab.name.lowercase()}"),
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = ObsidianDeep,
                                    selectedTextColor = GoldHighlight,
                                    indicatorColor = AmberGold,
                                    unselectedIconColor = TextSecondary,
                                    unselectedTextColor = TextSecondary
                                )
                            )
                        }
                    }
                }
            ) { innerPadding ->
                ScreenContent(
                    currentTab = currentTab,
                    user = user,
                    selectedGameMode = selectedGameMode,
                    selectedWalletMode = selectedWalletMode,
                    viewModel = viewModel,
                    modifier = Modifier.padding(innerPadding)
                )
            }
        }
    }
}

@Composable
private fun ArenoraTopHeader(
    user: UserProfile,
    isAdmin: Boolean,
    viewModel: ArenoraViewModel
) {
    Surface(
        color = SlateSurface,
        border = BorderStroke(1.dp, SlateBorder.copy(alpha = 0.7f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.arenora_icon),
                    contentDescription = "Arenora Bet",
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                )
                Spacer(Modifier.width(10.dp))
                Column {
                    Text(
                        text = "ARENORA BET",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                        color = GoldHighlight
                    )
                    Text(
                        text = if (isAdmin) "ADMIN CONSOLE • VERIFIED" else "PRO ESPORTS & REAL INR",
                        style = MaterialTheme.typography.labelSmall,
                        color = if (isAdmin) EmeraldHighlight else TextSecondary
                    )
                }
            }

            Surface(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .clickable { viewModel.openWalletMode(WalletModeTab.DEPOSIT) }
                    .testTag("topbar_wallet_chip"),
                shape = RoundedCornerShape(50),
                color = EmeraldContainer.copy(alpha = 0.65f),
                border = BorderStroke(1.dp, EmeraldWin.copy(alpha = 0.6f))
            ) {
                Text(
                    text = formatInr(user.depositBalance + user.winningBalance + user.bonusBalance),
                    style = TabularNumberStyle.copy(
                        fontWeight = FontWeight.Bold,
                        color = EmeraldHighlight,
                        fontSize = MaterialTheme.typography.labelLarge.fontSize
                    ),
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                )
            }
        }
    }
}

@Composable
private fun ScreenContent(
    currentTab: MainTab,
    user: UserProfile,
    selectedGameMode: GameModeTab,
    selectedWalletMode: WalletModeTab,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    when (currentTab) {
        MainTab.HOME -> DashboardScreen(user = user, viewModel = viewModel, modifier = modifier)
        MainTab.PLAY -> GamesScreen(
            user = user,
            selectedMode = selectedGameMode,
            viewModel = viewModel,
            modifier = modifier
        )
        MainTab.WALLET -> WalletScreen(
            user = user,
            selectedWalletMode = selectedWalletMode,
            viewModel = viewModel,
            modifier = modifier
        )
        MainTab.SUPPORT -> SupportScreen(user = user, viewModel = viewModel, modifier = modifier)
        MainTab.PROFILE -> ProfileComplianceScreen(user = user, viewModel = viewModel, modifier = modifier)
        MainTab.ADMIN -> AdminScreen(viewModel = viewModel, modifier = modifier)
    }
}
