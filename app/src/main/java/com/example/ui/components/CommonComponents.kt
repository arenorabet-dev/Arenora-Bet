package com.example.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.data.ArenoraCompliance
import com.example.ui.ToastBanner
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CrimsonContainer
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyContainer
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.TabularNumberStyle
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.google.firebase.Timestamp
import java.io.ByteArrayOutputStream
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max

fun formatInr(amount: Double, showDecimals: Boolean = false): String {
    val formatter = NumberFormat.getNumberInstance(Locale("en", "IN"))
    formatter.maximumFractionDigits = if (showDecimals) 2 else 0
    formatter.minimumFractionDigits = if (showDecimals) 2 else 0
    return "₹${formatter.format(amount)}"
}

fun formatFirestoreTimestamp(timestamp: Timestamp?): String {
    val millis = timestamp?.toDate()?.time ?: return "Just now"
    val sdf = SimpleDateFormat("dd MMM, hh:mm a", Locale.US)
    return sdf.format(Date(millis))
}

fun encodeUriToBase64(context: Context, uri: Uri): String? {
    return try {
        val rawBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: return null

        val maxSide = 720
        val scale = max(rawBitmap.width, rawBitmap.height).toFloat() / maxSide
        val scaled = if (scale > 1f) {
            Bitmap.createScaledBitmap(
                rawBitmap,
                (rawBitmap.width / scale).toInt().coerceAtLeast(1),
                (rawBitmap.height / scale).toInt().coerceAtLeast(1),
                true
            )
        } else {
            rawBitmap
        }

        var quality = 72
        var bytes: ByteArray
        do {
            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
            bytes = out.toByteArray()
            quality -= 12
        } while (bytes.size > 200_000 && quality >= 20)

        val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
        if (encoded.length <= 280_000) encoded else null
    } catch (_: Exception) {
        null
    }
}

fun decodeBase64ToImageBitmap(base64: String): ImageBitmap? {
    if (base64.isBlank()) return null
    return try {
        val clean = base64.substringAfter("base64,", base64)
        val bytes = Base64.decode(clean, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    } catch (_: Exception) {
        null
    }
}

@Composable
fun ObsidianCard(
    modifier: Modifier = Modifier,
    containerColor: Color = SlateCard,
    borderColor: Color = SlateBorder,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = containerColor,
        border = BorderStroke(1.dp, borderColor),
        tonalElevation = 2.dp
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            content = content
        )
    }
}

@Composable
fun StatusPill(
    text: String,
    color: Color,
    containerColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(50),
        color = containerColor,
        border = BorderStroke(1.dp, color.copy(alpha = 0.45f))
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = color,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun CopyableChip(
    label: String,
    value: String,
    onCopied: (String) -> Unit,
    modifier: Modifier = Modifier,
    testTag: String = "copy_chip"
) {
    val clipboard = LocalClipboardManager.current
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable {
                clipboard.setText(AnnotatedString(value))
                onCopied("Copied $label to clipboard")
            }
            .testTag(testTag),
        color = SlateElevated,
        border = BorderStroke(1.dp, SlateBorder),
        shape = RoundedCornerShape(10.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = value,
                    style = TabularNumberStyle.copy(
                        color = TextPrimary,
                        fontWeight = FontWeight.SemiBold
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(8.dp))
            Icon(
                imageVector = Icons.Default.ContentCopy,
                contentDescription = "Copy $label",
                tint = AmberGold,
                modifier = Modifier.size(18.dp)
            )
        }
    }
}

