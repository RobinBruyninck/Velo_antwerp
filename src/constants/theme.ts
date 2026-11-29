export const colors = {
  neon: "#D4FF1E",
  black: "#000000",
  white: "#FFFFFF",
  /** Lines and muted text: black or white with transparency, no new colours. */
  line: "rgba(0,0,0,0.2)",
  muted: "rgba(0,0,0,0.6)",
  lineOnDark: "rgba(255,255,255,0.2)",
  mutedOnDark: "rgba(255,255,255,0.6)",
} as const;

export const fonts = {
  regular: "InterTight_400Regular",
  medium: "InterTight_500Medium",
  bold: "InterTight_700Bold",
  extraBold: "InterTight_800ExtraBold",
} as const;

/** 8 pt grid. */
export const space = (n: number) => n * 8;

export const TOUCH = 44;
