import { useEffect, useState } from "react";
import { GameFilterItem } from "../types";
import { CheckboxRow } from "./ui/CheckboxRow";
import { Modal } from "./ui/Modal";

interface SelectGamesModalProps {
  open: boolean;
  onClose: () => void;
  games: GameFilterItem[];
  selectedIds: string[];
  onApply: (nextIds: string[]) => void;
}

export function SelectGamesModal({
  open,
  onClose,
  games,
  selectedIds,
  onApply
}: SelectGamesModalProps) {
  const [draft, setDraft] = useState<string[]>(selectedIds);

  useEffect(() => {
    if (open) setDraft(selectedIds);
  }, [open, selectedIds]);

  const activeGames = games.filter((g) => g.active);

  function toggleId(id: string) {
    setDraft((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Select Games"
      subtitle="Filter tournaments & save your preferences"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setDraft(activeGames.map((g) => g.id))}
            className="rounded-xl bg-[#241F57] px-3 py-1.5 font-semibold text-[#7C83FF] hover:text-white transition"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => setDraft([])}
            className="rounded-xl bg-[#15123A] px-3 py-1.5 font-semibold text-[#8F8CB8] hover:text-white transition"
          >
            Clear All
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {activeGames.map((g) => (
            <CheckboxRow
              key={g.id}
              label={g.name}
              badge={g.badge}
              checked={draft.includes(g.id)}
              onToggle={() => toggleId(g.id)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
          className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(124,131,255,0.35)] gaming-glow-btn"
        >
          Apply Filters ({draft.length === 0 ? "All" : draft.length})
        </button>
      </div>
    </Modal>
  );
}
