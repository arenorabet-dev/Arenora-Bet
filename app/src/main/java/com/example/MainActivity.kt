package com.example

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.ActionMode
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.trusted.TrustedWebActivityIntentBuilder
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebViewAssetLoader
import com.google.firebase.messaging.FirebaseMessaging
import java.io.InputStream
import org.json.JSONObject

class MainActivity : ComponentActivity() {

    private var activeWebView: WebView? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingDeepPathState = mutableStateOf<String?>(null)

    private val photoPickerLauncher = registerForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        pendingFileCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else emptyArray())
        pendingFileCallback = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val darkNavy = AndroidColor.parseColor("#0D0B24")
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(darkNavy),
            navigationBarStyle = SystemBarStyle.dark(darkNavy)
        )

        ArenoraMessagingService.ensureChannel(this)
        runCatching {
            FirebaseMessaging.getInstance().subscribeToTopic("arenora_all")
        }

        val initialPath = extractDeepPath(intent) ?: "/"
        pendingDeepPathState.value = initialPath

        if (BuildConfig.ENABLE_TWA_MODE && tryLaunchVerifiedTwa(initialPath)) {
            return
        }

        setContent {
            ArenoraPwaShell(
                initialPath = initialPath,
                pendingDeepPath = pendingDeepPathState.value,
                onDeepPathConsumed = { pendingDeepPathState.value = null },
                onBindWebView = { activeWebView = it },
                onRequestImagePick = { cb ->
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = cb
                    photoPickerLauncher.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                onSetSecureScreen = { enabled ->
                    runOnUiThread {
                        if (enabled) {
                            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        } else {
                            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        }
                    }
                },
                onShareText = { title, text, url ->
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, title)
                        putExtra(Intent.EXTRA_TEXT, "$text\n$url")
                    }
                    startActivity(Intent.createChooser(shareIntent, "Share via"))
                },
                onExitApp = { finish() }
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val deepPath = extractDeepPath(intent) ?: return
        pendingDeepPathState.value = deepPath
        activeWebView?.let { wv ->
            val escaped = JSONObject.quote(deepPath)
            wv.post {
                wv.evaluateJavascript(
                    "if (window.__ARENORA_OPEN_PATH__) { window.__ARENORA_OPEN_PATH__($escaped); }",
                    null
                )
            }
        }
    }

    override fun onActionModeStarted(mode: ActionMode?) {
        runCatching { super.onActionModeStarted(mode) }
    }

    private fun tryLaunchVerifiedTwa(path: String): Boolean {
        val packageName = CustomTabsClient.getPackageName(this, null) ?: return false
        return runCatching {
            val uri = Uri.parse(BuildConfig.PWA_LIVE_URL.trimEnd('/') + path)
            val darkNavy = AndroidColor.parseColor("#0D0B24")
            val colors = CustomTabColorSchemeParams.Builder()
                .setToolbarColor(darkNavy)
                .setNavigationBarColor(darkNavy)
                .build()
            val intent = TrustedWebActivityIntentBuilder(uri)
                .setDefaultColorSchemeParams(colors)
                .build(CustomTabsClient.bindCustomTabsService(this, packageName, object :
                    androidx.browser.customtabs.CustomTabsServiceConnection() {
                    override fun onCustomTabsServiceConnected(
                        name: android.content.ComponentName,
                        client: CustomTabsClient
                    ) {
                        client.warmup(0L)
                    }

                    override fun onServiceDisconnected(name: android.content.ComponentName) {}
                }).let {
                    // Launch directly if TWA intent builder needs a session; fallback cleanly otherwise
                    return false
                })
            intent.launchTrustedWebActivity(this)
            true
        }.getOrDefault(false)
    }

    private fun extractDeepPath(intent: Intent?): String? {
        val extra = intent?.getStringExtra(ArenoraMessagingService.EXTRA_DEEP_PATH)
        if (!extra.isNullOrBlank()) return extra

        val data = intent?.data ?: return null
        return when (data.scheme) {
            "arenora" -> {
                when (data.host) {
                    "tournament" -> {
                        val id = data.pathSegments.firstOrNull()
                        if (!id.isNullOrBlank()) "/tournament/$id" else "/"
                    }
                    "invite" -> {
                        val ref = data.getQueryParameter("ref")
                        if (!ref.isNullOrBlank()) "/?ref=$ref" else "/"
                    }
                    "admin" -> "/admin"
                    else -> "/"
                }
            }
            "https", "http" -> {
                val p = data.path ?: "/"
                val q = data.query
                if (!q.isNullOrBlank()) "$p?$q" else p
            }
            else -> null
        }
    }

    override fun onDestroy() {
        activeWebView?.destroy()
        activeWebView = null
        super.onDestroy()
    }
}

