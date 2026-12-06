import { drawPrize, isTierOdds, tierOdds, type TierOdds } from "./battleOdds";
import { validPhoto } from "./photos";
import courseData from "./data/courses.json";
import powerUpData from "./data/power-ups.json";
export type Format = "Stableford" | "Strokeplay" | "Matchplay";
export type Game =
  "Classic" | "One Club" | "Wayneball" | "Battle Golf" | "Sixes";
export type TeamMode = "individual" | "combined" | "best-ball" | "scramble";
export interface Player {
  id: string;
  name: string;
  hi: number;
  avatarId?: string;
}
export interface Hole {
  par: number;
  si: number;
  yards: number;
}
export interface Tee {
  id: string;
  name: string;
  category: string;
  holes: Hole[];
  rating: number | null;
  slope: number | null;
  verified: boolean;
  source: string;
}
export interface Course {
  id: string;
  name: string;
  tees: Tee[];
}
export const defaultTee = (course: Course): Tee =>
  course.tees.find(
    (t) => t.id === "yellow" || t.name.trim().toLowerCase() === "yellow",
  ) ?? course.tees[0];
export type Score = number | "pickup" | "conceded" | null;
export interface Entrant extends Player {
  ph: number;
  tee?: Tee;
  parAdjustment?: number;
  teamPlayers?: Entrant[];
  members?: string[];
}
export interface Award {
  id: string;
  player: string;
  key: string;
  prize: number;
  revealed: boolean;
  used: boolean;
  expired: boolean;
  pendingChoice?: boolean;
  discarded?: boolean;
  hole: number;
  prizeId?: string;
  powerUp?: PowerUp;
  targetPlayer?: string;
  usedOnHole?: number;
  draw?: { pool: PowerUp[]; tierOdds: TierOdds | null };
  earnedBy?: string;
  transferredFrom?: string;
  blockedBy?: string;
  reflectedBy?: string;
  selectedClub?: string;
  usedBy?: string;
}
export interface BattleEvent {
  id: string;
  at: string;
  hole: number;
  kind:
    | "round"
    | "spin"
    | "award"
    | "use"
    | "block"
    | "reflect"
    | "steal"
    | "bag"
    | "hole";
  description: string;
  detail?: string;
  powerUp?: PowerUp;
}
export interface Round {
  id: string;
  created: string;
  status: "active" | "paused" | "complete" | "abandoned";
  game: Game;
  format: Format;
  teamMode: TeamMode;
  course: string;
  tee: Tee;
  players: Entrant[];
  teams: Record<string, string>;
  scores: Record<string, Score[]>;
  hole: number;
  handicapNote: string;
  allowance: number;
  clubs: Record<string, string>;
  wayne: Record<number, string>;
  awards: Award[];
  settled: number[];
  startedHoles?: number[];
  bonusSpins?: boolean;
  activity?: BattleEvent[];
  rulesVersion: 1;
}
export interface Store {
  version: 1;
  appliedUpdates?: string[];
  players: Player[];
  courses: Course[];
  rounds: Round[];
  demoAward: Award | null;
  demoAwards?: Award[];
  photos?: Record<string, string>;
}
export const courseCatalogue = readCourseCatalogue(courseData);
const ratingUpdate = "hennerton-tee-ratings-2026-11-27";
const ashburyRatingUpdate = "ashbury-published-ratings-approved-2026-11-27";
const ashburyRatingCourses = ["pines", "oakwood", "willows"].map(
  (name) => `gb-eng-ashbury-golf-club-ashbury-${name}-18`,
);
function confirmedTee(tee: Tee, courseId = "hennerton"): Tee {
  const approved = courseCatalogue
    .find((c) => c.id === courseId)
    ?.tees.find((t) => t.id === tee.id);
  return approved
    ? {
        ...tee,
        rating: approved.rating,
        slope: approved.slope,
        category: approved.category,
        verified: approved.verified,
        source: approved.source,
      }
    : tee;
}
export const seed: Store = {
  version: 1,
  appliedUpdates: [ratingUpdate, ashburyRatingUpdate],
  players: [],
  courses: structuredClone(courseCatalogue),
  rounds: [],
  demoAward: null,
};
// randomUUID requires HTTPS, but getRandomValues also works on a LAN HTTP preview.
export const uid = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return Array.from(
    bytes,
    (byte, i) =>
      ([4, 6, 8, 10].includes(i) ? "-" : "") +
      byte.toString(16).padStart(2, "0"),
  ).join("");
};
export const courseHandicap = (
  hi: number,
  rating: number,
  slope: number,
  par: number,
) => (hi * slope) / 113 + rating - par;
export const whsRound = (v: number) => Math.floor(v + 0.5);
export const playingHandicap = (ch: number, allowance: number) =>
  whsRound((ch * allowance) / 100);
export function scrambleHandicap(handicaps: number[]) {
  if (handicaps.length !== 2 && handicaps.length !== 4)
    throw Error("Scramble needs two or four players");
  const weights =
    handicaps.length === 4 ? [0.25, 0.2, 0.15, 0.1] : [0.35, 0.15];
  return whsRound(
    [...handicaps]
      .sort((a, b) => a - b)
      .reduce((sum, h, i) => sum + h * weights[i], 0),
  );
}
export function shots(ph: number, si: number) {
  return Math.floor(ph / 18) + (si <= ((ph % 18) + 18) % 18 ? 1 : 0);
}
export function points(score: Score, par: number, received: number) {
  return typeof score === "number"
    ? Math.max(0, 2 + par + received - score)
    : score === "pickup"
      ? 0
      : null;
}
export function received(r: Round, p: Entrant, h: number) {
  const base =
    r.format === "Matchplay" ? Math.min(...r.players.map((x) => x.ph)) : 0;
  return shots(p.ph - base, playerTee(r, p).holes[h].si);
}
export const teePar = (tee: Tee) =>
  tee.holes.reduce((sum, h) => sum + h.par, 0);
