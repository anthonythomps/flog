export type Format = "Stableford" | "Strokeplay" | "Matchplay";
export type Game = "Classic" | "One Club" | "Wayneball" | "Battle Golf";
export type TeamMode = "individual" | "combined" | "best-ball" | "scramble";
export interface Player {
  id: string;
  name: string;
  hi: number;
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
export type Score = number | "pickup" | "conceded" | null;
export interface Entrant extends Player {
  ph: number;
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
  hole: number;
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
  rulesVersion: 1;
}
export interface Store {
  version: 1;
  players: Player[];
  courses: Course[];
  rounds: Round[];
  demoAward: Award | null;
}
const pars = [4, 4, 3, 3, 3, 4, 3, 4, 3, 4, 3, 4, 4, 3, 5, 3, 4, 5];
const sis = [10, 16, 6, 8, 14, 2, 18, 4, 12, 11, 7, 1, 17, 5, 13, 3, 15, 9];
const white = [
  329, 235, 165, 106, 134, 252, 123, 292, 125, 242, 180, 396, 249, 177, 459,
  181, 312, 441,
];
const yellow = [
  325, 213, 161, 102, 110, 242, 109, 256, 116, 224, 165, 392, 246, 175, 450,
  175, 306, 433,
];
export const seed: Store = {
  version: 1,
  players: [
    { id: "anthony", name: "Anthony", hi: 14.9 },
    { id: "nick", name: "Nick", hi: 8.3 },
    { id: "rich", name: "Rich", hi: 18.8 },
  ],
  courses: [
    {
      id: "hennerton",
      name: "Hennerton Golf Club",
      tees: [
        ["yellow", "Yellow", yellow],
        ["white", "White", white],
      ].map(([id, name, ys]) => ({
        id: id as string,
        name: name as string,
        category: "Men",
        holes: (ys as number[]).map((yards, i) => ({
          par: pars[i],
          si: sis[i],
          yards,
        })),
        rating: null,
        slope: null,
        verified: false,
        source:
          "Club scorecard; hole 18 corrected to par 5 by Anthony. Published Yellow table: CR 62.3 / slope 104, par 65 (4 April 2024). Ratings for corrected par-66 layout not verified.",
      })),
    },
  ],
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
  return shots(p.ph - base, r.tee.holes[h].si);
}
export function holeValue(r: Round, p: Entrant, h: number): number | null {
  const s = r.scores[p.id][h];
  if (r.format === "Stableford")
    return points(s, r.tee.holes[h].par, received(r, p, h));
  return typeof s === "number"
    ? s - received(r, p, h)
    : s === "conceded"
      ? Infinity
      : null;
}
export function holeReady(r: Round, h: number) {
  return (
    r.players.every((p) => r.scores[p.id][h] !== null) &&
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
export function waynePoints(r: Round, p: Entrant, h: number) {
  if (!holeReady(r, h)) return 0;
  const leader = r.players[h % 3];
  const choice = r.wayne[h];
  const pts = (x: Entrant) =>
    points(r.scores[x.id][h], r.tee.holes[h].par, received(r, x, h)) || 0;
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
export function totals(r: Round) {
  return r.players
    .map((p) => {
      let value = 0,
        played = 0,
        gross = 0;
      for (let h = 0; h < 18; h++) {
        const s = r.scores[p.id][h];
        if (s === null) continue;
        played++;
        if (typeof s === "number") gross += s;
        if (r.game === "Wayneball") value += waynePoints(r, p, h);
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
      r.format === "Strokeplay" ? a.value - b.value : b.value - a.value,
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
export const prizes = [
  {
    name: "Mulligan",
    symbol: "↶",
    tier: "Basic",
    duration: "One use",
    rule: "Re-hit a shot.",
  },
  {
    name: "1 Man Scramble",
    symbol: "⛳",
    tier: "Enhanced",
    duration: "One hole",
    rule: "Play this hole as a two-ball scramble.",
  },
  {
    name: "That’s a Bogey",
    symbol: "✦",
    tier: "Legendary",
    duration: "One use",
    rule: "At the end of a hole, record a bogey.",
  },
  {
    name: "That’s Good",
    symbol: "✓",
    tier: "Basic",
    duration: "One use",
    rule: "On the green, record two putts. Timing needs agreement; demo only.",
  },
  {
    name: "Tee Up",
    symbol: "⚑",
    tier: "Basic",
    duration: "Rest of round",
    rule: "Play from the furthest-forward tee. Scoring tees and handicap stay fixed; house-rule demo.",
  },
  {
    name: "Bunker Immunity",
    symbol: "⬟",
    tier: "Enhanced",
    duration: "Rest of round",
    rule: "Move out of a bunker, no nearer the hole.",
  },
  {
    name: "Fairway Finder",
    symbol: "ϟ",
    tier: "Legendary",
    duration: "Rest of round",
    rule: "Move from rough to fairway.",
  },
];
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
export function newAward(player: string, key: string, hole: number): Award {
  return {
    id: uid(),
    player,
    key,
    hole,
    prize: Math.floor(Math.random() * prizes.length),
    revealed: false,
    used: false,
    expired: false,
  };
}
export function spinKeys(r: Round, p: Entrant) {
  const keys: string[] = [];
  for (const h of [0, 6, 12]) if (r.hole >= h) keys.push(`scheduled-${h}`);
  for (const h of r.settled) {
    const vals = r.players.map((x) => holeValue(r, x, h)!);
    const best =
      r.format === "Stableford" ? Math.max(...vals) : Math.min(...vals);
    const val = holeValue(r, p, h)!;
    if (val !== best) keys.push(`loss-${h}`);
  }
  return keys.filter(
    (key) => !r.awards.some((a) => a.player === p.id && a.key === key),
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
      p.hi <= 54;
    const award = (a: Award) =>
      a &&
      typeof a.id === "string" &&
      typeof a.player === "string" &&
      typeof a.key === "string" &&
      Number.isInteger(a.prize) &&
      a.prize >= 0 &&
      a.prize < prizes.length &&
      typeof a.revealed === "boolean" &&
      typeof a.used === "boolean" &&
      Number.isInteger(a.hole) &&
      a.hole >= 0 &&
      a.hole < 18;
    return (
      d.version === 1 &&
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
      Array.isArray(d.rounds) &&
      d.rounds.every(
        (r) =>
          typeof r.id === "string" &&
          typeof r.created === "string" &&
          typeof r.course === "string" &&
          typeof r.handicapNote === "string" &&
          [100, 95, 85].includes(r.allowance) &&
          ["active", "paused", "complete", "abandoned"].includes(r.status) &&
          ["Classic", "One Club", "Wayneball", "Battle Golf"].includes(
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
          r.players.every(
            (p) =>
              player(p) && Number.isInteger(p.ph) && p.ph >= -20 && p.ph <= 200,
          ) &&
          validTee(r.tee) &&
          r.scores &&
          r.teams &&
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
export function loadStore(storage: Pick<Storage, "getItem">): {
  data: Store;
  error: string;
} {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { data: structuredClone(seed), error: "" };
    const data = JSON.parse(raw);
    if (!validateStore(data)) throw Error();
    return { data, error: "" };
  } catch {
    return {
      data: structuredClone(seed),
      error:
        "Saved data could not be read. It has not been overwritten. Download the recovery file before resetting.",
    };
  }
}
