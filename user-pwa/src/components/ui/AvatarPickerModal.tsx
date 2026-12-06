import React, { useRef, useState } from "react";
import { Camera, Check, Sparkles, Upload, X } from "lucide-react";
import {
  PRESET_GAMING_AVATARS,
  cropAndCompressAvatarToWebP
} from "../../utils/avatars";
import { AvatarDisplay } from "./AvatarDisplay";

interface AvatarPickerModalProps {
  open: boolean;
  currentAvatarUrl?: string;
  userName: string;
  onClose: () => void;
  onSavePreset: (presetUrl: string) => Promise<void>;
  onSaveUploadedFile: (blob: Blob, dataUrl: string) => Promise<void>;
}

export function AvatarPickerModal({
  open,
  currentAvatarUrl,
  userName,
  onClose,
  onSavePreset,
  onSaveUploadedFile
}: AvatarPickerModalProps) {
  const [tab, setTab] = useState<"PRESETS" | "UPLOAD">("PRESETS");
  const [selectedPreset, setSelectedPreset] = useState<string>(currentAvatarUrl || "");
  const [uploadPreview, setUploadPreview] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const processed = await cropAndCompressAvatarToWebP(file);
      setUploadPreview(processed);
      setTab("UPLOAD");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    setError("");
    setSaving(true);
    try {
      if (tab === "UPLOAD") {
        if (!uploadPreview) {
          setError("Please select an image first.");
          setSaving(false);
          return;
        }
        await onSaveUploadedFile(uploadPreview.blob, uploadPreview.dataUrl);
      } else {
        if (!selectedPreset) {
          setError("Please select a preset avatar.");
          setSaving(false);
          return;
        }
        await onSavePreset(selectedPreset);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save avatar.");
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = tab === "UPLOAD" ? uploadPreview?.dataUrl || currentAvatarUrl : selectedPreset || currentAvatarUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060516]/85 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#15123A] border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-[#1B1744]">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#FFC933]" />
            <h3 className="font-display text-sm font-bold text-white uppercase tracking-wide">
              Edit Profile Avatar
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar picker"
            className="touch-target rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#8F8CB8] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {/* Preview + tabs */}
          <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#1B1744] border border-white/10">
            <AvatarDisplay
              name={userName}
              avatarUrl={previewUrl}
              sizeClass="h-16 w-16"
              textSizeClass="text-2xl"
              roundedClass="rounded-2xl"
              className="border-2 border-[#FFC933]/60 shadow-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{userName}</p>
              <p className="text-[11px] text-[#8F8CB8] mt-0.5">
                Shown on Header, Profile, Rank leaderboard &amp; Tournaments
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0D0B24] border border-white/10">
            <button
              type="button"
              onClick={() => setTab("PRESETS")}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                tab === "PRESETS"
                  ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white"
                  : "text-[#8F8CB8] hover:text-white"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              16 Gaming Presets
            </button>
            <button
              type="button"
              onClick={() => setTab("UPLOAD")}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                tab === "UPLOAD"
                  ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white"
                  : "text-[#8F8CB8] hover:text-white"
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Photo
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          {tab === "PRESETS" ? (
            <div className="grid grid-cols-4 gap-2.5">
              {PRESET_GAMING_AVATARS.map((preset) => {
                const active = selectedPreset === preset.dataUri;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPreset(preset.dataUri)}
                    className={`relative rounded-2xl p-1 border transition-all ${
                      active
                        ? "border-[#FFC933] bg-[#FFC933]/15 scale-[1.03] shadow-[0_0_16px_rgba(255,201,51,0.35)]"
                        : "border-white/10 bg-[#1B1744] hover:border-white/25"
                    }`}
                  >
                    <img
                      src={preset.dataUri}
                      alt={preset.label}
                      className="w-full aspect-square rounded-xl object-cover"
                    />
                    <span className="block text-[9px] font-semibold text-white/85 truncate mt-1 text-center">
                      {preset.label}
                    </span>
                    {active && (
                      <span className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-[#FFC933] text-[#0D0B24] flex items-center justify-center shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-[#7C83FF]/45 bg-[#1B1744] hover:border-[#7C83FF] py-7 px-4 flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <div className="h-12 w-12 rounded-2xl bg-[#7C83FF]/20 text-[#7C83FF] flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-white">
                  {uploadPreview ? "Choose Different Photo" : "Tap to Pick Gallery or Camera Photo"}
                </p>
                <p className="text-[11px] text-[#8F8CB8]">
                  Max 2 MB • Auto center-cropped square &amp; compressed to WebP (400×400)
                </p>
              </button>
              {uploadPreview && (
                <div className="flex items-center justify-between rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 px-3 py-2 text-[11px] text-[#86EFAC]">
                  <span>Compressed WebP ready ({Math.round(uploadPreview.blob.size / 1024)} KB)</span>
                  <Check className="w-4 h-4 text-[#22C55E]" />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-white/10 bg-[#1B1744] flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-[#8F8CB8]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-xs font-bold text-white shadow-lg disabled:opacity-50"
          >
            {saving ? "Saving Avatar..." : "Save Avatar"}
          </button>
        </div>
      </div>
    </div>
  );
}