export const playerTee = (r: Round, p: Entrant): Tee => p.tee ?? r.tee;
export function handicapForTee(
  hi: number,
  tee: Tee,
  format: Format,
  allowance: number,
  referencePar = teePar(tee),
) {
  if (!tee.verified || tee.rating === null || tee.slope === null)
    throw Error("Verified tee ratings are required");
  const parAdjustment =
    format === "Stableford" ? 0 : teePar(tee) - referencePar;
  return {
    ph:
      playingHandicap(
        courseHandicap(hi, tee.rating, tee.slope, teePar(tee)),
        format === "Matchplay" ? 100 : allowance,
      ) + parAdjustment,
    parAdjustment,
  };
}
export function teeSummary(r: Round) {
  const names = [...new Set(r.players.map((p) => playerTee(r, p).name))];
  return names.length > 1
    ? "Mixed tees"
    : `${playerTee(r, r.players[0]).name} tees`;
}
export function holeValue(r: Round, p: Entrant, h: number): number | null {
  const s = r.scores[p.id][h];
  if (r.format === "Stableford")
    return points(s, playerTee(r, p).holes[h].par, received(r, p, h));
  return typeof s === "number"
    ? s - received(r, p, h)
    : s === "conceded"
      ? Infinity
      : null;
}
export function holeReady(r: Round, h: number) {
  return (
    r.players.every((p) => r.scores[p.id][h] !== null) &&
    (r.game !== "Sixes" ||
      (r.players.length === 3 &&
        r.players.every((p) => typeof r.scores[p.id][h] === "number"))) &&
    (r.game !== "Wayneball" || r.wayne[h] !== undefined) &&
    (r.game !== "One Club" || r.players.every((p) => !!r.clubs[`${p.id}-${h}`]))
  );
}
export function wayneRemaining(r: Round, leader: string, choice: string) {
  return (
    (choice === "solo" ? 3 : 2) -
    Object.entries(r.wayne).filter(
      ([h, c]) => r.players[+h % 3].id === leader && c === choice,
    ).length
  );
}
export function wayneSolo(r: Round, p: Entrant, h: number) {
  const choice = r.wayne[h];
  return (
    !!choice &&
    (choice === "solo"
      ? p.id === r.players[h % 3].id
      : ![r.players[h % 3].id, choice].includes(p.id))
  );
}
export function waynePoints(r: Round, p: Entrant, h: number) {
  if (!r.wayne[h]) return 0;
  const leader = r.players[h % 3];
  const choice = r.wayne[h];
  const pts = (x: Entrant) =>
    points(
      r.scores[x.id][h],
      playerTee(r, x).holes[h].par,
      received(r, x, h),
    ) || 0;
  if (choice === "solo")
    return p.id === leader.id
      ? pts(p) * 2
      : r.players
          .filter((x) => x.id !== leader.id)
          .reduce((s, x) => s + pts(x), 0);
  const pair = [leader.id, choice];
  if (pair.includes(p.id))
    return r.players
      .filter((x) => pair.includes(x.id))
      .reduce((s, x) => s + pts(x), 0);
  return pts(p) * 2;
}
export function sixesPoints(r: Round, p: Entrant, h: number): number | null {
  if (!holeReady(r, h)) return null;
  const values = r.players
    .map((x) => ({
      id: x.id,
      net: (r.scores[x.id][h] as number) - received(r, x, h),
    }))
    .sort((a, b) => a.net - b.net);
  const value = values.find((x) => x.id === p.id);
  if (!value) return null;
  const positions = values
    .map((x, i) => ({ net: x.net, points: [4, 2, 0][i] }))
    .filter((x) => x.net === value.net);
  return positions.reduce((sum, x) => sum + x.points, 0) / positions.length;
}
export function totals(r: Round) {
  return r.players
    .map((p) => {
      let value = 0,
        played = 0,
        gross = 0;
      for (let h = 0; h < 18; h++) {
        const s = r.scores[p.id][h];
        if (r.game === "Wayneball") value += waynePoints(r, p, h);
        if (s === null) continue;
        if (r.game === "Sixes") {
          const pts = sixesPoints(r, p, h);
          if (pts !== null) {
            value += pts;
            played++;
          }
          if (typeof s === "number") gross += s;
          continue;
        }
        played++;
        if (typeof s === "number") gross += s;
        if (r.game === "Wayneball") continue;
        else if (r.format === "Matchplay") {
          if (!holeReady(r, h)) continue;
          const other = r.players.find((x) => x.id !== p.id)!;
          const a = holeValue(r, p, h)!;
          const b = holeValue(r, other, h)!;
          value += a < b ? 1 : a > b ? -1 : 0;
        } else if (r.format === "Stableford") value += holeValue(r, p, h) || 0;
        else value += (holeValue(r, p, h) || 0) - r.tee.holes[h].par;
      }
      return { ...p, value, played, gross };
    })
    .sort((a, b) =>
      r.format === "Strokeplay" && r.game !== "Sixes"
        ? a.value - b.value
        : b.value - a.value,
    );
}
export function teamTotals(r: Round) {
  return ["A", "B"]
    .map((team) => {
      const ps = r.players.filter((p) => r.teams[p.id] === team);
      let value = 0,
        played = 0;
      for (let h = 0; h < 18; h++) {
        if (!ps.length || ps.some((p) => r.scores[p.id][h] === null)) continue;
        played++;
        const vals = ps.map((p) => holeValue(r, p, h)!);
        value +=
          r.teamMode === "combined"
            ? vals.reduce((a, b) => a + b, 0)
            : r.format === "Stableford"
              ? Math.max(...vals)
              : Math.min(...vals);
        if (r.format === "Strokeplay")
          value -=
            r.tee.holes[h].par * (r.teamMode === "combined" ? ps.length : 1);
      }
      return { name: `Team ${team}`, value, played };
    })
    .sort((a, b) =>
      r.format === "Stableford" ? b.value - a.value : a.value - b.value,
    );
}
export interface PowerUp {
  id: string;
  name: string;
  symbol: string;
  tier: "Common" | "Rare" | "Legendary";
  duration: "One use" | "One hole" | "Rest of round";
  rule: string;
  target?: "opponent" | "tee-shot";
  image?: string;
}
// Only old numeric-only awards depend on this fixed compatibility map.
const legacyPrizeIds = [
  "mulligan",
  "one-man-scramble",
  "thats-a-bogey",
  "thats-good",
  "tee-up",
  "bunker-immunity",
  "fairway-finder",
  "reverse-mulligan",
  "bigger-holes",
  "pick-me",
  "thats-my-ball",
];
function isPowerUp(value: unknown): value is PowerUp {
  if (!value || typeof value !== "object") return false;
  const p = value as PowerUp;
  return (
    typeof p.id === "string" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id) &&
    ["name", "symbol", "rule"].every(
      (k) =>
        typeof p[k as keyof PowerUp] === "string" && !!p[k as "name"].trim(),
    ) &&
    ["Common", "Rare", "Legendary"].includes(p.tier) &&
    ["One use", "One hole", "Rest of round"].includes(p.duration) &&
    (p.target === undefined || ["opponent", "tee-shot"].includes(p.target)) &&
    (p.image === undefined ||
      (typeof p.image === "string" &&
        /^power-ups\/[a-z0-9-]+\.(svg|png|webp|jpe?g)$/.test(p.image)))
  );
}
export function readPowerUps(data: unknown): PowerUp[] {
  if (!Array.isArray(data) || !data.length || !data.every(isPowerUp))
    throw Error(
      "Invalid power-ups.json: each entry needs a unique id, name, symbol, tier (Common/Rare/Legendary), duration (One use/One hole/Rest of round), and rule. Optional target: opponent or tee-shot. Optional image: a local power-ups/ SVG, PNG, WebP or JPEG file.",
    );
  if (new Set(data.map((p) => p.id)).size !== data.length)
    throw Error("Duplicate power-up id in power-ups.json.");
  return data;
}
export const prizes = readPowerUps(powerUpData);
export function prizeForAward(
  award: Award,
  catalogue: readonly PowerUp[] = prizes,
): PowerUp {
  if (award.powerUp) return award.powerUp;
  const id = award.prizeId ?? legacyPrizeIds[award.prize];
  return (
    catalogue.find((p) => p.id === id) ?? {
      id: id ?? "archived-prize",
      name: "Archived power-up",
      symbol: "✦",
      tier: "Common",
      duration: "One use",
      rule: "This power-up is no longer in the catalogue.",
    }
  );
}
export interface PowerUseOptions {
  selectedAward?: string;
  selectedPrize?: string;
  club?: string;
  blockAward?: string;
  reflectAward?: string;
  actor?: string;
}
export function usePowerUp(
  round: Round,
  awardId: string,
  targetPlayer?: string,
  options: PowerUseOptions = {},
): Round {
  const award = round.awards.find((a) => a.id === awardId);
  if (
    !award ||
    !award.revealed ||
    award.used ||
    award.discarded ||
    award.pendingChoice ||
    !["active", "paused"].includes(round.status)
  )
    throw Error("This power-up cannot be used.");
  const prize = prizeForAward(award);
  if (prize.duration === "Rest of round")
    throw Error("This power-up is not manually consumed.");
  const actors = battleMembers(round, award.player);
  const actor =
    options.actor ?? (actors.length === 1 ? actors[0].id : undefined);
  if (!actor || !actors.some((p) => p.id === actor))
    throw Error("Choose the player using this power-up.");
  if (
    prize.target &&
    !powerTargets(round, award, actor).some((p) => p.id === targetPlayer)
  )
    throw Error("Choose an eligible player.");
  if (["pick-2", "no-thanks", "return-to-sender"].includes(prize.id))
    throw Error("Use this power-up when its option is offered.");
  const spent = {
    ...award,
    used: true,
    usedOnHole: round.hole,
    usedBy: actor,
    ...(prize.target ? { targetPlayer } : {}),
  };
  if (options.reflectAward) {
    const defence = round.awards.find((a) => a.id === options.reflectAward);
    if (
      options.blockAward ||
      prize.target !== "opponent" ||
      !defence ||
      defence.player !== battleOwner(round, targetPlayer ?? "") ||
      defence.player === award.player ||
      prizeForAward(defence).id !== "return-to-sender" ||
      !usableAward(defence)
    )
      throw Error("No eligible reflection power-up.");
    // Resolve once with the defender as the effect's owner, then retain the
    // original award owner for spin entitlement and inventory history.
    const reflected: Round = {
      ...round,
      awards: round.awards.map((a) =>
        a.id === award.id
          ? { ...a, player: defence.player }
          : a.id === defence.id
            ? {
                ...a,
                used: true,
                usedOnHole: round.hole,
                usedBy: targetPlayer,
                targetPlayer: actor,
              }
            : a,
      ),
    };
    const effect = reflected.awards.find((a) => a.id === award.id)!;
    const noTheftAvailable =
      prize.id === "ill-take-that" &&
      !stealableAwards(reflected, effect).some(
        (a) => a.player === award.player,
      );
    const resolved = noTheftAvailable
      ? {
          ...reflected,
          awards: reflected.awards.map((a) =>
            a.id === award.id
              ? {
                  ...a,
                  used: true,
                  usedOnHole: round.hole,
                  usedBy: targetPlayer,
                  targetPlayer: actor,
                }
              : a,
          ),
        }
      : usePowerUp(reflected, awardId, actor, {
          actor: targetPlayer,
          selectedAward: options.selectedAward,
          club: options.club,
        });
    return {
      ...resolved,
      awards: resolved.awards.map((a) =>
        a.id === award.id
          ? { ...a, player: award.player, reflectedBy: defence.id }
          : a,
      ),
    };
  }
  if (options.blockAward) {
    const defence = round.awards.find((a) => a.id === options.blockAward);
    if (
      !prize.target ||
      prize.target !== "opponent" ||
      !defence ||
      defence.player !== battleOwner(round, targetPlayer ?? "") ||
      prizeForAward(defence).id !== "no-thanks" ||
      !usableAward(defence)
    )
      throw Error("No eligible blocking power-up.");
    return {
      ...round,
      awards: round.awards.map((a) =>
        a.id === award.id
          ? { ...spent, blockedBy: defence.id }
          : a.id === defence.id
            ? {
                ...a,
                used: true,
                usedOnHole: round.hole,
                targetPlayer: actor,
                usedBy: targetPlayer,
              }
            : a,
      ),
    };
  }
  if (prize.id === "ill-take-that") {
    const stolen = stealableAwards(round, award).find(
      (a) =>
        a.id === options.selectedAward &&
        a.player === battleOwner(round, targetPlayer ?? ""),
    );
    if (!stolen) throw Error("Choose an available power-up to steal.");
    return {
      ...round,
      awards: round.awards.map((a) =>
        a.id === award.id
          ? spent
          : a.id === stolen.id
            ? {
                ...a,
                earnedBy: a.earnedBy ?? a.player,
                transferredFrom: a.player,
                player: award.player,
              }
            : a,
      ),
    };
  }
  if (prize.id === "you-decide") {
    const chosen = eligiblePowerUps(award.player, round.awards).find(
      (p) => p.id === options.selectedPrize,
    );
    if (!chosen) throw Error("Choose an eligible power-up.");
    const gained: Award = {
      id: uid(),
      player: award.player,
      key: `choice-${award.id}`,
      hole: round.hole,
      prize: prizes.findIndex((p) => p.id === chosen.id),
      prizeId: chosen.id,
      powerUp: structuredClone(chosen),
      revealed: true,
      used: false,
      expired: false,
    };
    return {
      ...round,
      awards: [
        ...round.awards.map((a) => (a.id === award.id ? spent : a)),
        gained,
      ],
    };
  }
  if (prize.id === "im-the-caddy" && !clubs.includes(options.club ?? ""))
    throw Error("Choose a club.");
  return {
    ...round,
    awards: round.awards.map((a) =>
      a.id === awardId
        ? {
            ...a,
            used: true,
            usedOnHole: round.hole,
            usedBy: actor,
            ...(prize.id === "im-the-caddy"
              ? { selectedClub: options.club }
              : {}),
            ...(prize.target ? { targetPlayer } : {}),
          }
        : a,
    ),
  };
}
export const clubs = [
  "Driver",
  "3 wood",
  "5 wood",
  "5 iron",
  "6 iron",
  "7 iron",
  "8 iron",
  "9 iron",
  "Pitching wedge",
  "Sand wedge",
  "Putter",
];
export function eligiblePowerUps(
  player: string,
  awards: readonly Award[],
  catalogue: readonly PowerUp[] = prizes,
): PowerUp[] {
  const owned = new Set(
    awards
      .filter((a) => a.player === player || a.earnedBy === player)
      .map((a) => prizeForAward(a).id),
  );
  return catalogue.filter(
    (p) => p.duration !== "Rest of round" || !owned.has(p.id),
  );
}
export function demoHistory(data: Store): Award[] {
  return data.demoAwards ?? (data.demoAward ? [data.demoAward] : []);
}
export function newAward(
  player: string,
  key: string,
  hole: number,
  previousAwards: readonly Award[] = [],
): Award {
  const pool = eligiblePowerUps(player, previousAwards);
  const prize = drawPrize(pool);
  return {
    id: uid(),
    player,
    key,
    hole,
    prize: prizes.findIndex((p) => p.id === prize.id),
    prizeId: prize.id,
    powerUp: structuredClone(prize),
    draw: { pool: structuredClone(pool), tierOdds: { ...tierOdds } },
    revealed: false,
    used: false,
    expired: false,
  };
}
export function spinKeys(r: Round, p: Entrant) {
  const owner = battleOwner(r, p.id);
  const side = battleSides(r).find((s) => s.id === owner);
  if (!side) return [];
  const keys: string[] = [];
  if (r.bonusSpins !== false)
    for (const h of [0, 6, 12]) if (r.hole >= h) keys.push(`scheduled-${h}`);
  for (const h of r.settled) {
    if (!holeReady(r, h)) continue;
    const values = battleSides(r).map((s) => battleHoleValue(r, s, h));
    const worst =
      r.format === "Stableford" ? Math.min(...values) : Math.max(...values);
    if (
      battleHoleValue(r, side, h) === worst &&
      values.some((v) => v !== worst)
    )
      keys.push(`loss-${h}`);
  }
  return keys.filter(
    (key) =>
      !r.awards.some(
        (a) => (a.earnedBy ?? a.player) === owner && a.key === key,
      ),
  );
}
export const STORAGE_KEY = "flog.local.v1";
export function validateStore(v: unknown): v is Store {
  try {
    if (!v || typeof v !== "object") return false;
    const d = v as Store;
    const player = (p: Player) =>
      p &&
      typeof p.id === "string" &&
      !!p.id &&
      typeof p.name === "string" &&
      !!p.name.trim() &&
      Number.isFinite(p.hi) &&
      p.hi >= -10 &&
      p.hi <= 54 &&
      (p.avatarId === undefined ||
        (typeof p.avatarId === "string" &&
          p.avatarId.length > 0 &&
          p.avatarId.length <= 100));
    const award = (a: Award) =>
      a &&
      typeof a.id === "string" &&
      typeof a.player === "string" &&
      typeof a.key === "string" &&
      [
        a.earnedBy,
        a.transferredFrom,
        a.blockedBy,
        a.reflectedBy,
        a.selectedClub,
        a.usedBy,
      ].every((v) => v === undefined || typeof v === "string") &&
      Number.isInteger(a.prize) &&
      a.prize >= 0 &&
      (a.powerUp !== undefined
        ? isPowerUp(a.powerUp)
        : typeof a.prizeId === "string"
          ? prizes.some((p) => p.id === a.prizeId)
          : a.prize < legacyPrizeIds.length) &&
      [a.pendingChoice, a.discarded].every(
        (v) => v === undefined || typeof v === "boolean",
      ) &&
      typeof a.revealed === "boolean" &&
      typeof a.used === "boolean" &&
      (a.targetPlayer === undefined || typeof a.targetPlayer === "string") &&
      (a.usedOnHole === undefined ||
        (Number.isInteger(a.usedOnHole) &&
          a.usedOnHole >= 0 &&
          a.usedOnHole < 18)) &&
      Number.isInteger(a.hole) &&
      a.hole >= 0 &&
      a.hole < 18 &&
      (a.draw === undefined ||
        (a.draw &&
          Array.isArray(a.draw.pool) &&
          a.draw.pool.length > 0 &&
          a.draw.pool.every(isPowerUp) &&
          new Set(a.draw.pool.map((p) => p.id)).size === a.draw.pool.length &&
          a.draw.pool.some(
            (p) =>
              p.id === (a.powerUp?.id ?? a.prizeId ?? legacyPrizeIds[a.prize]),
          ) &&
          (a.draw.tierOdds === null || isTierOdds(a.draw.tierOdds))));
    return (
      d.version === 1 &&
      (d.photos === undefined ||
        (!!d.photos &&
          typeof d.photos === "object" &&
          !Array.isArray(d.photos) &&
          Object.entries(d.photos).every(
            ([id, photo]) =>
              id.length > 0 && id.length <= 100 && validPhoto(photo),
          ))) &&
      (d.appliedUpdates === undefined ||
        (Array.isArray(d.appliedUpdates) &&
          d.appliedUpdates.every((x) => typeof x === "string"))) &&
      Array.isArray(d.players) &&
      d.players.every(player) &&
      new Set(d.players.map((p) => p.id)).size === d.players.length &&
      Array.isArray(d.courses) &&
      d.courses.length > 0 &&
      d.courses.every(
        (c) =>
          typeof c.id === "string" &&
          typeof c.name === "string" &&
          Array.isArray(c.tees) &&
          c.tees.length > 0 &&
          c.tees.every(validTee),
      ) &&
      (d.demoAward === null || award(d.demoAward)) &&
      (d.demoAwards === undefined ||
        (Array.isArray(d.demoAwards) && d.demoAwards.every(award))) &&
      Array.isArray(d.rounds) &&
      d.rounds.every(
        (r) =>
          typeof r.id === "string" &&
          typeof r.created === "string" &&
          typeof r.course === "string" &&
          typeof r.handicapNote === "string" &&
          [100, 95, 85].includes(r.allowance) &&
          ["active", "paused", "complete", "abandoned"].includes(r.status) &&
          ["Classic", "One Club", "Wayneball", "Battle Golf", "Sixes"].includes(
            r.game,
          ) &&
          ["Stableford", "Strokeplay", "Matchplay"].includes(r.format) &&
          ["individual", "combined", "best-ball", "scramble"].includes(
            r.teamMode,
          ) &&
          Number.isInteger(r.hole) &&
          r.hole >= 0 &&
          r.hole < 18 &&
          Array.isArray(r.players) &&
          r.players.length > 0 &&
          (r.game !== "Sixes" ||
            (r.players.length === 3 &&
              r.format === "Strokeplay" &&
              r.teamMode === "individual")) &&
          r.players.every(
            (p) =>
              player(p) &&
              Number.isInteger(p.ph) &&
              p.ph >= -20 &&
              p.ph <= 200 &&
              (p.tee === undefined || validTee(p.tee)) &&
              (p.parAdjustment === undefined ||
                (Number.isInteger(p.parAdjustment) && p.parAdjustment >= 0)) &&
              (p.teamPlayers === undefined ||
                (Array.isArray(p.teamPlayers) &&
                  p.teamPlayers.every(
                    (member) =>
                      player(member) &&
                      member.tee !== undefined &&
                      validTee(member.tee) &&
                      Number.isInteger(member.ph),
                  ))),
          ) &&
          validTee(r.tee) &&
          r.scores &&
          r.teams &&
          (!teamBattle(r) ||
            (r.format !== "Matchplay" &&
              battleRoster(r).length === 4 &&
              battleMembers(r, "team-A").length === 2 &&
              battleMembers(r, "team-B").length === 2 &&
              (r.teamMode !== "scramble" ||
                (r.players.length === 2 &&
                  r.players.some((p) => p.id === "team-A") &&
                  r.players.some((p) => p.id === "team-B"))))) &&
          r.clubs &&
          r.wayne &&
          r.players.every(
            (p) =>
              Array.isArray(r.scores[p.id]) &&
              r.scores[p.id].length === 18 &&
              r.scores[p.id].every(
                (s) =>
                  s === null ||
                  s === "pickup" ||
                  s === "conceded" ||
                  (typeof s === "number" &&
                    Number.isInteger(s) &&
                    s >= 1 &&
                    s <= 30),
              ),
          ) &&
          Array.isArray(r.awards) &&
          r.awards.every(award) &&
          (r.activity === undefined ||
            (Array.isArray(r.activity) &&
              new Set(r.activity.map((e) => e.id)).size === r.activity.length &&
              r.activity.every(
                (e) =>
                  e &&
                  typeof e.id === "string" &&
                  !!e.id &&
                  typeof e.at === "string" &&
                  Number.isFinite(Date.parse(e.at)) &&
                  Number.isInteger(e.hole) &&
                  e.hole >= 0 &&
                  e.hole < 18 &&
                  [
                    "round",
                    "spin",
                    "award",
                    "use",
                    "block",
                    "reflect",
                    "steal",
                    "bag",
                    "hole",
                  ].includes(e.kind) &&
                  typeof e.description === "string" &&
                  !!e.description.trim() &&
                  (e.detail === undefined || typeof e.detail === "string") &&
                  (e.powerUp === undefined || isPowerUp(e.powerUp)),
              ))) &&
          (r.bonusSpins === undefined || typeof r.bonusSpins === "boolean") &&
          (r.startedHoles === undefined ||
            (Array.isArray(r.startedHoles) &&
              r.startedHoles.every(
                (h) => Number.isInteger(h) && h >= 0 && h < 18,
              ))) &&
          Array.isArray(r.settled) &&
          r.settled.every((h) => Number.isInteger(h) && h >= 0 && h < 18),
      )
    );
  } catch {
    return false;
  }
}
export function validTee(t: Tee) {
  return (
    t &&
    typeof t.id === "string" &&
    typeof t.category === "string" &&
    typeof t.source === "string" &&
    typeof t.verified === "boolean" &&
    (!t.verified || (t.rating !== null && t.slope !== null)) &&
    typeof t.name === "string" &&
    Array.isArray(t.holes) &&
    t.holes.length === 18 &&
    t.holes.every(
      (h) =>
        Number.isInteger(h.par) &&
        h.par >= 3 &&
        h.par <= 6 &&
        Number.isInteger(h.si) &&
        h.si >= 1 &&
        h.si <= 18 &&
        Number.isFinite(h.yards) &&
        h.yards > 0,
    ) &&
    new Set(t.holes.map((h) => h.si)).size === 18 &&
    (t.rating === null ||
      (Number.isFinite(t.rating) && t.rating > 40 && t.rating < 90)) &&
    (t.slope === null ||
      (Number.isInteger(t.slope) && t.slope >= 55 && t.slope <= 155))
  );
}
export function applyCourseUpdates(data: Store): Store {
  const hydrate = (a: Award): Award => {
    a = { ...a, expired: false };
    const thatsGood = prizes.find((p) => p.id === "thats-good");
    if (
      thatsGood &&
      a.powerUp?.id === "thats-good" &&
      a.powerUp.rule ===
        "On the green, record two putts. Timing needs agreement; demo only."
    ) {
      a = {
        ...a,
        powerUp: {
          ...a.powerUp,
          rule: thatsGood.rule,
        },
      };
    }
    const powerUp = prizeForAward(a);
    return a.powerUp && a.draw
      ? a
      : {
          ...a,
          prizeId: powerUp.id,
          powerUp: structuredClone(powerUp),
          draw: a.draw ?? {
            pool: prizes.some((p) => p.id === powerUp.id)
              ? prizes.map((p) =>
                  structuredClone(p.id === powerUp.id ? powerUp : p),
                )
              : [...structuredClone(prizes), structuredClone(powerUp)],
            tierOdds: null,
          },
        };
  };
  data = {
    ...data,
    courses: mergeCourseCatalogue(data.courses),
    rounds: data.rounds.map((r) => ({ ...r, awards: r.awards.map(hydrate) })),
    demoAward: data.demoAward ? hydrate(data.demoAward) : null,
    ...(data.demoAwards ? { demoAwards: data.demoAwards.map(hydrate) } : {}),
  };
  if (!data.appliedUpdates?.includes(ashburyRatingUpdate)) {
    data = {
      ...data,
      appliedUpdates: [...(data.appliedUpdates ?? []), ashburyRatingUpdate],
      courses: data.courses.map((c) =>
        ashburyRatingCourses.includes(c.id)
          ? { ...c, tees: c.tees.map((t) => confirmedTee(t, c.id)) }
          : c,
      ),
    };
  }
  if (data.appliedUpdates?.includes(ratingUpdate)) return data;
  return {
    ...data,
    appliedUpdates: [...(data.appliedUpdates ?? []), ratingUpdate],
    courses: data.courses.map((c) => {
      if (c.id !== "hennerton") return c;
      const tees = c.tees.map((t) => confirmedTee(t));
      const seeded =
        courseCatalogue.find((c) => c.id === "hennerton")?.tees ?? [];
      for (const tee of seeded)
        if (!tees.some((t) => t.id === tee.id)) tees.push(structuredClone(tee));
      return { ...c, tees };
    }),
  };
}
export function loadStore(storage: Pick<Storage, "getItem">): {
  data: Store;
  error: string;
} {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { data: structuredClone(seed), error: "" };
    const data = migrateBattleTiers(JSON.parse(raw));
    if (!validateStore(data)) throw Error();
    return { data: applyCourseUpdates(data), error: "" };
  } catch {
    return {
      data: structuredClone(seed),
      error:
        "Saved data could not be read. It has not been overwritten. Download the recovery file before resetting.",
    };
  }
}

