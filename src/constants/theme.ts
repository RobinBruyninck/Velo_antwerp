import type { TextStyle, ViewStyle } from "react-native";

/**
 * Three colours only: black, white and neon. Greys are black with transparency.
 * Neon is a filled surface with black content on it, never text or thin lines on white
 * (contrast on white is too low).
 */
export const colors = {
  black: "#000000",
  white: "#FFFFFF",
  neon: "#D4FF1E",
  text2: "rgba(0,0,0,0.56)",
  text3: "rgba(0,0,0,0.36)",
  line: "rgba(0,0,0,0.10)",
  fill: "rgba(0,0,0,0.05)",
  fillStrong: "rgba(0,0,0,0.10)",
  scrim: "rgba(0,0,0,0.4)",
} as const;

export const fonts = {
  regular: "InterTight_400Regular",
  medium: "InterTight_500Medium",
  bold: "InterTight_700Bold",
  extraBold: "InterTight_800ExtraBold",
} as const;

/** Type scale. Body never below 16. */
export const type = {
  display: { fontFamily: fonts.extraBold, fontSize: 34, lineHeight: 38, letterSpacing: -1 },
  title: { fontFamily: fonts.extraBold, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 },
  headline: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  label: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 17, letterSpacing: 0.2 },
} satisfies Record<string, TextStyle>;

export const radius = { s: 6, m: 10, sheet: 18 } as const;

/** 4 pt base grid. */
export const space = (n: number) => n * 4;

export const TOUCH = 44;

/** One elevation for everything that floats over the map. */
export const floating: ViewStyle = {
  shadowColor: colors.black,
  shadowOpacity: 0.14,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
};
