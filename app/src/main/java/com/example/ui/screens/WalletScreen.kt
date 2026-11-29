package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.CurrencyBitcoin
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.PromoCode
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.WalletModeTab
import com.example.ui.components.CopyableChip
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.StyledQrCodeBlock
import com.example.ui.components.decodeBase64ToImageBitmap
import com.example.ui.components.encodeUriToBase64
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
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyHighlight
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun WalletScreen(
    user: UserProfile,
    selectedWalletMode: WalletModeTab,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val focusManager = LocalFocusManager.current
    val textToolbar = LocalTextToolbar.current
    val appConfig by viewModel.appConfig.collectAsStateWithLifecycle()
    val deposits by viewModel.userDeposits.collectAsStateWithLifecycle()
    val withdrawals by viewModel.userWithdrawals.collectAsStateWithLifecycle()
    val transactions by viewModel.userTransactions.collectAsStateWithLifecycle()
    val promoCodes by viewModel.promoCodes.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    val minDep = appConfig?.minDeposit ?: 50.0
    val maxDep = appConfig?.maxDeposit ?: 50000.0
    val minWd = appConfig?.minWithdraw ?: 200.0
    val maxWd = appConfig?.maxWithdraw ?: 50000.0

    val cryptoEnabled = appConfig?.cryptoEnabled ?: false
    val adminCryptoNetwork = (appConfig?.cryptoNetwork ?: "USDT (TRC20)").ifBlank { "USDT (TRC20)" }
    val adminCryptoAddress = appConfig?.cryptoWalletAddress ?: ""
    val cryptoInrRate = (appConfig?.cryptoInrRate ?: 85.0).coerceAtLeast(1.0)

    var depositMethod by remember { mutableStateOf("UPI") }
    var depAmountInput by remember { mutableStateOf("200") }
    var utrInput by remember { mutableStateOf("") }
    var cryptoSentAmountInput by remember { mutableStateOf("") }
    var receiptBase64 by remember { mutableStateOf("") }
    var promoInput by remember { mutableStateOf("") }
    var appliedPromo by remember { mutableStateOf<PromoCode?>(null) }
    var promoError by remember { mutableStateOf<String?>(null) }
    val activePromos = remember(promoCodes) { promoCodes.filter { it.active && it.usedCount < it.maxUses } }

    var payoutMethod by remember { mutableStateOf("UPI") }
    var wdAmountInput by remember { mutableStateOf("500") }
    var wdUpiInput by remember(user.savedUpiId) { mutableStateOf(user.savedUpiId) }
    var wdBankAccInput by remember(user.savedBankAccount) { mutableStateOf(user.savedBankAccount) }
    var wdBankIfscInput by remember(user.savedBankIfsc) { mutableStateOf(user.savedBankIfsc) }
    var wdCryptoNetwork by remember { mutableStateOf(adminCryptoNetwork) }
    var wdCryptoAddress by remember { mutableStateOf("") }

    val pickReceiptLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val encoded = encodeUriToBase64(context, uri)
            if (encoded != null) {
                receiptBase64 = encoded
                viewModel.showToast("Payment receipt attached.")
            } else {
                viewModel.showToast("Could not process image. Try a smaller screenshot.", isError = true)
            }
        }
    }

    Column(modifier = modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            WalletModeTab.entries.forEach { tab ->
                FilterChip(
                    selected = selectedWalletMode == tab,
                    onClick = {
                        textToolbar.hide()
                        focusManager.clearFocus(force = true)
                        viewModel.openWalletMode(tab)
                    },
                    label = { Text(tab.label) },
                    modifier = Modifier.testTag("wallet_tab_${tab.name.lowercase()}"),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AmberGold,
                        selectedLabelColor = ObsidianDeep,
                        containerColor = SlateCard,
                        labelColor = TextSecondary
                    )
                )
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text("Deposit", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text(formatInr(user.depositBalance), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = SkyInfo))
                        }
                        Column {
                            Text("Winnings (Withdrawable)", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text(formatInr(user.winningBalance), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = EmeraldHighlight))
                        }
                        Column {
                            Text("Bonus", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                            Text(formatInr(user.bonusBalance), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = GoldHighlight))
                        }
                    }
                }
            }

            when (selectedWalletMode) {
                WalletModeTab.DEPOSIT -> {
                    item {
                        val activeUpi = appConfig?.activeUpiId ?: ""
                        val merchant = appConfig?.merchantName ?: "Arenora Esports"
                        val customQrBitmap = remember(appConfig?.upiQrImageBase64) {
                            decodeBase64ToImageBitmap(appConfig?.upiQrImageBase64 ?: "")
                        }
                        val isCrypto = depositMethod == "CRYPTO"

                        ObsidianCard(borderColor = (if (isCrypto) SkyHighlight else EmeraldWin).copy(alpha = 0.5f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (isCrypto) Icons.Default.CurrencyBitcoin else Icons.Default.QrCode2,
                                    contentDescription = null,
                                    tint = if (isCrypto) SkyHighlight else AmberGold
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (isCrypto) "Manual Crypto Deposit (USDT)" else "Manual UPI QR / UTR Deposit",
                                    style = MaterialTheme.typography.titleLarge
                                )
                            }

                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(
                                    selected = !isCrypto,
                                    onClick = {
                                        depositMethod = "UPI"
                                        utrInput = ""
                                    },
                                    label = { Text("UPI QR / UTR") },
                                    modifier = Modifier.testTag("dep_method_upi"),
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = AmberGold,
                                        selectedLabelColor = ObsidianDeep,
                                        containerColor = SlateElevated,
                                        labelColor = TextSecondary
                                    )
                                )
                                FilterChip(
                                    selected = isCrypto,
                                    onClick = {
                                        depositMethod = "CRYPTO"
                                        utrInput = ""
                                    },
                                    label = { Text("Crypto (USDT)") },
                                    modifier = Modifier.testTag("dep_method_crypto"),
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = SkyInfo,
                                        selectedLabelColor = ObsidianDeep,
                                        containerColor = SlateElevated,
                                        labelColor = TextSecondary
                                    )
                                )
                            }

                            Spacer(Modifier.height(8.dp))
                            if (isCrypto) {
                                if (!cryptoEnabled || adminCryptoAddress.isBlank()) {
                                    InfoNoticeBanner("Crypto deposits are not active yet. Please use UPI or ask Admin to publish a Crypto Wallet in Payment Settings.")
                                } else {
                                    Text(
                                        text = "1. Send USDT on $adminCryptoNetwork to the Admin wallet address below.\n2. Enter INR value, Crypto amount sent & Transaction Hash (TxHash).",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        StatusPill(adminCryptoNetwork, SkyHighlight, SkyContainer)
                                        Text(
                                            text = "1 USDT ≈ ${formatInr(cryptoInrRate, true)}",
                                            style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = GoldHighlight)
                                        )
                                    }
                                    Spacer(Modifier.height(10.dp))
                                    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                                        StyledQrCodeBlock(payload = adminCryptoAddress, sizeDp = 150.dp)
                                    }
                                    Spacer(Modifier.height(10.dp))
                                    CopyableChip(
                                        label = "Admin $adminCryptoNetwork Wallet",
                                        value = adminCryptoAddress,
                                        onCopied = { viewModel.showToast(it) },
                                        testTag = "copy_admin_crypto_btn"
                                    )

                                    Spacer(Modifier.height(12.dp))
                                    val amtDouble = depAmountInput.toDoubleOrNull() ?: 0.0
                                    val estUsdt = String.format(Locale.US, "%.2f USDT", amtDouble / cryptoInrRate)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        listOf(500, 1000, 2500, 5000).forEach { amt ->
                                            FilterChip(
                                                selected = depAmountInput == amt.toString(),
                                                onClick = {
                                                    depAmountInput = amt.toString()
                                                    cryptoSentAmountInput = String.format(Locale.US, "%.2f USDT", amt / cryptoInrRate)
                                                },
                                                label = { Text("₹$amt") },
                                                colors = FilterChipDefaults.filterChipColors(
                                                    selectedContainerColor = EmeraldWin,
                                                    selectedLabelColor = ObsidianDeep,
                                                    containerColor = SlateElevated,
                                                    labelColor = TextSecondary
                                                )
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = depAmountInput,
                                        onValueChange = { depAmountInput = it.filter { ch -> ch.isDigit() }.take(6) },
                                        label = { Text("INR Value to Credit (₹${minDep.toInt()} – ₹${maxDep.toInt()})") },
                                        supportingText = { Text("Estimated transfer: ~$estUsdt @ ₹${cryptoInrRate.toInt()}/USDT", color = GoldHighlight) },
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("deposit_amount_input")
                                    )
                                    Spacer(Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = cryptoSentAmountInput,
                                        onValueChange = { cryptoSentAmountInput = it.take(35) },
                                        label = { Text("Crypto Sent (e.g. $estUsdt)") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("deposit_crypto_amount_input")
                                    )
                                    Spacer(Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = utrInput,
                                        onValueChange = { utrInput = it.filter { ch -> ch.isLetterOrDigit() || ch == '-' || ch == '_' }.take(96) },
                                        label = { Text("Blockchain TxHash / Transaction ID") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("deposit_utr_input")
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    PromoCodeDepositBox(
                                        depositAmount = amtDouble,
                                        promoInput = promoInput,
                                        onPromoInputChange = {
                                            promoInput = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(20)
                                            promoError = null
                                        },
                                        appliedPromo = appliedPromo,
                                        promoError = promoError,
                                        activePromos = activePromos,
                                        onApplyCode = { codeToTest ->
                                            promoInput = codeToTest
                                            scope.launch {
                                                viewModel.validatePromoCode(codeToTest, amtDouble)
                                                    .onSuccess {
                                                        appliedPromo = it
                                                        promoError = null
                                                        viewModel.showToast("Promo ${it.code} applied (+${formatInr(it.computeBonusForDeposit(amtDouble))} Bonus)!")
                                                    }
                                                    .onFailure { err ->
                                                        appliedPromo = null
                                                        promoError = err.localizedMessage ?: "Invalid promo code"
                                                    }
                                            }
                                        },
                                        onClearPromo = {
                                            promoInput = ""
                                            appliedPromo = null
                                            promoError = null
                                        }
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    OutlinedButton(
                                        onClick = {
                                            pickReceiptLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                                        },
                                        modifier = Modifier.fillMaxWidth().height(48.dp)
                                    ) {
                                        Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                                        Spacer(Modifier.width(8.dp))
                                        Text(if (receiptBase64.isBlank()) "Attach Transfer Screenshot (Optional)" else "Screenshot Attached")
                                    }
                                    Spacer(Modifier.height(12.dp))
                                    Button(
                                        onClick = {
                                            textToolbar.hide()
                                            focusManager.clearFocus(force = true)
                                            viewModel.submitDeposit(
                                                amount = amtDouble,
                                                utrNumber = utrInput,
                                                upiIdUsed = adminCryptoAddress,
                                                screenshotBase64 = receiptBase64,
                                                userName = user.name,
                                                minDep = minDep,
                                                maxDep = maxDep,
                                                paymentMethod = "CRYPTO",
                                                cryptoNetwork = adminCryptoNetwork,
                                                cryptoAmount = cryptoSentAmountInput.ifBlank { estUsdt },
                                                promoCode = appliedPromo?.code ?: ""
                                            )
                                            utrInput = ""
                                            receiptBase64 = ""
                                            appliedPromo = null
                                            promoInput = ""
                                        },
                                        enabled = !isBusy && amtDouble >= minDep && utrInput.trim().length >= 8,
                                        modifier = Modifier.fillMaxWidth().height(50.dp).testTag("submit_deposit_btn"),
                                        colors = ButtonDefaults.buttonColors(containerColor = SkyInfo, contentColor = ObsidianDeep)
                                    ) {
                                        Icon(Icons.Default.UploadFile, contentDescription = null)
                                        Spacer(Modifier.width(8.dp))
                                        Text("Submit Crypto Deposit", fontWeight = FontWeight.Bold)
                                    }
                                }
                            } else {
                                Text(
                                    text = "1. Scan QR or copy Admin UPI ID. 2. Pay via GPay/PhonePe/Paytm. 3. Submit exact amount & 12-digit UTR below.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary
                                )

                                if (activeUpi.isBlank()) {
                                    Spacer(Modifier.height(12.dp))
                                    InfoNoticeBanner("Admin UPI ID is not configured yet. Please wait for Admin to publish active payment settings.")
                                } else {
                                    Spacer(Modifier.height(14.dp))
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        if (customQrBitmap != null) {
                                            Surface(
                                                shape = RoundedCornerShape(14.dp),
                                                border = BorderStroke(2.dp, AmberGold),
                                                color = SlateElevated
                                            ) {
                                                Image(
                                                    bitmap = customQrBitmap,
                                                    contentDescription = "Admin UPI QR Code",
                                                    contentScale = ContentScale.Fit,
                                                    modifier = Modifier.size(180.dp).padding(6.dp)
                                                )
                                            }
                                        } else {
                                            StyledQrCodeBlock(
                                                payload = "upi://pay?pa=$activeUpi&pn=$merchant&cu=INR",
                                                sizeDp = 160.dp
                                            )
                                        }
                                        Spacer(Modifier.height(8.dp))
                                        Text(merchant, style = MaterialTheme.typography.titleSmall, color = GoldHighlight)
                                    }

                                    Spacer(Modifier.height(12.dp))
                                    CopyableChip(
                                        label = "Active Admin UPI ID",
                                        value = activeUpi,
                                        onCopied = { viewModel.showToast(it) },
                                        testTag = "copy_admin_upi_btn"
                                    )

                                    Spacer(Modifier.height(12.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        listOf(100, 200, 500, 1000).forEach { amt ->
                                            FilterChip(
                                                selected = depAmountInput == amt.toString(),
                                                onClick = { depAmountInput = amt.toString() },
                                                label = { Text("₹$amt") },
                                                colors = FilterChipDefaults.filterChipColors(
                                                    selectedContainerColor = EmeraldWin,
                                                    selectedLabelColor = ObsidianDeep,
                                                    containerColor = SlateElevated,
                                                    labelColor = TextSecondary
                                                )
                                            )
                                        }
                                    }

                                    Spacer(Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = depAmountInput,
                                        onValueChange = { depAmountInput = it.filter { ch -> ch.isDigit() }.take(6) },
                                        label = { Text("Deposit Amount (₹${minDep.toInt()} – ₹${maxDep.toInt()})") },
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("deposit_amount_input")
                                    )

                                    Spacer(Modifier.height(10.dp))
                                    OutlinedTextField(
                                        value = utrInput,
                                        onValueChange = { utrInput = it.filter { ch -> ch.isLetterOrDigit() }.take(24) },
                                        label = { Text("12-Digit UTR / UPI Reference ID") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("deposit_utr_input")
                                    )

                                    val amtDouble = depAmountInput.toDoubleOrNull() ?: 0.0
                                    Spacer(Modifier.height(10.dp))
                                    PromoCodeDepositBox(
                                        depositAmount = amtDouble,
                                        promoInput = promoInput,
                                        onPromoInputChange = {
                                            promoInput = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(20)
                                            promoError = null
                                        },
                                        appliedPromo = appliedPromo,
                                        promoError = promoError,
                                        activePromos = activePromos,
                                        onApplyCode = { codeToTest ->
                                            promoInput = codeToTest
                                            scope.launch {
                                                viewModel.validatePromoCode(codeToTest, amtDouble)
                                                    .onSuccess {
                                                        appliedPromo = it
                                                        promoError = null
                                                        viewModel.showToast("Promo ${it.code} applied (+${formatInr(it.computeBonusForDeposit(amtDouble))} Bonus)!")
                                                    }
                                                    .onFailure { err ->
                                                        appliedPromo = null
                                                        promoError = err.localizedMessage ?: "Invalid promo code"
                                                    }
                                            }
                                        },
                                        onClearPromo = {
                                            promoInput = ""
                                            appliedPromo = null
                                            promoError = null
                                        }
                                    )

                                    Spacer(Modifier.height(10.dp))
                                    OutlinedButton(
                                        onClick = {
                                            pickReceiptLauncher.launch(
                                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                            )
                                        },
                                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("deposit_receipt_picker_btn")
                                    ) {
                                        Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                                        Spacer(Modifier.width(8.dp))
                                        Text(if (receiptBase64.isBlank()) "Attach Payment Screenshot (Optional)" else "Screenshot Attached (Tap to change)")
                                    }

                                    Spacer(Modifier.height(14.dp))
                                    Button(
                                        onClick = {
                                            textToolbar.hide()
                                            focusManager.clearFocus(force = true)
                                            viewModel.submitDeposit(
                                                amount = amtDouble,
                                                utrNumber = utrInput,
                                                upiIdUsed = activeUpi,
                                                screenshotBase64 = receiptBase64,
                                                userName = user.name,
                                                minDep = minDep,
                                                maxDep = maxDep,
                                                paymentMethod = "UPI",
                                                promoCode = appliedPromo?.code ?: ""
                                            )
                                            utrInput = ""
                                            receiptBase64 = ""
                                            appliedPromo = null
                                            promoInput = ""
                                        },
                                        enabled = !isBusy && amtDouble >= minDep && utrInput.trim().length >= 8,
                                        modifier = Modifier.fillMaxWidth().height(50.dp).testTag("submit_deposit_btn"),
                                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                                    ) {
                                        Icon(Icons.Default.UploadFile, contentDescription = null)
                                        Spacer(Modifier.width(8.dp))
                                        Text("Submit Deposit for Verification", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    if (deposits.isNotEmpty()) {
                        item { Text("Your Deposit Requests", style = MaterialTheme.typography.titleMedium) }
                        items(deposits, key = { it.id }) { dep ->
                            val methodTag = dep.paymentMethod.ifBlank { "UPI" }
                            ObsidianCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${formatInr(dep.amount)} ($methodTag) • ${dep.utrNumber.take(22)}", style = MaterialTheme.typography.titleSmall)
                                        if (dep.cryptoAmount.isNotBlank()) {
                                            Text("${dep.cryptoNetwork}: ${dep.cryptoAmount}", style = MaterialTheme.typography.labelSmall, color = SkyHighlight)
                                        }
                                        if (dep.promoCode.isNotBlank() && dep.promoBonusAmount > 0.0) {
                                            Text("Promo ${dep.promoCode}: +${formatInr(dep.promoBonusAmount)} Bonus Cash", style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
                                        }
                                        Text(formatFirestoreTimestamp(dep.createdAt), style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                        if (dep.adminRemark.isNotBlank()) {
                                            Text("Note: ${dep.adminRemark}", style = MaterialTheme.typography.bodySmall, color = SkyInfo)
                                        }
                                    }
                                    StatusPill(
                                        text = dep.status,
                                        color = when (dep.status) {
                                            "APPROVED" -> EmeraldHighlight
                                            "REJECTED" -> CrimsonAlert
                                            else -> GoldHighlight
                                        },
                                        containerColor = when (dep.status) {
                                            "APPROVED" -> EmeraldContainer
                                            "REJECTED" -> CrimsonContainer
                                            else -> AmberContainer
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                WalletModeTab.WITHDRAW -> {
                    item {
                        val gross = wdAmountInput.toDoubleOrNull() ?: 0.0
                        val tds = gross * 0.30
                        val net = (gross - tds).coerceAtLeast(0.0)

                        ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.5f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (payoutMethod == "CRYPTO") Icons.Default.CurrencyBitcoin else Icons.Default.AccountBalance,
                                    contentDescription = null,
                                    tint = if (payoutMethod == "CRYPTO") SkyHighlight else SkyInfo
                                )
                                Spacer(Modifier.width(8.dp))
                                Text("Manual Bank / UPI / Crypto Payout", style = MaterialTheme.typography.titleLarge)
                            }
                            Spacer(Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf("UPI", "BANK", "CRYPTO").forEach { method ->
                                    FilterChip(
                                        selected = payoutMethod == method,
                                        onClick = { payoutMethod = method },
                                        label = { Text(method) },
                                        modifier = Modifier.testTag("wd_method_${method.lowercase()}"),
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = if (method == "CRYPTO") SkyInfo else AmberGold,
                                            selectedLabelColor = ObsidianDeep,
                                            containerColor = SlateElevated,
                                            labelColor = TextSecondary
                                        )
                                    )
                                }
                            }

                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = wdAmountInput,
                                onValueChange = { wdAmountInput = it.filter { ch -> ch.isDigit() }.take(6) },
                                label = { Text("Withdraw Gross Amount (₹${minWd.toInt()} – ₹${maxWd.toInt()})") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("wd_amount_input")
                            )

                            Spacer(Modifier.height(10.dp))
                            when (payoutMethod) {
                                "UPI" -> {
                                    OutlinedTextField(
                                        value = wdUpiInput,
                                        onValueChange = { wdUpiInput = it.take(100) },
                                        label = { Text("Your Payout UPI ID") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("wd_upi_input")
                                    )
                                }
                                "BANK" -> {
                                    OutlinedTextField(
                                        value = wdBankAccInput,
                                        onValueChange = { wdBankAccInput = it.filter { ch -> ch.isDigit() }.take(24) },
                                        label = { Text("Bank Account Number") },
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("wd_bank_acc_input")
                                    )
                                    Spacer(Modifier.height(8.dp))
                                    OutlinedTextField(
                                        value = wdBankIfscInput,
                                        onValueChange = { wdBankIfscInput = it.uppercase().take(15) },
                                        label = { Text("IFSC Code") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("wd_ifsc_input")
                                    )
                                }
                                else -> {
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        listOf("USDT (TRC20)", "USDT (BEP20)", "TON").forEach { netOpt ->
                                            FilterChip(
                                                selected = wdCryptoNetwork == netOpt,
                                                onClick = { wdCryptoNetwork = netOpt },
                                                label = { Text(netOpt, style = MaterialTheme.typography.labelSmall) }
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    OutlinedTextField(
                                        value = wdCryptoAddress,
                                        onValueChange = { wdCryptoAddress = it.take(140) },
                                        label = { Text("Your $wdCryptoNetwork Receiving Address") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth().testTag("wd_crypto_addr_input")
                                    )
                                }
                            }

                            Spacer(Modifier.height(12.dp))
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = SlateElevated,
                                border = BorderStroke(1.dp, SlateBorder)
                            ) {
                                Column(modifier = Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("Gross Withdrawal", color = TextSecondary, style = MaterialTheme.typography.bodySmall)
                                        Text(formatInr(gross, true), style = TabularNumberStyle)
                                    }
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("TDS (30% u/s 194BA)", color = CrimsonAlert, style = MaterialTheme.typography.bodySmall)
                                        Text("-${formatInr(tds, true)}", style = TabularNumberStyle.copy(color = CrimsonAlert))
                                    }
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("Net Payout to You", color = EmeraldHighlight, style = MaterialTheme.typography.titleSmall)
                                        val cryptoEst = if (payoutMethod == "CRYPTO") {
                                            " (~${String.format(Locale.US, "%.2f", net / cryptoInrRate)} USDT)"
                                        } else ""
                                        Text("${formatInr(net, true)}$cryptoEst", style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = EmeraldHighlight))
                                    }
                                }
                            }

                            Spacer(Modifier.height(14.dp))
                            Button(
                                onClick = {
                                    textToolbar.hide()
                                    focusManager.clearFocus(force = true)
                                    viewModel.submitWithdrawal(
                                        grossAmount = gross,
                                        payoutMethod = payoutMethod,
                                        upiId = wdUpiInput,
                                        bankAccount = wdBankAccInput,
                                        bankIfsc = wdBankIfscInput,
                                        minWithdraw = minWd,
                                        maxWithdraw = maxWd,
                                        cryptoNetwork = wdCryptoNetwork,
                                        cryptoAddress = wdCryptoAddress
                                    )
                                },
                                enabled = !isBusy && gross >= minWd && gross <= user.winningBalance,
                                modifier = Modifier.fillMaxWidth().height(50.dp).testTag("submit_withdraw_btn"),
                                colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                            ) {
                                Text("Request Manual Payout (${formatInr(net)})", fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    if (withdrawals.isNotEmpty()) {
                        item { Text("Your Withdrawal Requests", style = MaterialTheme.typography.titleMedium) }
                        items(withdrawals, key = { it.id }) { wd ->
                            ObsidianCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${wd.payoutMethod} • Net ${formatInr(wd.netPayoutAmount)} (Gross ${formatInr(wd.grossAmount)})", style = MaterialTheme.typography.titleSmall)
                                        if (wd.payoutMethod == "CRYPTO" && wd.cryptoAddress.isNotBlank()) {
                                            Text("${wd.cryptoNetwork}: ${wd.cryptoAddress.take(26)}...", style = MaterialTheme.typography.labelSmall, color = SkyHighlight)
                                        }
                                        Text(formatFirestoreTimestamp(wd.createdAt), style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                                        if (wd.payoutUtr.isNotBlank()) {
                                            Text("Payout Ref: ${wd.payoutUtr}", style = MaterialTheme.typography.bodySmall, color = EmeraldHighlight)
                                        }
                                        if (wd.adminRemark.isNotBlank()) {
                                            Text("Note: ${wd.adminRemark}", style = MaterialTheme.typography.bodySmall, color = SkyInfo)
                                        }
                                    }
                                    StatusPill(
                                        text = wd.status,
                                        color = when (wd.status) {
                                            "APPROVED" -> EmeraldHighlight
                                            "REJECTED" -> CrimsonAlert
                                            else -> GoldHighlight
                                        },
                                        containerColor = when (wd.status) {
                                            "APPROVED" -> EmeraldContainer
                                            "REJECTED" -> CrimsonContainer
                                            else -> AmberContainer
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                WalletModeTab.PASSBOOK -> {
                    item {
                        val totalTds = withdrawals.filter { it.status == "APPROVED" }.sumOf { it.tdsAmount }
                        ObsidianCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.ReceiptLong, contentDescription = null, tint = AmberGold)
                                    Spacer(Modifier.width(8.dp))
                                    Text("Total TDS Paid (194BA)", style = MaterialTheme.typography.titleSmall)
                                }
                                Text(formatInr(totalTds, true), style = TabularNumberStyle.copy(fontWeight = FontWeight.Bold, color = GoldHighlight))
                            }
                        }
                    }

                    if (transactions.isEmpty()) {
                        item { InfoNoticeBanner("Your wallet ledger is empty.") }
                    } else {
                        items(transactions, key = { it.id }) { tx ->
                            val isCredit = tx.type in listOf("DEPOSIT", "TOURNAMENT_WIN", "GAME_WIN", "WITHDRAWAL_REFUND", "REFERRAL_BONUS", "ADMIN_BONUS", "PROMO_BONUS")
                            ObsidianCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(tx.description, style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                        Text(
                                            text = "${tx.type} • ${tx.walletBucket} • ${formatFirestoreTimestamp(tx.createdAt)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TextSecondary
                                        )
                                    }
                                    Spacer(Modifier.width(8.dp))
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text(
                                            text = "${if (isCredit) "+" else "-"}${formatInr(tx.amount)}",
                                            style = TabularNumberStyle.copy(
                                                fontWeight = FontWeight.Bold,
                                                color = if (isCredit) EmeraldHighlight else GoldHighlight
                                            )
                                        )
                                        Text(tx.status, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PromoCodeDepositBox(
    depositAmount: Double,
    promoInput: String,
    onPromoInputChange: (String) -> Unit,
    appliedPromo: PromoCode?,
    promoError: String?,
    activePromos: List<PromoCode>,
    onApplyCode: (String) -> Unit,
    onClearPromo: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = SlateElevated.copy(alpha = 0.8f),
        border = BorderStroke(1.dp, if (appliedPromo != null) EmeraldWin else SlateBorder)
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.LocalOffer, contentDescription = null, tint = AmberGold, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Promo Code (Extra Bonus Cash)", style = MaterialTheme.typography.labelLarge, color = GoldHighlight)
            }
            if (activePromos.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(activePromos.take(5), key = { it.code }) { promo ->
                        val label = if (promo.bonusType == "FLAT") "${promo.code} (+₹${promo.bonusValue.toInt()})"
                        else "${promo.code} (+${promo.bonusValue.toInt()}%)"
                        FilterChip(
                            selected = appliedPromo?.code == promo.code,
                            onClick = { onApplyCode(promo.code) },
                            label = { Text(label, style = MaterialTheme.typography.labelSmall) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = EmeraldWin,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateCard,
                                labelColor = GoldHighlight
                            )
                        )
                    }
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = promoInput,
                    onValueChange = onPromoInputChange,
                    label = { Text("Enter Promo Code") },
                    singleLine = true,
                    modifier = Modifier.weight(1f).testTag("deposit_promo_input")
                )
                if (appliedPromo != null) {
                    OutlinedButton(onClick = onClearPromo, modifier = Modifier.height(52.dp)) {
                        Text("Clear", color = CrimsonAlert)
                    }
                } else {
                    Button(
                        onClick = { onApplyCode(promoInput) },
                        enabled = promoInput.trim().length >= 3,
                        modifier = Modifier.height(52.dp).testTag("deposit_promo_apply_btn"),
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep)
                    ) {
                        Text("Apply", fontWeight = FontWeight.Bold)
                    }
                }
            }
            appliedPromo?.let { promo ->
                val bonus = promo.computeBonusForDeposit(depositAmount)
                Text(
                    text = if (bonus > 0.0) {
                        "Applied ${promo.code}: +${formatInr(bonus)} Bonus Cash will credit on deposit approval."
                    } else {
                        "Code ${promo.code} requires minimum deposit ${formatInr(promo.minDeposit)}."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = if (bonus > 0.0) EmeraldHighlight else GoldHighlight
                )
            }
            if (!promoError.isNullOrBlank()) {
                Text(promoError, style = MaterialTheme.typography.bodySmall, color = CrimsonAlert)
            }
        }
    }
}
