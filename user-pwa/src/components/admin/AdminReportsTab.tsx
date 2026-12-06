import { useState } from "react";
import { Timestamp } from "firebase/firestore";
import { FileText, LifeBuoy, Send } from "lucide-react";
import { SupportTicket, formatTs } from "../../types";
import { replySupportTicket } from "./adminService";

export interface AuditLogItem {
  id: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  details: string;
  createdAt?: Timestamp | null;
}

interface Props {
  tickets: SupportTicket[];
  logs: AuditLogItem[];
  notify: (msg: string, isError?: boolean) => void;
}

const PAGE_SIZE = 12;

export function AdminReportsTab({ tickets, logs, notify }: Props) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const slice = logs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Support Tickets */}
      <div className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <LifeBuoy className="h-4 w-4 text-[#7C83FF]" />
            <span>Player Support Tickets</span>
          </div>
          <span className="text-xs text-[#8F8CB8]">{tickets.length} Total</span>
        </div>

        {tickets.length === 0 ? (
          <div className="rounded-xl bg-[#15123A] p-5 text-center text-xs text-[#8F8CB8]">
            No support tickets submitted yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-xs text-white">
                      {t.subject} &bull; <span className="text-[#7C83FF]">{t.userName}</span>
                    </div>
                    <div className="text-[11px] text-[#8F8CB8]">
                      {t.category} &bull; {formatTs(t.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      t.status === "CLOSED"
                        ? "bg-[#22C55E]/20 text-[#22C55E]"
                        : "bg-[#FFC933]/20 text-[#FFC933]"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <p className="text-xs text-white/90">{t.message}</p>
                {t.adminReply && (
                  <p className="rounded-lg bg-[#0D0B24] px-3 py-2 text-[11px] text-[#22C55E]">
                    Admin Reply: {t.adminReply}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    value={replies[t.id] ?? t.adminReply ?? ""}
                    onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })}
                    placeholder="Write reply to player..."
                    className="flex-1 min-w-[180px] rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      replySupportTicket(t.id, replies[t.id] || t.adminReply || "Resolved", false)
                        .then(() => notify("Reply sent!"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-[#7C83FF] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Send className="h-3 w-3" /> Reply
                  </button>
                  {t.status !== "CLOSED" && (
                    <button
                      type="button"
                      onClick={() =>
                        replySupportTicket(t.id, replies[t.id] || t.adminReply || "Closed by Admin", true)
                          .then(() => notify("Ticket closed!"))
                          .catch((e) => notify((e as Error).message, true))
                      }
                      className="rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0D0B24]"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Logs */}
      <div className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <FileText className="h-4 w-4 text-[#FFC933]" />
            <span>Admin Audit Logs</span>
          </div>
          <span className="text-xs text-[#8F8CB8]">{logs.length} Entries</span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/[0.06]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#15123A] text-[10px] uppercase text-[#8F8CB8]">
              <tr>
                <th className="px-3.5 py-2.5">Action</th>
                <th className="px-3.5 py-2.5">Details</th>
                <th className="px-3.5 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody>
              {slice.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[#8F8CB8]">
                    No audit log activity recorded yet.
                  </td>
                </tr>
              ) : (
                slice.map((l, idx) => (
                  <tr key={l.id} className={idx % 2 === 0 ? "bg-[#1B1744]" : "bg-[#15123A]/70"}>
                    <td className="px-3.5 py-2.5 font-display text-[11px] font-bold text-[#7C83FF]">
                      {l.action}
                    </td>
                    <td className="px-3.5 py-2.5 text-white/90">{l.details}</td>
                    <td className="px-3.5 py-2.5 text-[#8F8CB8] whitespace-nowrap">
                      {formatTs(l.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-xl bg-[#15123A] px-3 py-1.5 font-bold text-white disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-[#8F8CB8]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl bg-[#15123A] px-3 py-1.5 font-bold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