export function migrateBattleTiers(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(migrateBattleTiers);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key === "Basic" ? "Common" : key === "Enhanced" ? "Rare" : key,
      key === "tier" && item === "Basic"
        ? "Common"
        : key === "tier" && item === "Enhanced"
          ? "Rare"
          : migrateBattleTiers(item),
    ]),
  );
}

export const usableAward = (a: Award) =>
  a.revealed && !a.used && !a.discarded && !a.pendingChoice;
export function stealableAwards(r: Round, thief: Award) {
  return r.awards.filter(
    (a) =>
      a.player !== thief.player &&
      usableAward(a) &&
      (prizeForAward(a).duration !== "Rest of round" ||
        !r.awards.some(
          (owned) =>
            (owned.player === thief.player ||
              owned.earnedBy === thief.player) &&
            prizeForAward(owned).id === prizeForAward(a).id,
        )),
  );
}
export function spinForPlayer(
  r: Round,
  player: string,
  key: string,
  pickTwoId?: string,
): { round: Round; awards: Award[] } {
  player = battleOwner(r, player);
  const side = battleSides(r).find((p) => p.id === player);
  if (
    !["active", "paused"].includes(r.status) ||
    !side ||
    !spinKeys(r, side).includes(key) ||
    (key.startsWith("loss-") && Number(key.slice(5)) >= r.hole)
  )
    throw Error("This spin is not available.");
  let awards = [...r.awards];
  if (pickTwoId) {
    const bonus = awards.find(
      (a) =>
        a.id === pickTwoId &&
        a.player === player &&
        usableAward(a) &&
        prizeForAward(a).id === "pick-2",
    );
    if (!bonus) throw Error("Pick 2 is not available.");
    awards = awards.map((a) =>
      a.id === bonus.id ? { ...a, used: true, usedOnHole: r.hole } : a,
    );
  }
  const gained: Award[] = [];
  for (const drawKey of pickTwoId ? [key, `bonus-${pickTwoId}`] : [key]) {
    const a = newAward(player, drawKey, r.hole, awards);
    if (inventoryCount(player, awards) >= POWER_UP_LIMIT)
      a.pendingChoice = true;
    awards.push(a);
    gained.push(a);
  }
  return { round: { ...r, awards }, awards: gained };
}

