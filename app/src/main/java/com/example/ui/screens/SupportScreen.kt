package com.example.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.ArenoraCompliance
import com.example.data.UserProfile
import com.example.ui.ArenoraViewModel
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.formatFirestoreTimestamp
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.EmeraldContainer
import com.example.ui.theme.EmeraldHighlight
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.SlateCard
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun SupportScreen(
    user: UserProfile,
    viewModel: ArenoraViewModel,
    modifier: Modifier = Modifier
) {
    val tickets by viewModel.userTickets.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    var category by remember { mutableStateOf("Deposit") }
    var refId by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var expandedFaqId by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            ObsidianCard(borderColor = SkyInfo.copy(alpha = 0.45f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.SupportAgent, contentDescription = null, tint = SkyInfo)
                    Spacer(Modifier.width(8.dp))
                    Text("Raise Support Ticket", style = MaterialTheme.typography.titleLarge)
                }
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("Deposit", "Withdrawal", "Tournament", "KYC").forEach { cat ->
                        FilterChip(
                            selected = category == cat,
                            onClick = { category = cat },
                            label = { Text(cat) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AmberGold,
                                selectedLabelColor = ObsidianDeep,
                                containerColor = SlateElevated,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = refId,
                    onValueChange = { refId = it.take(60) },
                    label = { Text("UTR / Match / Ticket Ref ID (Optional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("support_ref_input")
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = subject,
                    onValueChange = { subject = it.take(120) },
                    label = { Text("Subject") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("support_subject_input")
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = message,
                    onValueChange = { message = it.take(1500) },
                    label = { Text("Describe your issue clearly") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth().testTag("support_message_input")
                )
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = {
                        viewModel.createSupportTicket(user.name, category, refId, subject, message)
                        refId = ""
                        subject = ""
                        message = ""
                    },
                    enabled = !isBusy && subject.trim().length >= 3 && message.trim().length >= 5,
                    modifier = Modifier.fillMaxWidth().height(50.dp).testTag("support_submit_btn"),
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                ) {
                    Icon(Icons.Default.Send, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Submit Ticket", fontWeight = FontWeight.Bold)
                }
            }
        }

        if (tickets.isNotEmpty()) {
            item { Text("Your Tickets", style = MaterialTheme.typography.titleMedium) }
            items(tickets, key = { it.id }) { t ->
                ObsidianCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(t.subject, style = MaterialTheme.typography.titleSmall)
                            Text("${t.category} • ${formatFirestoreTimestamp(t.createdAt)}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                        StatusPill(
                            text = t.status,
                            color = if (t.status == "CLOSED") EmeraldHighlight else GoldHighlight,
                            containerColor = if (t.status == "CLOSED") EmeraldContainer else AmberContainer
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(t.message, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                    if (t.adminReply.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = "Admin Reply: ${t.adminReply}",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                            color = SkyInfo
                        )
                    }
                }
            }
        }

        item { Text("FAQs & Fair-Play Rules", style = MaterialTheme.typography.titleMedium) }
        items(ArenoraCompliance.faqs, key = { it.id }) { faq ->
            val expanded = expandedFaqId == faq.id
            ObsidianCard(
                modifier = Modifier.clickable {
                    expandedFaqId = if (expanded) null else faq.id
                }
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(faq.category, style = MaterialTheme.typography.labelSmall, color = GoldHighlight)
                        Text(faq.question, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
                    }
                    Icon(
                        imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = if (expanded) "Collapse" else "Expand",
                        tint = AmberGold
                    )
                }
                if (expanded) {
                    Spacer(Modifier.height(8.dp))
                    Text(faq.answer, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                }
            }
        }
    }
}
