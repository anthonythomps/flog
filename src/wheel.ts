import { type Award, type PowerUp, prizes, prizeForAward } from "./model";
import { prizeChances, tierOdds, type TierOdds } from "./battleOdds";
export const WHEEL_SPIN_MS = 4600;
export interface WheelSegment {
  start: number;
  end: number;
  center: number;
  chance: number;
}
export function wheelPrizes(
  award: Award | null,
  catalogue: readonly PowerUp[] = prizes,
): PowerUp[] {
  const pool = award?.draw?.pool ?? catalogue;
  if (!award) return [...pool];
  const saved = prizeForAward(award, pool);
  return pool.some((p) => p.id === saved.id)
    ? pool.map((p) => (p.id === saved.id ? saved : p))
    : [...pool, saved];
}
export const wheelOdds = (award: Award | null): TierOdds | null =>
  award ? (award.draw?.tierOdds ?? null) : tierOdds;
export function wheelSegments(
  pool: readonly PowerUp[],
  odds: TierOdds | null = tierOdds,
): WheelSegment[] {
  const chances = prizeChances(pool, odds);
  let start = -chances[0] * 180;
  return chances.map((chance) => {
    const end = start + chance * 360;
    const segment = { start, end, center: (start + end) / 2, chance };
    start = end;
    return segment;
  });
}
type Geometry = number | readonly WheelSegment[];
export function wheelLanding(index: number, geometry: Geometry, turns = 5) {
  const count = typeof geometry === "number" ? geometry : geometry.length;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= count
  )
    throw Error("Invalid wheel selection");
  const center =
    typeof geometry === "number"
      ? (index * 360) / count
      : geometry[index].center;
  return turns * 360 + ((360 - (center % 360)) % 360);
}
export function wheelIndex(rotation: number, geometry: Geometry) {
  if (typeof geometry === "number")
    return (
      ((Math.round(-rotation / (360 / geometry)) % geometry) + geometry) %
      geometry
    );
  const angle = ((-rotation % 360) + 360) % 360;
  const index = geometry.findIndex(
    (s) => (((angle - s.start) % 360) + 360) % 360 < s.end - s.start,
  );
  return index < 0 ? 0 : index;
}
