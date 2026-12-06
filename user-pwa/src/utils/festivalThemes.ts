import { PlatformConfig } from "../types";

export type FestivalThemeId =
  | "DEFAULT"
  | "NEW_YEAR"
  | "REPUBLIC_DAY"
  | "VALENTINE"
  | "HOLI"
  | "EID"
  | "RAM_NAVAMI"
  | "EASTER"
  | "BAISAKHI"
  | "INDEPENDENCE_DAY"
  | "RAKSHA_BANDHAN"
  | "JANMASHTAMI"
  | "GANESH_CHATURTHI"
  | "ONAM"
  | "NAVRATRI"
  | "DUSSEHRA"
  | "DIWALI"
  | "HALLOWEEN"
  | "CHRISTMAS";

export interface FestivalThemeSpec {
  id: FestivalThemeId;
  label: string;
  badgeText: string;
  defaultBannerText: string;
  particleColor: string;
  secondaryColor: string;
  particleKind: "sparkle" | "petal" | "star" | "snowflake" | "diya" | "confetti";
  cssVars: {
    "--bg": string;
    "--bg-2": string;
    "--card": string;
    "--card-2": string;
    "--primary": string;
    "--accent": string;
    "--gold": string;
  };
}

export const DEFAULT_CSS_VARS: FestivalThemeSpec["cssVars"] = {
  "--bg": "#0D0B24",
  "--bg-2": "#15123A",
  "--card": "#1B1744",
  "--card-2": "#241F57",
  "--primary": "#7C83FF",
  "--accent": "#A855F7",
  "--gold": "#FFC933"
};