export const POWER_UP_LIMIT = 6;
export const inventoryCount = (player: string, awards: readonly Award[]) =>
  awards.filter(
    (a) => a.player === player && !a.used && !a.discarded && !a.pendingChoice,
  ).length;
export function inventoryGroups(awards: readonly Award[]): Award[][] {
  const groups: Award[][] = [];
  for (const a of awards) {
    if (a.discarded || a.pendingChoice) continue;
    const found =
      !a.used &&
      groups.find(
        (g) =>
          !g[0].used &&
          prizeForAward(g[0]).id === prizeForAward(a).id &&
          g[0].revealed === a.revealed,
      );
    if (found) found.push(a);
    else groups.push([a]);
  }
  return groups;
}
export const pendingBattleSpins = (r: Round, p: Entrant) =>
  spinKeys(r, p).filter(
    (key) => !key.startsWith("loss-") || Number(key.slice(5)) < r.hole,
  );
export function beginBattleHole(r: Round): Round {
  const legacy = Array.from({ length: 18 }, (_, h) => h).filter(
    (h) =>
      r.settled.includes(h) ||
      r.players.some((p) => r.scores[p.id][h] !== null),
  );
  return {
    ...r,
    startedHoles: [...new Set([...(r.startedHoles ?? legacy), r.hole])],
  };
}