private class ArenoraNativeBridge(
    private val onShare: (String, String, String) -> Unit,
    private val onSecure: (Boolean) -> Unit
) {
    @JavascriptInterface
    fun shareText(title: String, text: String, url: String) {
        onShare(title, text, url)
    }

    @JavascriptInterface
    fun setSecureScreen(enabled: Boolean) {
        onSecure(enabled)
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun ArenoraPwaShell(
    initialPath: String,
    pendingDeepPath: String?,
    onDeepPathConsumed: () -> Unit,
    onBindWebView: (WebView) -> Unit,
    onRequestImagePick: (ValueCallback<Array<Uri>>) -> Unit,
    onSetSecureScreen: (Boolean) -> Unit,
    onShareText: (String, String, String) -> Unit,
    onExitApp: () -> Unit
) {
    val context = LocalContext.current
    var showSplash by remember { mutableStateOf(true) }
    var isOffline by remember { mutableStateOf(false) }
    var showExitConfirm by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Granted or denied gracefully */ }

    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val localOrigin = "https://appassets.androidplatform.net"
    val startUrl = remember(initialPath) {
        val cleanPath = if (initialPath.startsWith("/")) initialPath else "/$initialPath"
        localOrigin + cleanPath
    }

    val assetLoader = remember(context) {
        WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/") { path ->
                val clean = path.trimStart('/').ifBlank { "index.html" }
                val candidates = listOf("www/$clean", "www/index.html")
                var stream: InputStream? = null
                var resolvedName = clean
                for (candidate in candidates) {
                    val opened = runCatching { context.assets.open(candidate) }.getOrNull()
                    if (opened != null) {
                        stream = opened
                        resolvedName = candidate
                        break
                    }
                }
                if (stream == null) return@addPathHandler null
                val mime = when {
                    resolvedName.endsWith(".html") -> "text/html"
                    resolvedName.endsWith(".js") -> "application/javascript"
                    resolvedName.endsWith(".css") -> "text/css"
                    resolvedName.endsWith(".json") || resolvedName.endsWith(".webmanifest") -> "application/json"
                    resolvedName.endsWith(".webp") -> "image/webp"
                    resolvedName.endsWith(".png") -> "image/png"
                    resolvedName.endsWith(".svg") -> "image/svg+xml"
                    else -> "application/octet-stream"
                }
                WebResourceResponse(mime, "UTF-8", stream)
            }
            .build()
    }

    LaunchedEffect(pendingDeepPath, webViewRef) {
        val path = pendingDeepPath ?: return@LaunchedEffect
        val wv = webViewRef ?: return@LaunchedEffect
        val escaped = JSONObject.quote(path)
        wv.evaluateJavascript(
            "if (window.__ARENORA_OPEN_PATH__) { window.__ARENORA_OPEN_PATH__($escaped); }",
            null
        )
        onDeepPathConsumed()
    }

    BackHandler {
        val wv = webViewRef
        if (wv != null && wv.canGoBack()) {
            wv.goBack()
        } else {
            showExitConfirm = true
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0D0B24))
            .systemBarsPadding()
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                val swipe = SwipeRefreshLayout(ctx).apply {
                    setColorSchemeColors(
                        AndroidColor.parseColor("#7C83FF"),
                        AndroidColor.parseColor("#A855F7"),
                        AndroidColor.parseColor("#FFC933")
                    )
                    setProgressBackgroundColorSchemeColor(AndroidColor.parseColor("#1B1744"))
                }

                val wv = WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    setBackgroundColor(AndroidColor.parseColor("#0D0B24"))
                    overScrollMode = WebView.OVER_SCROLL_NEVER

                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        allowFileAccess = false
                        allowContentAccess = true
                        loadsImagesAutomatically = true
                        mediaPlaybackRequiresUserGesture = false
                        cacheMode = WebSettings.LOAD_DEFAULT
                    }

                    addJavascriptInterface(
                        ArenoraNativeBridge(onShare = onShareText, onSecure = onSetSecureScreen),
                        "ArenoraNative"
                    )

                    webChromeClient = object : WebChromeClient() {
                        override fun onShowFileChooser(
                            webView: WebView?,
                            filePathCallback: ValueCallback<Array<Uri>>?,
                            fileChooserParams: FileChooserParams?
                        ): Boolean {
                            if (filePathCallback == null) return false
                            onRequestImagePick(filePathCallback)
                            return true
                        }
                    }

                    webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): WebResourceResponse? {
                            val url = request?.url ?: return null
                            if (url.host == "appassets.androidplatform.net") {
                                return assetLoader.shouldInterceptRequest(url)
                            }
                            return super.shouldInterceptRequest(view, request)
                        }

                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val uri = request?.url ?: return false
                            if (uri.host == "appassets.androidplatform.net" ||
                                uri.host == "arenora.netlify.app"
                            ) {
                                return false
                            }
                            // Open external WhatsApp/Telegram/browser links safely
                            runCatching {
                                ctx.startActivity(Intent(Intent.ACTION_VIEW, uri))
                            }
                            return true
                        }

                        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                            super.onPageStarted(view, url, favicon)
                            isOffline = !hasNetwork(ctx) && url?.startsWith("https://arenora.netlify.app") == true
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            swipe.isRefreshing = false
                            showSplash = false
                        }

                        override fun onReceivedError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            error: WebResourceError?
                        ) {
                            super.onReceivedError(view, request, error)
                            if (request?.isForMainFrame == true && !hasNetwork(ctx)) {
                                swipe.isRefreshing = false
                                isOffline = true
                                showSplash = false
                            }
                        }
                    }

                    loadUrl(startUrl)
                }

                swipe.setOnChildScrollUpCallback { _, _ -> wv.scrollY > 0 }
                swipe.setOnRefreshListener { wv.reload() }
                swipe.addView(wv)

                webViewRef = wv
                onBindWebView(wv)
                swipe
            }
        )

        if (isOffline) {
            GamingOfflineOverlay(
                onRetry = {
                    if (hasNetwork(context)) {
                        isOffline = false
                        webViewRef?.reload()
                    }
                },
                onUseOfflineArena = {
                    isOffline = false
                    webViewRef?.loadUrl(localOrigin)
                }
            )
        }

        AnimatedVisibility(
            visible = showSplash,
            exit = fadeOut()
        ) {
            ArenoraSplashOverlay()
        }

        if (showExitConfirm) {
            AlertDialog(
                onDismissRequest = { showExitConfirm = false },
                containerColor = Color(0xFF1B1744),
                titleContentColor = Color.White,
                textContentColor = Color(0xFF8F8CB8),
                title = { Text("Exit Arenora Bet?", fontWeight = FontWeight.Bold) },
                text = { Text("Are you sure you want to close Arenora Bet?") },
                confirmButton = {
                    Button(
                        onClick = onExitApp,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C83FF))
                    ) {
                        Text("Exit", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                },
                dismissButton = {
                    TextButton(onClick = { showExitConfirm = false }) {
                        Text("Stay", color = Color(0xFFFFC933), fontWeight = FontWeight.Bold)
                    }
                }
            )
        }
    }
}

