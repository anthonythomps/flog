import oddsData from "./data/battle-odds.json";
export type Tier = "Basic" | "Enhanced" | "Legendary";
export type TierOdds = Record<Tier, number>;
export const tiers: Tier[] = ["Basic", "Enhanced", "Legendary"];
export function isTierOdds(value: unknown): value is TierOdds {
  if (!value || typeof value !== "object") return false;
  const odds = value as TierOdds;
  return (
    tiers.every((t) => Number.isFinite(odds[t]) && odds[t] > 0) &&
    Math.abs(tiers.reduce((sum, t) => sum + odds[t], 0) - 100) < 1e-8
  );
}
if (!isTierOdds(oddsData))
  throw Error(
    "battle-odds.json must contain positive Basic, Enhanced and Legendary percentages totalling 100.",
  );
export const tierOdds: TierOdds = oddsData;
export function prizeChances<T extends { tier: Tier }>(
  pool: readonly T[],
  odds: TierOdds | null = tierOdds,
): number[] {
  if (!pool.length) return [];
  if (odds === null) return pool.map(() => 1 / pool.length);
  const counts = Object.fromEntries(
    tiers.map((t) => [t, pool.filter((p) => p.tier === t).length]),
  ) as Record<Tier, number>;
  const total = tiers.reduce((sum, t) => sum + (counts[t] ? odds[t] : 0), 0);
  return pool.map((p) => odds[p.tier] / total / counts[p.tier]);
}
export function drawPrize<T extends { tier: Tier }>(
  pool: readonly T[],
  sample = Math.random(),
  odds: TierOdds = tierOdds,
): T {
  if (!pool.length) throw Error("No eligible power-ups remain.");
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1)
    throw Error("Random sample must be between 0 inclusive and 1 exclusive.");
  const chances = prizeChances(pool, odds);
  let end = 0;
  for (let i = 0; i < pool.length; i++) {
    end += chances[i];
    if (sample < end) return pool[i];
  }
  return pool[pool.length - 1];
}
export function tierShares<T extends { tier: Tier }>(
  pool: readonly T[],
  odds: TierOdds | null = tierOdds,
): TierOdds {
  const chances = prizeChances(pool, odds);
  return Object.fromEntries(
    tiers.map((t) => [
      t,
      pool.reduce(
        (sum, p, i) => sum + (p.tier === t ? chances[i] * 100 : 0),
        0,
      ),
    ]),
  ) as TierOdds;
}
export const percent = (value: number) => `${Number(value.toFixed(2))}%`;
export const oddsLabel = (odds: TierOdds = tierOdds) =>
  tiers.map((t) => `${percent(odds[t])} ${t}`).join(" · ");
