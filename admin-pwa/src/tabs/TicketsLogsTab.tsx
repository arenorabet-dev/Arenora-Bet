import { useState } from "react";
import { AuditLog, SupportTicket, formatTs } from "../types";
import { replyTicket } from "../services/adminFirestore";

interface Props {
  tickets: SupportTicket[];
  logs: AuditLog[];
  notify: (msg: string, isError?: boolean) => void;
}

export function TicketsLogsTab({ tickets, logs, notify }: Props) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white">Support Tickets ({tickets.length})</h3>
        {tickets.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">No support tickets.</div>
        ) : (
          tickets.map((t) => {
            const replyText = replies[t.id] ?? t.adminReply ?? "";
            return (
              <div key={t.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white">{t.userName} &bull; {t.category}</div>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">{t.status}</span>
                </div>
                <div className="text-sm font-semibold text-amber-300">{t.subject}</div>
                <div className="text-xs text-slate-400">{t.message}</div>
                <textarea
                  value={replyText}
                  onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })}
                  rows={2}
                  placeholder="Admin Reply..."
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={busy || !replyText.trim()}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await replyTicket(t.id, replyText, false);
                        notify("Reply sent.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950"
                  >
                    Send Reply
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await replyTicket(t.id, replyText, true);
                        notify("Ticket closed.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950"
                  >
                    Close Ticket
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-base font-bold text-white">Audit Logs ({logs.length})</h3>
        {logs.map((l) => (
          <div key={l.id} className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 text-xs">
            <div className="font-bold text-sky-400">
              {l.action} &bull; {formatTs(l.createdAt)}
            </div>
            <div className="mt-0.5 text-slate-200">{l.details}</div>
            <div className="mt-0.5 text-slate-500">By: {l.adminEmail} | Target: {l.targetUserId}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