export function resolvePowerChoice(
  r: Round,
  awardId: string,
  replaceId?: string,
): Round {
  const candidate = r.awards.find((a) => a.id === awardId);
  if (
    !candidate ||
    !candidate.pendingChoice ||
    candidate.discarded ||
    candidate.used
  )
    throw Error("This prize has already been resolved.");
  const replaced = replaceId
    ? r.awards.find(
        (a) =>
          a.id === replaceId &&
          a.player === candidate.player &&
          !a.used &&
          !a.discarded &&
          !a.pendingChoice,
      )
    : null;
  if (replaceId && !replaced)
    throw Error("Choose one of your held power-ups to replace.");
  return {
    ...r,
    awards: r.awards.map((a) =>
      a.id === candidate.id
        ? {
            ...a,
            pendingChoice: false,
            revealed: true,
            ...(!replaced ? { discarded: true } : {}),
          }
        : a.id === replaced?.id
          ? { ...a, discarded: true }
          : a,
    ),
  };
}

export function playerTeam(r: Round, p: Entrant): "A" | "B" | undefined {
  if (r.teamMode === "individual") return undefined;
  const team =
    r.teams[p.id] ??
    (p.id === "team-A" ? "A" : p.id === "team-B" ? "B" : undefined);
  return team === "A" || team === "B" ? team : undefined;
}

