export interface PresetAvatar {
  id: string;
  label: string;
  dataUri: string;
}

function makePresetSvg(
  bg1: string,
  bg2: string,
  accent: string,
  visor: string,
  emblemPath: string,
  tag: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="28" fill="url(#g)"/>
    <circle cx="60" cy="60" r="46" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2.5"/>
    <path d="M26 106c4-20 18-30 34-30s30 10 34 30" fill="${accent}" fill-opacity="0.22"/>
    <circle cx="60" cy="52" r="24" fill="#100D2B" stroke="${accent}" stroke-width="3"/>
    <path d="M40 49c6-6 34-6 40 0l-3 10c-9 4-25 4-34 0z" fill="${visor}"/>
    <path d="${emblemPath}" fill="${accent}"/>
    <text x="60" y="106" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="800" fill="#FFFFFF" opacity="0.9">${tag}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_GAMING_AVATARS: PresetAvatar[] = [
  {
    id: "cyber_crown",
    label: "Crown King",
    dataUri: makePresetSvg("#312E81", "#7C3AED", "#FFC933", "#38BDF8", "M44 27l6-10 10 8 10-8 6 10z", "KING")
  },
  {
    id: "booyah_flame",
    label: "Booyah Flame",
    dataUri: makePresetSvg("#7F1D1D", "#EA580C", "#FACC15", "#F97316", "M60 17c7 8 9 14 2 18-6-3-7-10-2-18z", "FIRE")
  },
  {
    id: "neon_sniper",
    label: "Neon Sniper",
    dataUri: makePresetSvg("#0F172A", "#1D4ED8", "#22D3EE", "#38BDF8", "M60 18v14M53 25h14", "AWM")
  },
  {
    id: "phantom_wolf",
    label: "Phantom Wolf",
    dataUri: makePresetSvg("#1E1B4B", "#6D28D9", "#A855F7", "#E879F9", "M43 32l6-14 8 10 6 0 8-10 6 14z", "WOLF")
  },
  {
    id: "emerald_rusher",
    label: "Rusher X",
    dataUri: makePresetSvg("#064E3B", "#059669", "#34D399", "#6EE7B7", "M54 18h12l-4 13h-4z", "RUSH")
  },
  {
    id: "golden_ace",
    label: "Golden Ace",
    dataUri: makePresetSvg("#451A03", "#B45309", "#FDE047", "#FBBF24", "M60 17l8 12H52z", "ACE")
  },
  {
    id: "crimson_samurai",
    label: "Samurai",
    dataUri: makePresetSvg("#4C0519", "#BE123C", "#FB7185", "#FDA4AF", "M42 29l18-11 18 11-18-4z", "RONIN")
  },
  {
    id: "arctic_ghost",
    label: "Arctic Ghost",
    dataUri: makePresetSvg("#083344", "#0284C7", "#7DD3FC", "#BAE6FD", "M49 27h22l-4-9H53z", "ICE")
  },
  {
    id: "shadow_ninja",
    label: "Shadow Blade",
    dataUri: makePresetSvg("#18181B", "#3F3F46", "#EF4444", "#F87171", "M46 25l28-6-28 10z", "SHINOBI")
  },
  {
    id: "plasma_titan",
    label: "Plasma Titan",
    dataUri: makePresetSvg("#2E1065", "#9333EA", "#F472B6", "#C084FC", "M52 20h16l-3 11H55z", "TITAN")
  },
  {
    id: "thunder_bolt",
    label: "Volt Strike",
    dataUri: makePresetSvg("#172554", "#2563EB", "#FACC15", "#60A5FA", "M62 17l-9 10h6l-3 9 10-11h-6z", "VOLT")
  },
  {
    id: "toxic_viper",
    label: "Venom Fang",
    dataUri: makePresetSvg("#14532D", "#15803D", "#A3E635", "#BEF264", "M48 22l6 10 6-10 6 10z", "VIPER")
  },
  {
    id: "cosmic_valkyrie",
    label: "Valkyrie",
    dataUri: makePresetSvg("#3B0764", "#C026D3", "#F0ABFC", "#F9A8D4", "M42 22l9 9 9-12 9 12 9-9z", "VALK")
  },
  {
    id: "royal_knight",
    label: "Grandmaster",
    dataUri: makePresetSvg("#1E293B", "#475569", "#FFC933", "#FDE68A", "M50 28l10-12 10 12z", "GM")
  },
  {
    id: "cyber_dragon",
    label: "Dragon Squad",
    dataUri: makePresetSvg("#7C2D12", "#DC2626", "#FBBF24", "#FB923C", "M44 26c6-9 26-9 32 0l-6 4H50z", "DRGN")
  },
  {
    id: "arenora_mvp",
    label: "Arenora MVP",
    dataUri: makePresetSvg("#1E1B4B", "#4F46E5", "#FFC933", "#818CF8", "M46 27l7-11 7 7 7-7 7 11z", "MVP")
  }
];

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported or corrupted image format."));
      img.onload = () => resolve(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export async function cropAndCompressAvatarToWebP(
  file: File
): Promise<{ blob: Blob; dataUrl: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose a valid image file (PNG, JPG, WEBP).");
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Image must be 2 MB or smaller.");
  }

  const img = await loadImageFromFile(file);
  const size = 400;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas image processing is unavailable.");

  const minSide = Math.min(img.width, img.height);
  const sx = Math.max(0, (img.width - minSide) / 2);
  const sy = Math.max(0, (img.height - minSide) / 2);

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/webp", quality);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  }
  while (dataUrl.length > 260000 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/webp", quality);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) reject(new Error("Could not encode WebP avatar."));
        else resolve(b);
      },
      dataUrl.startsWith("data:image/webp") ? "image/webp" : "image/jpeg",
      quality
    );
  });

  return { blob, dataUrl };
}

export async function compressReceiptImageToBase64(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid screenshot image.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Screenshot must be under 5 MB.");
  }
  const img = await loadImageFromFile(file);
  const maxWidth = 760;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(img, 0, 0, w, h);

  let quality = 0.72;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > 240000 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

export function getCurrentWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
