export type ThemeColors = {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  foreground: string;
  muted: string;
  primary: string;
  primaryDark: string;
  primaryForeground: string;
  loss: string;
  profit: string;
  card: string;
  glow: string;
  gradientStart: string;
  gradientEnd: string;
};

export type ColorScheme = "dark" | "light";

export const darkColors: ThemeColors = {
  background: "#1d2025",
  surface: "#262b33",
  surfaceElevated: "#393e46",
  border: "#535962",
  foreground: "#f0f5fa",
  muted: "#a8afba",
  primary: "#44cc96",
  primaryDark: "#2eae7c",
  primaryForeground: "#0a261f",
  loss: "#f36362",
  profit: "#44cc96",
  card: "#262b33",
  glow: "rgba(68,204,150,0.18)",
  gradientStart: "#1d2025",
  gradientEnd: "#262b33",
};

export const lightColors: ThemeColors = {
  background: "#f8fafc",
  surface: "#ffffff",
  surfaceElevated: "#eff2f7",
  border: "#d6dae0",
  foreground: "#212833",
  muted: "#656c76",
  primary: "#009c6a",
  primaryDark: "#007d55",
  primaryForeground: "#fcfcfc",
  loss: "#d63b43",
  profit: "#009c6a",
  card: "#ffffff",
  glow: "rgba(0,156,106,0.14)",
  gradientStart: "#f8fafc",
  gradientEnd: "#ffffff",
};

/** @deprecated Use useTheme() for themed screens */
export const colors = darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  pill: 999,
} as const;

export function cardLift(isDark: boolean) {
  return {
    shadowColor: isDark ? "#000000" : "#15202e",
    shadowOffset: { width: 0, height: isDark ? 14 : 12 },
    shadowOpacity: isDark ? 0.5 : 0.2,
    shadowRadius: isDark ? 26 : 24,
    elevation: 16,
  } as const;
}

export function cardFrame(colors: ThemeColors, isDark: boolean) {
  return {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderTopColor: isDark ? "#6a7280" : "#d8dee8",
    borderRightColor: isDark ? "#4a515d" : "#b8c0cc",
    borderBottomColor: isDark ? "#3a404a" : "#a8b0bc",
    borderLeftColor: isDark ? "#525964" : "#c0c8d4",
    ...cardLift(isDark),
  } as const;
}

export function getThemeColors(scheme: ColorScheme): ThemeColors {
  return scheme === "light" ? lightColors : darkColors;
}