export function compactPhotos(store: Store): Store {
  if (!store.photos) return store;
  const referenced = new Set<string>();
  const visit = (p: Player | Entrant) => {
    if (p.avatarId) referenced.add(p.avatarId);
    if ("teamPlayers" in p) p.teamPlayers?.forEach(visit);
  };
  store.players.forEach(visit);
  store.rounds.forEach((r) => r.players.forEach(visit));
  return {
    ...store,
    photos: Object.fromEntries(
      Object.entries(store.photos).filter(([id]) => referenced.has(id)),
    ),
  };
}

export const teamBattle = (r: Round) =>
  r.game === "Battle Golf" && r.teamMode !== "individual";
export function battleRoster(r: Round): Entrant[] {
  return r.players.flatMap((p) =>
    p.teamPlayers?.length ? p.teamPlayers : [p],
  );
}
export function battleOwner(r: Round, id: string): string {
  if (!teamBattle(r)) return id;
  if (id === "team-A" || id === "team-B") return id;
  const team = r.teams[id];
  return team === "A" || team === "B" ? `team-${team}` : id;
}
export function battleMembers(r: Round, id: string): Entrant[] {
  const owner = battleOwner(r, id);
  return battleRoster(r).filter((p) => battleOwner(r, p.id) === owner);
}
export function battleSides(r: Round): Entrant[] {
  if (!teamBattle(r)) return r.players;
  return (["A", "B"] as const).map((t) => {
    const id = `team-${t}`,
      existing = r.players.find((p) => p.id === id);
    return (
      existing ?? {
        id,
        name: `Team ${t}`,
        hi: 0,
        ph: 0,
        members: battleMembers(r, id).map((p) => p.name),
      }
    );
  });
}
export function battleName(r: Round, id: string): string {
  return (
    battleSides(r).find((p) => p.id === battleOwner(r, id))?.name ??
    battleRoster(r).find((p) => p.id === id)?.name ??
    "Player"
  );
}
function battleHoleValue(r: Round, side: Entrant, h: number): number {
  if (!teamBattle(r) || r.teamMode === "scramble")
    return holeValue(r, side, h)!;
  const values = r.players
    .filter((p) => battleOwner(r, p.id) === side.id)
    .map((p) => holeValue(r, p, h)!);
  return r.teamMode === "best-ball"
    ? r.format === "Stableford"
      ? Math.max(...values)
      : Math.min(...values)
    : values.reduce((sum, v) => sum + v, 0);
}
export function powerTargets(
  r: Round,
  award: Award,
  actor?: string,
): Entrant[] {
  const prize = prizeForAward(award);
  return battleRoster(r).filter(
    (p) =>
      prize.target === "tee-shot" ||
      (p.id !== (actor ?? award.player) &&
        (!teamBattle(r) ||
          ["pick-me", "swapsies"].includes(prize.id) ||
          battleOwner(r, p.id) !== award.player)),
  );
}

export function readCourseCatalogue(value: unknown): Course[] {
  if (!Array.isArray(value) || !value.length)
    throw Error("courses.json must contain at least one course.");
  if (
    !value.every(
      (c) =>
        c &&
        typeof c.id === "string" &&
        c.id.trim() &&
        typeof c.name === "string" &&
        c.name.trim() &&
        Array.isArray(c.tees) &&
        c.tees.length &&
        c.tees.every((t: Tee) => validTee(t) && t.id.trim() && t.name.trim()) &&
        new Set(c.tees.map((t: Tee) => t.id)).size === c.tees.length,
    )
  )
    throw Error(
      "Invalid courses.json: each course needs an id, name and tees with 18 valid holes and unique stroke indexes. Unknown ratings must be null and verified must be false.",
    );
  if (new Set(value.map((c) => c.id)).size !== value.length)
    throw Error("Duplicate course id in courses.json.");
  return value as Course[];
}
export function mergeCourseCatalogue(
  local: Course[],
  catalogue: readonly Course[] = courseCatalogue,
): Course[] {
  const ids = new Set(local.map((c) => c.id));
  return [
    ...local,
    ...catalogue.filter((c) => !ids.has(c.id)).map((c) => structuredClone(c)),
  ];
}
