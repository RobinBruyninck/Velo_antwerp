import type { SFSymbol } from "expo-symbols";

export type PassType = "day" | "week" | "year";

export type PassOption = {
  type: PassType;
  name: string;
  price: number;
  /** How long it stays valid after buying. */
  days: number;
  duration: string;
  icon: SFSymbol;
};

/** Velo Antwerpen prices. Buying in this app is fictional: nothing is paid. */
export const PASSES: PassOption[] = [
  { type: "day", name: "Dagpas", price: 5, days: 1, duration: "24 uur", icon: "sun.max.fill" },
  { type: "week", name: "Weekpas", price: 12, days: 7, duration: "7 dagen", icon: "calendar" },
  { type: "year", name: "Jaarkaart", price: 58, days: 365, duration: "1 jaar", icon: "star.fill" },
];

export const passOption = (type: PassType) => PASSES.find((p) => p.type === type) ?? PASSES[0];

/** "€ 5", "€ 0,16". */
export function euro(amount: number): string {
  return `€ ${amount.toLocaleString("nl-BE", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "nog 5 u", "nog 6 dagen", "nog 364 dagen". */
export function timeLeft(until: number, now = Date.now()): string {
  const ms = until - now;
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `nog ${Math.max(1, Math.round(ms / 60_000))} min`;
  if (hours < 24) return `nog ${hours} u`;
  const days = Math.ceil(ms / 86_400_000);
  return `nog ${days} ${days === 1 ? "dag" : "dagen"}`;
}