export const FESTIVAL_THEMES: FestivalThemeSpec[] = [
  {
    id: "DEFAULT",
    label: "Arenora Signature (Dark Navy & Gold)",
    badgeText: "ARENA",
    defaultBannerText: "",
    particleColor: "#7C83FF",
    secondaryColor: "#FFC933",
    particleKind: "sparkle",
    cssVars: DEFAULT_CSS_VARS
  },
  {
    id: "NEW_YEAR",
    label: "New Year Fireworks",
    badgeText: "NEW YEAR",
    defaultBannerText: "Happy New Year! Special Arena Drops & Mega Pools Live",
    particleColor: "#FFC933",
    secondaryColor: "#38BDF8",
    particleKind: "confetti",
    cssVars: {
      "--bg": "#090D24",
      "--bg-2": "#11193D",
      "--card": "#17204D",
      "--card-2": "#202C66",
      "--primary": "#38BDF8",
      "--accent": "#FFC933",
      "--gold": "#FFD84D"
    }
  },
  {
    id: "REPUBLIC_DAY",
    label: "Republic Day Tricolor",
    badgeText: "26 JAN",
    defaultBannerText: "Happy Republic Day! Celebrate Pride & Fair Play on Arenora",
    particleColor: "#FF9933",
    secondaryColor: "#22C55E",
    particleKind: "confetti",
    cssVars: {
      "--bg": "#0B1124",
      "--bg-2": "#121C38",
      "--card": "#182447",
      "--card-2": "#21315E",
      "--primary": "#FF9933",
      "--accent": "#22C55E",
      "--gold": "#FFC933"
    }
  },
  {
    id: "VALENTINE",
    label: "Valentine Rose Arena",
    badgeText: "VALENTINE",
    defaultBannerText: "Duo Squad Specials & Bonus Cashback Live!",
    particleColor: "#FB7185",
    secondaryColor: "#F472B6",
    particleKind: "petal",
    cssVars: {
      "--bg": "#1A0A1E",
      "--bg-2": "#29102F",
      "--card": "#33143B",
      "--card-2": "#451C4F",
      "--primary": "#FB7185",
      "--accent": "#EC4899",
      "--gold": "#FDE047"
    }
  },
  {
    id: "HOLI",
    label: "Holi Festival of Colors",
    badgeText: "HOLI",
    defaultBannerText: "Happy Holi! Splash into Color Win & Festive INR Rewards",
    particleColor: "#F472B6",
    secondaryColor: "#2DD4BF",
    particleKind: "confetti",
    cssVars: {
      "--bg": "#160A29",
      "--bg-2": "#22103E",
      "--card": "#2B154D",
      "--card-2": "#3B1E66",
      "--primary": "#EC4899",
      "--accent": "#2DD4BF",
      "--gold": "#FFC933"
    }
  },
  {
    id: "EID",
    label: "Eid Mubarak Crescent Gold",
    badgeText: "EID",
    defaultBannerText: "Eid Mubarak! Special Festive Lobbies & Bonus Offers Live",
    particleColor: "#FBBF24",
    secondaryColor: "#10B981",
    particleKind: "star",
    cssVars: {
      "--bg": "#071A17",
      "--bg-2": "#0D2823",
      "--card": "#12342E",
      "--card-2": "#19473E",
      "--primary": "#10B981",
      "--accent": "#FBBF24",
      "--gold": "#FDE047"
    }
  },
  {
    id: "RAM_NAVAMI",
    label: "Ram Navami Saffron",
    badgeText: "NAVAMI",
    defaultBannerText: "Shubh Ram Navami! Auspicious Wins & Fair-Play Tournaments",
    particleColor: "#FB923C",
    secondaryColor: "#FFC933",
    particleKind: "petal",
    cssVars: {
      "--bg": "#1C0E08",
      "--bg-2": "#2B160C",
      "--card": "#381D10",
      "--card-2": "#4A2716",
      "--primary": "#FB923C",
      "--accent": "#F59E0B",
      "--gold": "#FFD84D"
    }
  },
  {
    id: "EASTER",
    label: "Easter Spring Glow",
    badgeText: "EASTER",
    defaultBannerText: "Happy Easter! Hunt for Surprise Bonus Promos",
    particleColor: "#A78BFA",
    secondaryColor: "#34D399",
    particleKind: "sparkle",
    cssVars: {
      "--bg": "#101028",
      "--bg-2": "#19193D",
      "--card": "#21214F",
      "--card-2": "#2D2D66",
      "--primary": "#A78BFA",
      "--accent": "#34D399",
      "--gold": "#FDE047"
    }
  },
  {
    id: "BAISAKHI",
    label: "Baisakhi Harvest Gold",
    badgeText: "BAISAKHI",
    defaultBannerText: "Happy Baisakhi! Golden Harvest Tournaments Open Now",
    particleColor: "#F59E0B",
    secondaryColor: "#22C55E",
    particleKind: "petal",
    cssVars: {
      "--bg": "#191206",
      "--bg-2": "#261C0A",
      "--card": "#33250E",
      "--card-2": "#453314",
      "--primary": "#F59E0B",
      "--accent": "#22C55E",
      "--gold": "#FDE047"
    }
  },
  {
    id: "INDEPENDENCE_DAY",
    label: "Independence Day 15 Aug",
    badgeText: "15 AUG",
    defaultBannerText: "Happy Independence Day! Freedom Mega Prize Pools Live",
    particleColor: "#FF9933",
    secondaryColor: "#10B981",
    particleKind: "confetti",
    cssVars: {
      "--bg": "#0A1320",
      "--bg-2": "#111F33",
      "--card": "#172A45",
      "--card-2": "#1F395C",
      "--primary": "#FF9933",
      "--accent": "#10B981",
      "--gold": "#FFC933"
    }
  },
  {
    id: "RAKSHA_BANDHAN",
    label: "Raksha Bandhan Festive",
    badgeText: "RAKHI",
    defaultBannerText: "Happy Raksha Bandhan! Invite Friends & Earn Referral INR",
    particleColor: "#F43F5E",
    secondaryColor: "#FBBF24",
    particleKind: "sparkle",
    cssVars: {
      "--bg": "#1B0B1A",
      "--bg-2": "#2A1228",
      "--card": "#361834",
      "--card-2": "#472044",
      "--primary": "#F43F5E",
      "--accent": "#A855F7",
      "--gold": "#FFC933"
    }
  },
  {
    id: "JANMASHTAMI",
    label: "Janmashtami Peacock Blue",
    badgeText: "KRISHNA",
    defaultBannerText: "Happy Janmashtami! Royal Arena Events Now Live",
    particleColor: "#06B6D4",
    secondaryColor: "#FFC933",
    particleKind: "sparkle",
    cssVars: {
      "--bg": "#071426",
      "--bg-2": "#0D203B",
      "--card": "#132B4D",
      "--card-2": "#1B3B66",
      "--primary": "#06B6D4",
      "--accent": "#8B5CF6",
      "--gold": "#FFC933"
    }
  },
  {
    id: "GANESH_CHATURTHI",
    label: "Ganesh Chaturthi Vermilion",
    badgeText: "GANPATI",
    defaultBannerText: "Ganpati Bappa Morya! Auspicious Festive Drops Open",
    particleColor: "#F97316",
    secondaryColor: "#EF4444",
    particleKind: "petal",
    cssVars: {
      "--bg": "#1D0B0B",
      "--bg-2": "#2C1111",
      "--card": "#3B1717",
      "--card-2": "#4F1F1F",
      "--primary": "#F97316",
      "--accent": "#EF4444",
      "--gold": "#FFD84D"
    }
  },
  {
    id: "ONAM",
    label: "Onam Pookalam Emerald",
    badgeText: "ONAM",
    defaultBannerText: "Happy Onam! Festive Grand Arena Tournaments Live",
    particleColor: "#10B981",
    secondaryColor: "#FBBF24",
    particleKind: "petal",
    cssVars: {
      "--bg": "#0A1B10",
      "--bg-2": "#11291A",
      "--card": "#173623",
      "--card-2": "#204A30",
      "--primary": "#10B981",
      "--accent": "#FBBF24",
      "--gold": "#FDE047"
    }
  },
  {
    id: "NAVRATRI",
    label: "Navratri Garba Neon",
    badgeText: "NAVRATRI",
    defaultBannerText: "Shubh Navratri! 9 Nights of Non-Stop INR Prizes",
    particleColor: "#D946EF",
    secondaryColor: "#F59E0B",
    particleKind: "confetti",
    cssVars: {
      "--bg": "#170926",
      "--bg-2": "#240E3B",
      "--card": "#30144E",
      "--card-2": "#411B69",
      "--primary": "#D946EF",
      "--accent": "#F59E0B",
      "--gold": "#FFC933"
    }
  },
  {
    id: "DUSSEHRA",
    label: "Dussehra Victory Blaze",
    badgeText: "DUSSEHRA",
    defaultBannerText: "Happy Dussehra! Victory Belongs to the Boldest Squads",
    particleColor: "#EF4444",
    secondaryColor: "#FFC933",
    particleKind: "sparkle",
    cssVars: {
      "--bg": "#1A0A0E",
      "--bg-2": "#291016",
      "--card": "#36151E",
      "--card-2": "#4A1E29",
      "--primary": "#EF4444",
      "--accent": "#F97316",
      "--gold": "#FFC933"
    }
  },
  {
    id: "DIWALI",
    label: "Diwali Festival of Lights",
    badgeText: "DIWALI",
    defaultBannerText: "Happy Diwali! Golden Diya Jackpots & Mega Rooms Live",
    particleColor: "#FFC933",
    secondaryColor: "#F97316",
    particleKind: "diya",
    cssVars: {
      "--bg": "#170D21",
      "--bg-2": "#241433",
      "--card": "#2E1A40",
      "--card-2": "#3E2457",
      "--primary": "#F59E0B",
      "--accent": "#EC4899",
      "--gold": "#FFD84D"
    }
  },
  {
    id: "HALLOWEEN",
    label: "Halloween Midnight Pumpkin",
    badgeText: "SPOOKY",
    defaultBannerText: "Halloween Night Lobbies! Thrilling Rounds & Jackpots",
    particleColor: "#F97316",
    secondaryColor: "#A855F7",
    particleKind: "star",
    cssVars: {
      "--bg": "#110B1A",
      "--bg-2": "#1C122B",
      "--card": "#26193B",
      "--card-2": "#34234F",
      "--primary": "#F97316",
      "--accent": "#A855F7",
      "--gold": "#FACC15"
    }
  },
  {
    id: "CHRISTMAS",
    label: "Christmas Winter Snow",
    badgeText: "XMAS",
    defaultBannerText: "Merry Christmas! Festive Snowfall & Holiday INR Gifts",
    particleColor: "#E0F2FE",
    secondaryColor: "#EF4444",
    particleKind: "snowflake",
    cssVars: {
      "--bg": "#0A1817",
      "--bg-2": "#112625",
      "--card": "#183331",
      "--card-2": "#214542",
      "--primary": "#22C55E",
      "--accent": "#EF4444",
      "--gold": "#FFC933"
    }
  }
];

export function resolveActiveFestival(config?: PlatformConfig | null): FestivalThemeSpec {
  const defaultSpec = FESTIVAL_THEMES[0];
  if (!config || !config.festivalTheme || config.festivalTheme === "DEFAULT") {
    return defaultSpec;
  }
  const spec = FESTIVAL_THEMES.find((f) => f.id === config.festivalTheme) || defaultSpec;
  if (spec.id === "DEFAULT") return defaultSpec;

  const now = Date.now();
  if (config.festivalStartAt) {
    const startMs = Date.parse(`${config.festivalStartAt}T00:00:00`);
    if (Number.isFinite(startMs) && now < startMs) return defaultSpec;
  }
  if (config.festivalEndAt) {
    const endMs = Date.parse(`${config.festivalEndAt}T23:59:59`);
    if (Number.isFinite(endMs) && now > endMs) return defaultSpec;
  }
  return spec;
}
