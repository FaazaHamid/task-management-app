export const Colors = {
  light: {
    bg: "#F4F7FC",
    card: "#FFFFFF",
    cardAlt: "#EFF4FF",
    text: "#0F172A",
    textMuted: "#64748B",
    primary: "#1D4ED8",
    primarySoft: "#DBEAFE",
    border: "#E2E8F0",
    inputBorder: "#CBD5E1",
    danger: "#DC2626",
    dangerSoft: "#FEE2E2",
    success: "#059669",
    successSoft: "#D1FAE5",
    warning: "#D97706",
    warningSoft: "#FEF3C7",
    tabBg: "#FFFFFF",
  },
  dark: {
    bg: "#020617",
    card: "#0F172A",
    cardAlt: "#1E293B",
    text: "#F8FAFC",
    textMuted: "#94A3B8",
    primary: "#3B82F6",
    primarySoft: "#1E3A8A",
    border: "#1E293B",
    inputBorder: "#334155",
    danger: "#F87171",
    dangerSoft: "#450A0A",
    success: "#34D399",
    successSoft: "#064E3B",
    warning: "#FBBF24",
    warningSoft: "#451A03",
    tabBg: "#0F172A",
  },
} as const;

export type ThemeColors = (typeof Colors)["light"] | (typeof Colors)["dark"];

export const CATEGORY_COLORS: { label: string; hex: string }[] = [
  { label: "Biru", hex: "#1D4ED8" },
  { label: "Sky", hex: "#0284C7" },
  { label: "Emerald", hex: "#059669" },
  { label: "Amber", hex: "#D97706" },
  { label: "Rose", hex: "#E11D48" },
  { label: "Violet", hex: "#7C3AED" },
];
