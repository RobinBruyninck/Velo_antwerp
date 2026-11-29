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
  /** iOS secondary / tertiary label equivalents in black-with-alpha. */
  text2: "rgba(0,0,0,0.56)",
  text3: "rgba(0,0,0,0.36)",
  /** Hairline separators. */
  line: "rgba(0,0,0,0.12)",
  /** Grouped fills (iOS tertiarySystemFill-like). */
  fill: "rgba(0,0,0,0.05)",
  fillStrong: "rgba(0,0,0,0.10)",
} as const;

/**
 * iOS text styles (Human Interface Guidelines, default Dynamic Type size).
 * No fontFamily: React Native uses San Francisco (SF Pro) on iOS.
 * Numbers use tabular figures so live counts don't jump.
 */
const tabular: TextStyle = { fontVariant: ["tabular-nums"] };

export const type = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: "700" },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: "700" },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: "700" },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: "600" },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600" },
  body: { fontSize: 17, lineHeight: 22, fontWeight: "400" },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: "400" },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: "400" },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  /** Small bold label: section kickers, tags. */
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  /** Big live numbers: bikes, places, minutes. */
  figure: { fontSize: 44, lineHeight: 48, fontWeight: "700", ...tabular },
  figureSmall: { fontSize: 20, lineHeight: 24, fontWeight: "700", ...tabular },
} satisfies Record<string, TextStyle>;

/** Spacing scale on a 4 pt grid. */
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

/** Corner radii: restrained, iOS-like. */
export const radius = { s: 6, m: 12, sheet: 16 } as const;

/** Minimum touch target (Apple HIG). */
export const TOUCH = 44;

/** One elevation for everything that floats over the map. */
export const floating: ViewStyle = {
  shadowColor: colors.black,
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 6,
};