@Composable
private fun ArenoraSplashOverlay() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF0D0B24), Color(0xFF15123A))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(24.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(120.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .background(Color(0xFF1B1744))
                    .border(1.5.dp, Color(0xFF7C83FF), RoundedCornerShape(28.dp))
                    .padding(10.dp),
                contentAlignment = Alignment.Center
            ) {
                Image(
                    painter = painterResource(id = R.drawable.arenora_icon),
                    contentDescription = "Arenora Bet",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxSize()
                )
            }
            Spacer(modifier = Modifier.height(20.dp))
            Text(
                text = "ARENORA BET",
                color = Color.White,
                fontSize = 24.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 2.sp
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Esports & Mini-Games Arena • Virtual Coins",
                color = Color(0xFF8F8CB8),
                fontSize = 12.sp
            )
            Spacer(modifier = Modifier.height(22.dp))
            LinearProgressIndicator(
                modifier = Modifier
                    .fillMaxWidth(0.48f)
                    .height(5.dp)
                    .clip(RoundedCornerShape(99.dp)),
                color = Color(0xFFFFC933),
                trackColor = Color(0xFF241F57)
            )
        }
    }
}

@Composable
private fun GamingOfflineOverlay(
    onRetry: () -> Unit,
    onUseOfflineArena: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0D0B24))
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Color(0xFF1B1744))
                .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(20.dp))
                .padding(24.dp)
        ) {
            Image(
                painter = painterResource(id = R.drawable.arenora_icon),
                contentDescription = "Arenora Offline",
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(16.dp))
            )
            Text(
                text = "No Internet Connection",
                color = Color.White,
                fontSize = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                textAlign = TextAlign.Center
            )
            Text(
                text = "Reconnect to Wi-Fi or mobile data to sync live tournaments, Room IDs, and virtual coin rewards.",
                color = Color(0xFF8F8CB8),
                fontSize = 12.sp,
                textAlign = TextAlign.Center
            )
            Button(
                onClick = onRetry,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C83FF))
            ) {
                Text("Retry Connection", color = Color.White, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(
                onClick = onUseOfflineArena,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Open Cached Arena", color = Color(0xFFFFC933), fontWeight = FontWeight.Bold)
            }
        }
    }
}

private fun hasNetwork(context: android.content.Context): Boolean {
    val cm = context.getSystemService(android.content.Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = cm.activeNetwork ?: return false
    val caps = cm.getNetworkCapabilities(network) ?: return false
    return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}
