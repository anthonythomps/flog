import { type Award, type PowerUp, prizes, prizeForAward } from "./model";
export const WHEEL_SPIN_MS = 4600;
export function wheelPrizes(
  award: Award | null,
  catalogue: readonly PowerUp[] = prizes,
): PowerUp[] {
  if (!award) return [...catalogue];
  const saved = prizeForAward(award, catalogue);
  return catalogue.some((p) => p.id === saved.id)
    ? catalogue.map((p) => (p.id === saved.id ? saved : p))
    : [...catalogue, saved];
}
export function wheelLanding(index: number, count: number, turns = 5) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= count
  )
    throw Error("Invalid wheel selection");
  return turns * 360 + ((360 - (index * 360) / count) % 360);
}
export function wheelIndex(rotation: number, count: number) {
  return ((Math.round(-rotation / (360 / count)) % count) + count) % count;
}