@Composable
fun StyledQrCodeBlock(
    payload: String,
    sizeDp: Dp = 156.dp,
    modifier: Modifier = Modifier
) {
    val safePayload = payload.ifBlank { "upi://pay?pa=arenora@upi" }
    Surface(
        modifier = modifier,
        color = Color.White,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(2.dp, AmberGold.copy(alpha = 0.7f))
    ) {
        Box(
            modifier = Modifier.padding(10.dp),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.size(sizeDp)) {
                val grid = 21
                val cell = size.width / grid
                val seed = abs(safePayload.hashCode())

                fun drawFinder(startX: Int, startY: Int) {
                    for (r in 0..6) {
                        for (c in 0..6) {
                            val isEdge = r == 0 || r == 6 || c == 0 || c == 6
                            val isCore = r in 2..4 && c in 2..4
                            if (isEdge || isCore) {
                                drawRect(
                                    color = ObsidianDeep,
                                    topLeft = Offset((startX + c) * cell, (startY + r) * cell),
                                    size = Size(cell + 0.4f, cell + 0.4f)
                                )
                            }
                        }
                    }
                }

                drawFinder(0, 0)
                drawFinder(grid - 7, 0)
                drawFinder(0, grid - 7)

                for (r in 0 until grid) {
                    for (c in 0 until grid) {
                        val inTopLeft = r < 8 && c < 8
                        val inTopRight = r < 8 && c >= grid - 8
                        val inBottomLeft = r >= grid - 8 && c < 8
                        if (!inTopLeft && !inTopRight && !inBottomLeft) {
                            val bit = ((seed xor (r * 31 + c * 17) xor (safePayload.getOrElse((r + c) % safePayload.length) { 'A' }.code)) and 1) == 1
                            val timing = (r == 6 && c % 2 == 0) || (c == 6 && r % 2 == 0)
                            if (bit || timing) {
                                drawRect(
                                    color = ObsidianDeep,
                                    topLeft = Offset(c * cell, r * cell),
                                    size = Size(cell + 0.4f, cell + 0.4f)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun MandatoryTcGateRow(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    onOpenTermsModal: () -> Unit,
    label: String = "I agree to the Terms & Conditions, Privacy Policy, and 30% TDS Rules",
    testTag: String = "tc_checkbox"
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = if (checked) EmeraldContainer.copy(alpha = 0.25f) else SlateSurface,
        border = BorderStroke(1.dp, if (checked) EmeraldWin.copy(alpha = 0.6f) else SlateBorder)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Checkbox(
                checked = checked,
                onCheckedChange = onCheckedChange,
                modifier = Modifier.testTag(testTag),
                colors = CheckboxDefaults.colors(
                    checkedColor = EmeraldWin,
                    uncheckedColor = AmberGold,
                    checkmarkColor = ObsidianDeep
                )
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextPrimary
                )
                TextButton(
                    onClick = onOpenTermsModal,
                    modifier = Modifier.testTag("${testTag}_read_btn")
                ) {
                    Icon(
                        imageVector = Icons.Default.Gavel,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp),
                        tint = AmberGold
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = "Read Full T&C, Privacy & Tax Rules",
                        color = GoldHighlight,
                        style = MaterialTheme.typography.labelLarge
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TermsAndConditionsSheet(
    onDismiss: () -> Unit,
    onAccept: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SlateSurface,
        contentColor = TextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
                .verticalScroll(rememberScrollState())
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Gavel, contentDescription = null, tint = AmberGold)
                    Spacer(Modifier.width(8.dp))
                    Text("Terms, Privacy & Tax Compliance", style = MaterialTheme.typography.headlineSmall)
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Close T&C modal")
                }
            }
            Spacer(Modifier.height(12.dp))
            Text(
                text = ArenoraCompliance.TERMS_AND_PRIVACY_TEXT,
                style = MaterialTheme.typography.bodyMedium,
                color = TextSecondary
            )
            Spacer(Modifier.height(20.dp))
            Button(
                onClick = onAccept,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag("tc_modal_accept_button"),
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
            ) {
                Text("Accept & Check T&C Box", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun ArenoraToastOverlay(
    toast: ToastBanner?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    AnimatedVisibility(
        visible = toast != null,
        enter = slideInVertically { -it } + fadeIn(),
        exit = slideOutVertically { -it } + fadeOut(),
        modifier = modifier
    ) {
        if (toast != null) {
            val bg = if (toast.isError) CrimsonContainer else EmeraldContainer
            val border = if (toast.isError) CrimsonAlert else EmeraldWin
            val icon = if (toast.isError) Icons.Default.Error else Icons.Default.CheckCircle
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .clickable { onDismiss() },
                shape = RoundedCornerShape(12.dp),
                color = bg,
                border = BorderStroke(1.dp, border),
                shadowElevation = 8.dp
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(icon, contentDescription = null, tint = border, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = toast.message,
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                        color = TextPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Dismiss notification",
                        tint = TextSecondary,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun InfoNoticeBanner(text: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = SkyContainer.copy(alpha = 0.35f),
        border = BorderStroke(1.dp, SkyInfo.copy(alpha = 0.45f))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.Top
        ) {
            Icon(
                imageVector = Icons.Default.Info,
                contentDescription = "Compliance notice",
                tint = SkyInfo,
                modifier = Modifier.size(18.dp)
            )
            Spacer(Modifier.width(10.dp))
            Text(
                text = text,
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary
            )
        }
    }
}

@Composable
fun PasswordStrengthBar(
    password: String,
    modifier: Modifier = Modifier
) {
    val score = rememberPasswordScore(password)
    val (label, color) = when {
        password.isEmpty() -> "Min 8 chars" to TextSecondary
        score <= 1 -> "Weak" to CrimsonAlert
        score == 2 -> "Fair" to AmberGold
        score == 3 -> "Good" to GoldHighlight
        else -> "Strong" to EmeraldWin
    }

    Column(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            for (segment in 1..4) {
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .height(5.dp),
                    shape = RoundedCornerShape(3.dp),
                    color = if (score >= segment) color else SlateBorder
                ) {}
            }
            Spacer(Modifier.width(4.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = color
            )
        }
    }
}

private fun rememberPasswordScore(password: String): Int {
    if (password.isEmpty()) return 0
    var score = 0
    if (password.length >= 8) score++
    if (password.any { it.isUpperCase() } && password.any { it.isLowerCase() }) score++
    if (password.any { it.isDigit() }) score++
    if (password.any { !it.isLetterOrDigit() } || password.length >= 12) score++
    return score
}

