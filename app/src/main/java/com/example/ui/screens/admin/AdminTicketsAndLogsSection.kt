package com.example.ui.screens.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.ArenoraViewModel
import com.example.ui.components.InfoNoticeBanner
import com.example.ui.components.ObsidianCard
import com.example.ui.components.StatusPill
import com.example.ui.components.formatFirestoreTimestamp
import com.example.ui.theme.AmberContainer
import com.example.ui.theme.EmeraldWin
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SkyInfo
import com.example.ui.theme.TextSecondary

@Composable
fun AdminTicketsAndLogsSection(viewModel: ArenoraViewModel) {
    val tickets by viewModel.allTickets.collectAsStateWithLifecycle()
    val logs by viewModel.auditLogs.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { Text("Support Tickets (${tickets.size})", style = MaterialTheme.typography.titleMedium) }
        if (tickets.isEmpty()) {
            item { InfoNoticeBanner("No support tickets raised yet.") }
        } else {
            items(tickets, key = { it.id }) { t ->
                var reply by remember(t.id, t.adminReply) { mutableStateOf(t.adminReply) }
                ObsidianCard {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("${t.userName} • ${t.category}", style = MaterialTheme.typography.titleSmall)
                        StatusPill(t.status, GoldHighlight, AmberContainer)
                    }
                    Text(t.subject, style = MaterialTheme.typography.bodyMedium, color = GoldHighlight)
                    Text(t.message, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = reply,
                        onValueChange = { reply = it.take(1500) },
                        label = { Text("Admin Reply") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { viewModel.adminReplyTicket(t.id, reply, closeTicket = false) },
                            enabled = !isBusy && reply.trim().isNotEmpty(),
                            modifier = Modifier.weight(1f).height(44.dp)
                        ) { Text("Send Reply") }
                        Button(
                            onClick = { viewModel.adminReplyTicket(t.id, reply, closeTicket = true) },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldWin, contentColor = ObsidianDeep)
                        ) { Text("Close Ticket") }
                    }
                }
            }
        }

        item { Text("Admin Audit Logs (${logs.size})", style = MaterialTheme.typography.titleMedium) }
        items(logs, key = { it.id }) { log ->
            ObsidianCard {
                Text("${log.action} • ${formatFirestoreTimestamp(log.createdAt)}", style = MaterialTheme.typography.labelLarge, color = SkyInfo)
                Text(log.details, style = MaterialTheme.typography.bodySmall)
                Text("By: ${log.adminEmail} | Target: ${log.targetUserId}", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            }
        }
    }
}
