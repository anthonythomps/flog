import { recordBattleActivity } from "./activity";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  wheelPrizes,
  wheelLanding,
  wheelIndex,
  wheelSegments,
  wheelOdds,
} from "./wheel";
import {
  prizeChances,
  drawPrize,
  tierShares,
  tierOdds,
  isTierOdds,
} from "./battleOdds";
import {
  seed as productionSeed,
  courseHandicap,
  courseCatalogue,
  readCourseCatalogue,
  mergeCourseCatalogue,
  playingHandicap,
  scrambleHandicap,
  shots,
  points,
  received,
  holeValue,
  totals,
  teamTotals,
  waynePoints,
  sixesPoints,
  wayneRemaining,
  spinKeys,
  newAward,
  eligiblePowerUps,
  loadStore,
  validateStore,
  holeReady,
  STORAGE_KEY,
  type Round,
  playerTee,
  playerTeam,
  battleSides,
  battleOwner,
  battleMembers,
  powerTargets,
  compactPhotos,
  handicapForTee,
  applyCourseUpdates,
  prizes,
  prizeForAward,
  readPowerUps,
  usePowerUp,
  spinForPlayer,
  inventoryCount,
  inventoryGroups,
  resolvePowerChoice,
  stealableAwards,
  defaultTee,
} from "./model";
import testPlayers from "../tests/players.json";
const seed = { ...productionSeed, players: testPlayers };
function round(): Round {
  const ps = seed.players.map((p, i) => ({ ...p, ph: [10, 4, 20][i] }));
  return {
    id: "test",
    created: "2026-11-27",
    status: "active",
    game: "Classic",
    format: "Stableford",
    teamMode: "individual",
    course: "Test",
    tee: structuredClone(seed.courses[0].tees[0]),
    players: ps,
    teams: { alex: "A", sam: "B", taylor: "A" },
    scores: Object.fromEntries(ps.map((p) => [p.id, Array(18).fill(null)])),
    hole: 0,
    handicapNote: "test",
    allowance: 100,
    clubs: {},
    wayne: {},
    awards: [],
    settled: [],
    rulesVersion: 1,
  };
}
test("Hennerton has confirmed Yellow, White and Red ratings, par 66 and unique stroke indexes", () => {
  for (const tee of seed.courses[0].tees) {
    assert.equal(
      tee.holes.reduce((s, h) => s + h.par, 0),
      66,
    );
    assert.equal(tee.holes[17].par, 5);
    assert.equal(new Set(tee.holes.map((h) => h.si)).size, 18);
    assert.equal(tee.verified, true);
    assert.deepEqual(
      [tee.rating, tee.slope],
      (
        { yellow: [62.3, 104], white: [63.2, 106], red: [64.1, 109] } as Record<
          string,
          number[]
        >
      )[tee.id],
    );
  }
});
test("WHS course and playing handicaps use slope, CR minus par, allowance before rounding", () => {
  assert.ok(
    Math.abs(courseHandicap(14.9, 62.3, 104, 65) - 11.0132743363) < 0.00001,
  );
  assert.equal(playingHandicap(11.013274, 95), 10);
  assert.equal(playingHandicap(11.013274, 100), 11);
  assert.equal(playingHandicap(10.5, 100), 11);
  assert.equal(playingHandicap(-2.5, 100), -2);
});
test("shots allocate full strokes, multiple strokes and plus handicaps", () => {
  assert.equal(shots(20, 1), 2);
  assert.equal(shots(20, 2), 2);
  assert.equal(shots(20, 3), 1);
  assert.equal(shots(36, 18), 2);
  assert.equal(shots(-2, 18), -1);
  assert.equal(shots(-2, 17), -1);
  assert.equal(shots(-2, 16), 0);
  assert.equal(
    Array.from({ length: 18 }, (_, i) => shots(-20, i + 1)).reduce(
      (a, b) => a + b,
    ),
    -20,
  );
});
test("blank is not par, pickup earns zero and never a gross score", () => {
  assert.equal(points(null, 4, 1), null);
  assert.equal(points(4, 4, 0), 2);
  assert.equal(points(5, 4, 1), 2);
  assert.equal(points(3, 4, 2), 5);
  assert.equal(points(12, 4, 0), 0);
  assert.equal(points("pickup", 4, 2), 0);
  const r = round();
  r.scores.alex[0] = "pickup";
  assert.equal(totals(r).find((p) => p.id === "alex")!.gross, 0);
});
test("strokeplay net totals use only entered scores", () => {
  const r = round();
  r.format = "Strokeplay";
  r.scores.alex[0] = 5;
  assert.equal(holeValue(r, r.players[0], 0), 4);
  assert.equal(totals(r).find((p) => p.id === "alex")!.value, 0);
  assert.equal(totals(r).find((p) => p.id === "alex")!.played, 1);
});
test("singles matchplay uses handicap difference and supports concessions", () => {
  const r = round();
  r.format = "Matchplay";
  r.players = r.players.slice(0, 2);
  assert.equal(received(r, r.players[0], 2), 1);
  assert.equal(received(r, r.players[1], 2), 0);
  r.scores.alex[2] = 4;
  r.scores.sam[2] = 4;
  assert.equal(totals(r)[0].id, "alex");
  assert.equal(totals(r)[0].value, 1);
  r.scores.sam[0] = "conceded";
  r.scores.alex[0] = 5;
  assert.equal(totals(r)[0].value, 2);
});
test("combined adds both scores; best ball takes best net result", () => {
  const r = round();
  r.scores.alex[0] = 5;
  r.scores.taylor[0] = 6;
  r.scores.sam[0] = 4;
  r.teamMode = "combined";
  assert.equal(teamTotals(r).find((t) => t.name === "Team A")!.value, 3);
  r.teamMode = "best-ball";
  assert.equal(teamTotals(r).find((t) => t.name === "Team A")!.value, 2);
  r.format = "Strokeplay";
  assert.equal(teamTotals(r).find((t) => t.name === "Team A")!.value, 0);
});
test("Wayneball pairs share total and lone player doubles; solo leader faces other pair", () => {
  const r = round();
  r.game = "Wayneball";
  r.players.forEach((p) => (r.scores[p.id][0] = 4));
  r.wayne[0] = "sam";
  assert.equal(waynePoints(r, r.players[0], 0), 5);
  assert.equal(waynePoints(r, r.players[1], 0), 5);
  assert.equal(waynePoints(r, r.players[2], 0), 6);
  r.wayne[0] = "solo";
  assert.equal(waynePoints(r, r.players[0], 0), 6);
  assert.equal(waynePoints(r, r.players[1], 0), 5);
  assert.equal(waynePoints(r, r.players[2], 0), 5);
  assert.equal(wayneRemaining(r, "alex", "solo"), 2);
});
test("One Club cannot complete hole without all saved draws", () => {
  const r = round();
  r.game = "One Club";
  r.players.forEach((p) => (r.scores[p.id][0] = 4));
  assert.equal(holeReady(r, 0), false);
  r.players.forEach((p) => (r.clubs[`${p.id}-0`] = "7 iron"));
  assert.equal(holeReady(r, 0), true);
});
test("Battle loss spins go only to the worst scores including ties for last", () => {
  const r = round();
  r.game = "Battle Golf";
  r.players.forEach((p) => (p.ph = 0));
  r.scores.alex[0] = 4;
  r.scores.sam[0] = 5;
  r.scores.taylor[0] = 6;
  r.settled = [0];
  assert.deepEqual(spinKeys(r, r.players[0]), ["scheduled-0"]);
  assert.deepEqual(spinKeys(r, r.players[1]), ["scheduled-0"]);
  assert.deepEqual(spinKeys(r, r.players[2]), ["scheduled-0", "loss-0"]);
  r.scores.sam[0] = 6;
  assert.deepEqual(spinKeys(r, r.players[1]), ["scheduled-0", "loss-0"]);
  assert.deepEqual(spinKeys(r, r.players[2]), ["scheduled-0", "loss-0"]);
  r.scores.sam[0] = 4;
  assert.deepEqual(spinKeys(r, r.players[1]), ["scheduled-0"]);
  r.scores.taylor[0] = 4;
  assert.deepEqual(spinKeys(r, r.players[2]), ["scheduled-0"]);
});
test("awards, inventory, draws, choices, paused status and snapshots survive storage recovery", () => {
  const r = round();
  r.status = "paused";
  r.awards = [newAward("alex", "scheduled-0", 0)];
  r.clubs["alex-0"] = "Driver";
  r.wayne[0] = "solo";
  r.scores.alex[0] = 5;
  const data = structuredClone(seed);
  data.rounds = [r];
  data.players[0].hi = 5;
  const storage = {
    getItem: (key: string) =>
      key === STORAGE_KEY ? JSON.stringify(data) : null,
  };
  const result = loadStore(storage);
  assert.equal(result.error, "");
  assert.deepEqual(result.data, data);
  assert.equal(result.data.rounds[0].players[0].hi, 15);
  assert.equal(result.data.rounds[0].awards[0].prize, r.awards[0].prize);
});
test("invalid storage is surfaced without treating it as a new empty scorebook", () => {
  const result = loadStore({ getItem: () => "{broken" });
  assert.match(result.error, /not been overwritten/);
  assert.equal(validateStore({ version: 2 }), false);
});

test("scramble applies weights in handicap order before final rounding", () => {
  assert.equal(scrambleHandicap([20, 10]), 7);
  assert.equal(scrambleHandicap([40, 10, 30, 20]), 15);
  assert.equal(scrambleHandicap([9.8, 19.9]), 6);
  assert.throws(() => scrambleHandicap([1, 2, 3]));
});

test("each player gets their selected tee's rating, allowance, par and stroke index", () => {
  const r = round();
  r.players[0].tee = structuredClone(seed.courses[0].tees[1]);
  r.players[0].tee.holes[0].par = 5;
  r.players[0].tee.holes[0].si = 18;
  r.players[1].tee = structuredClone(seed.courses[0].tees[0]);
  r.scores.alex[0] = 5;
  r.scores.sam[0] = 5;
  assert.equal(received(r, r.players[0], 0), 0);
  assert.equal(holeValue(r, r.players[0], 0), 2);
  assert.equal(holeValue(r, r.players[1], 0), 1);
  assert.deepEqual(
    handicapForTee(14.9, seed.courses[0].tees[0], "Stableford", 95),
    { ph: 10, parAdjustment: 0 },
  );
  assert.deepEqual(
    handicapForTee(8.3, seed.courses[0].tees[1], "Stableford", 95),
    { ph: 5, parAdjustment: 0 },
  );
  assert.deepEqual(
    handicapForTee(18.8, seed.courses[0].tees[2], "Stableford", 95),
    { ph: 15, parAdjustment: 0 },
  );
  const higherPar = structuredClone(seed.courses[0].tees[0]);
  higherPar.holes[0].par = 5;
  assert.deepEqual(handicapForTee(14.9, higherPar, "Strokeplay", 95, 66), {
    ph: 10,
    parAdjustment: 1,
  });
  assert.deepEqual(handicapForTee(14.9, higherPar, "Matchplay", 95, 66), {
    ph: 10,
    parAdjustment: 1,
  });
  assert.equal(playerTee(r, r.players[2]), r.tee);
});
test("existing course data receives confirmed ratings and Red tees once without rewriting rounds", () => {
  const old = structuredClone(seed);
  delete old.appliedUpdates;
  old.courses[0].tees = old.courses[0].tees
    .slice(0, 2)
    .map((t) => ({ ...t, rating: null, slope: null, verified: false }));
  const r = round();
  r.tee = structuredClone(old.courses[0].tees[0]);
  old.rounds = [r];
  const original = JSON.stringify(r);
  const upgraded = loadStore({ getItem: () => JSON.stringify(old) });
  assert.equal(upgraded.error, "");
  assert.equal(upgraded.data.courses[0].tees.length, 3);
  assert.equal(upgraded.data.courses[0].tees[0].rating, 62.3);
  assert.equal(upgraded.data.courses[0].tees[1].slope, 106);
  assert.equal(upgraded.data.courses[0].tees[2].category, "Women");
  assert.equal(JSON.stringify(upgraded.data.rounds[0]), original);
  upgraded.data.courses[0].tees[0].rating = 63;
  assert.equal(applyCourseUpdates(upgraded.data).courses[0].tees[0].rating, 63);
  assert.equal(validateStore(upgraded.data), true);
});
test("mixed-tee snapshots, including team participants, survive refresh and reject malformed tees", () => {
  const data = structuredClone(seed),
    r = round();
  r.players.forEach(
    (p, i) => (p.tee = structuredClone(seed.courses[0].tees[i])),
  );
  data.rounds = [r];
  assert.deepEqual(
    loadStore({
      getItem: () => JSON.stringify(data),
    }).data.rounds[0].players.map((p) => p.tee?.id),
    ["yellow", "white", "red"],
  );
  r.players[0].tee!.holes.pop();
  assert.equal(validateStore(data), false);
});

test("Yellow is the actual initial tee even when a course lists White first", () => {
  const c = structuredClone(seed.courses[0]);
  c.tees.reverse();
  assert.equal(defaultTee(c).id, "yellow");
  c.tees = c.tees.filter((t) => t.id !== "yellow");
  assert.equal(defaultTee(c), c.tees[0]);
});
test("catalogue JSON has all four new prizes with the agreed tiers, durations and targets", () => {
  assert.ok(prizes.length >= 11);
  for (const [id, tier, duration, target] of [
    ["reverse-mulligan", "Rare", "One use", "opponent"],
    ["bigger-holes", "Legendary", "Rest of round", undefined],
    ["pick-me", "Common", "One use", "opponent"],
    ["thats-my-ball", "Rare", "One use", "tee-shot"],
  ]) {
    const p = prizes.find((x) => x.id === id)!;
    assert.ok(p);
    assert.deepEqual([p.tier, p.duration, p.target], [tier, duration, target]);
  }
  assert.match(
    prizes.find((p) => p.id === "bigger-holes")!.rule,
    /putter length/,
  );
  assert.throws(() => readPowerUps([...prizes, prizes[0]]), /Duplicate/);
  assert.throws(
    () => readPowerUps([{ ...prizes[0], duration: "Sometimes" }]),
    /Invalid/,
  );
});
test("catalogue reordering and editing cannot change saved awards, including legacy numeric awards", () => {
  const a = newAward("alex", "test", 0);
  const original = structuredClone(prizeForAward(a));
  const edited = prizes
    .map((p) => ({ ...p, name: "Updated name", rule: "Updated rule" }))
    .reverse();
  assert.deepEqual(prizeForAward(a, edited), original);
  const legacy = { ...a, prize: 0, prizeId: undefined, powerUp: undefined };
  assert.equal(prizeForAward(legacy, [...prizes].reverse()).id, "mulligan");
  const data = structuredClone(seed);
  const r = round();
  r.awards = [legacy];
  data.rounds = [r];
  const restored = loadStore({ getItem: () => JSON.stringify(data) }).data
    .rounds[0].awards[0];
  assert.equal(restored.prizeId, "mulligan");
  assert.equal(restored.powerUp!.name, "Mulligan");
});
test("one-use targeted power-ups record eligible players and cannot be used again", () => {
  let r = round();
  r.game = "Battle Golf";
  const awarded = (id: string) => {
    const index = prizes.findIndex((p) => p.id === id);
    return {
      ...newAward("alex", id, 0),
      prize: index,
      prizeId: id,
      powerUp: structuredClone(prizes[index]),
      revealed: true,
    };
  };
  for (const id of ["reverse-mulligan", "pick-me", "swapsies"]) {
    r.awards = [awarded(id)];
    const a = r.awards[0];
    assert.throws(() => usePowerUp(r, a.id, "alex"), /eligible/);
    assert.throws(() => usePowerUp(r, a.id), /eligible/);
    const scores = structuredClone(r.scores);
    r = usePowerUp(r, a.id, "sam");
    assert.equal(r.awards[0].targetPlayer, "sam");
    assert.equal(r.awards[0].usedOnHole, 0);
    assert.equal(r.awards[0].used, true);
    assert.deepEqual(r.scores, scores);
    assert.throws(() => usePowerUp(r, a.id, "taylor"), /cannot/);
  }
  r.awards = [awarded("thats-my-ball")];
  r = usePowerUp(r, r.awards[0].id, "alex");
  assert.equal(r.awards[0].targetPlayer, "alex");
  const data = structuredClone(seed);
  data.rounds = [r];
  assert.equal(validateStore(data), true);
  assert.equal(
    loadStore({ getItem: () => JSON.stringify(data) }).data.rounds[0].awards[0]
      .targetPlayer,
    "alex",
  );
  r.awards = [awarded("bigger-holes")];
  assert.throws(() => usePowerUp(r, r.awards[0].id), /not manually/);
});

test("wheel always lands the saved award at the pointer across catalogue sizes", () => {
  for (const count of [1, 2, 7, 11, 17])
    for (let index = 0; index < count; index++) {
      const landing = wheelLanding(index, count);
      assert.equal(wheelIndex(landing, count), index);
      assert.ok(landing >= 5 * 360);
    }
  assert.throws(() => wheelLanding(-1, 11));
  assert.throws(() => wheelLanding(11, 11));
  const award = newAward("alex", "wheel", 0);
  const selected = prizeForAward(award);
  const withoutSaved = prizes.filter((p) => p.id !== selected.id).reverse();
  const items = wheelPrizes({ ...award, draw: undefined }, withoutSaved);
  assert.equal(items.at(-1)!.id, selected.id);
  assert.equal(
    wheelIndex(wheelLanding(items.length - 1, items.length), items.length),
    items.length - 1,
  );
  assert.deepEqual(items.at(-1), selected);
});
test("catalogue includes distinct locally bundled illustrations and valid image paths", () => {
  const illustrated = prizes.filter((p) => p.image);
  const images = illustrated.map((p) => p.image);
  assert.ok(illustrated.length >= 11);
  assert.ok(new Set(images).size >= 11);
  for (const p of illustrated) {
    assert.ok(
      existsSync(new URL("../public/" + p.image, import.meta.url)),
      `${p.id} artwork exists`,
    );
  }
  assert.throws(
    () => readPowerUps([{ ...prizes[0], image: "../../private.svg" }]),
    /Invalid/,
  );
});

test("tier probabilities and visible segment areas both total 65/25/10", () => {
  const chances = prizeChances(prizes);
  assert.ok(Math.abs(chances.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  for (const tier of ["Common", "Rare", "Legendary"] as const) {
    const sum = prizes.reduce(
      (a, p, i) => a + (p.tier === tier ? chances[i] : 0),
      0,
    );
    assert.ok(Math.abs(sum * 100 - tierOdds[tier]) < 1e-10);
  }
  const segments = wheelSegments(prizes);
  assert.ok(
    Math.abs(segments.reduce((a, s) => a + s.end - s.start, 0) - 360) < 1e-10,
  );
  prizes.forEach((p, i) => {
    assert.ok(
      Math.abs((segments[i].end - segments[i].start) / 360 - chances[i]) <
        1e-12,
    );
    assert.equal(wheelIndex(wheelLanding(i, segments), segments), i);
  });
  const counts = { Common: 0, Rare: 0, Legendary: 0 };
  for (let i = 0; i < 12000; i++)
    counts[drawPrize(prizes, (i + 0.5) / 12000).tier]++;
  assert.deepEqual(counts, { Common: 7800, Rare: 3000, Legendary: 1200 });
  assert.equal(isTierOdds({ Common: 65, Rare: 25, Legendary: 10 }), true);
  assert.equal(isTierOdds({ Common: 65, Rare: 25, Legendary: 20 }), false);
});
test("round-long prizes leave only their owners pool, while consumables can repeat", () => {
  const owned = prizes
    .filter((p) => p.duration === "Rest of round")
    .map((p, i) => ({
      ...newAward("alex", "fixture-" + p.id, 0),
      prize: prizes.findIndex((x) => x.id === p.id),
      prizeId: p.id,
      powerUp: structuredClone(p),
    }));
  const r = round();
  r.awards = owned;
  const pool = eligiblePowerUps("alex", owned);
  assert.equal(
    pool.some((p) => p.duration === "Rest of round"),
    false,
  );
  assert.equal(eligiblePowerUps("sam", owned).length, prizes.length);
  for (const t of ["Common", "Rare", "Legendary"] as const)
    assert.ok(Math.abs(tierShares(pool)[t] - tierOdds[t]) < 1e-10);
  const mulligan = {
    ...newAward("alex", "mulligan", 0),
    prizeId: "mulligan",
    powerUp: structuredClone(prizes.find((p) => p.id === "mulligan")!),
  };
  assert.ok(
    eligiblePowerUps("alex", [...owned, mulligan]).some(
      (p) => p.id === "mulligan",
    ),
  );
  const saved = newAward("alex", "scheduled-6", 6, owned);
  assert.equal(
    saved.draw!.pool.some((p) => p.duration === "Rest of round"),
    false,
  );
  assert.equal(saved.draw!.pool.length, pool.length);
  assert.deepEqual(saved.draw!.tierOdds, tierOdds);
  const data = structuredClone(seed);
  data.rounds = [r];
  const recovered = loadStore({ getItem: () => JSON.stringify(data) }).data;
  assert.deepEqual(
    eligiblePowerUps("alex", recovered.rounds[0].awards).map((p) => p.id),
    pool.map((p) => p.id),
  );
  assert.throws(() => drawPrize([]), /No eligible/);
});
test("saved draw pool and odds remain stable when the live catalogue or ownership changes", () => {
  const a = newAward("alex", "test", 0);
  const items = wheelPrizes(a, []);
  assert.deepEqual(items, a.draw!.pool);
  assert.deepEqual(wheelOdds(a), tierOdds);
  const old = { ...a, draw: undefined };
  assert.equal(wheelOdds(old), null);
  const archivedShares = tierShares(wheelPrizes(old), wheelOdds(old));
  assert.ok(
    Math.abs(
      archivedShares.Common -
        (prizes.filter((p) => p.tier === "Common").length / prizes.length) *
          100,
    ) < 1e-10,
  );
  const onlyCommon = prizes.filter((p) => p.tier === "Common");
  assert.ok(Math.abs(tierShares(onlyCommon).Common - 100) < 1e-10);
  assert.equal(tierShares(onlyCommon).Legendary, 0);
});

test("Wayneball updates solo and shared pair points before all scores arrive", () => {
  const r = round();
  r.game = "Wayneball";
  r.players.forEach((p) => (p.ph = 0));
  const [a, b, c] = r.players;
  r.wayne[0] = "solo";
  r.scores[a.id][0] = r.tee.holes[0].par;
  assert.equal(holeReady(r, 0), false);
  assert.equal(waynePoints(r, a, 0), 4);
  assert.equal(totals(r).find((p) => p.id === a.id)!.value, 4);
  r.scores[b.id][0] = r.tee.holes[0].par;
  assert.equal(waynePoints(r, b, 0), 2);
  assert.equal(waynePoints(r, c, 0), 2);
  assert.equal(totals(r).find((p) => p.id === c.id)!.value, 2);
  r.wayne[0] = b.id;
  assert.equal(waynePoints(r, a, 0), 4);
  assert.equal(waynePoints(r, c, 0), 0);
  r.scores[c.id][0] = r.tee.holes[0].par - 1;
  assert.equal(waynePoints(r, c, 0), 6);
  r.scores[c.id][0] = "pickup";
  assert.equal(waynePoints(r, c, 0), 0);
  delete r.wayne[0];
  assert.equal(waynePoints(r, a, 0), 0);
});

test("Battle Golf pre-hole progress survives recovery and validates hole indexes", () => {
  const r = round();
  r.game = "Battle Golf";
  r.startedHoles = [0, 6];
  const store = { ...structuredClone(seed), rounds: [r] };
  const recovered = loadStore({ getItem: () => JSON.stringify(store) });
  assert.deepEqual(recovered.data.rounds[0].startedHoles, [0, 6]);
  r.startedHoles = [18];
  assert.equal(validateStore(store), false);
});

function power(id: string, player = "alex", key = `fixture-${id}`) {
  const a = newAward(player, key, 0);
  const p = prizes.find((p) => p.id === id)!;
  return {
    ...a,
    prizeId: id,
    prize: prizes.indexOf(p),
    powerUp: structuredClone(p),
    draw: undefined,
    revealed: true,
  };
}
test("legacy saved tier names migrate with snapshot odds and recover normally", () => {
  const r = round();
  r.awards = [power("reverse-mulligan")];
  r.awards[0].draw = {
    pool: structuredClone(prizes),
    tierOdds: { ...tierOdds },
  };
  const old = JSON.stringify({ ...structuredClone(seed), rounds: [r] })
    .replaceAll('"Common"', '"Basic"')
    .replaceAll('"Rare"', '"Enhanced"');
  const loaded = loadStore({ getItem: () => old });
  assert.equal(loaded.error, "");
  assert.equal(prizeForAward(loaded.data.rounds[0].awards[0]).tier, "Rare");
  assert.deepEqual(loaded.data.rounds[0].awards[0].draw!.tierOdds, tierOdds);
});
test("stealing moves a usable award without recreating the original owner's spin", () => {
  let r = round();
  r.game = "Battle Golf";
  r.awards = [power("ill-take-that"), power("tee-up", "sam", "scheduled-0")];
  const [thief, stolen] = r.awards;
  assert.equal(stealableAwards(r, thief).length, 1);
  r = usePowerUp(r, thief.id, "sam", { selectedAward: stolen.id });
  assert.equal(r.awards.find((a) => a.id === stolen.id)!.player, "alex");
  assert.equal(r.awards.find((a) => a.id === stolen.id)!.earnedBy, "sam");
  assert.equal(spinKeys(r, r.players[1]).includes("scheduled-0"), false);
  for (const p of ["alex", "sam"])
    assert.equal(
      eligiblePowerUps(p, r.awards).some((p) => p.id === "tee-up"),
      false,
    );
  assert.throws(() =>
    usePowerUp(r, thief.id, "sam", { selectedAward: stolen.id }),
  );
  const restored = loadStore({
    getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
  });
  assert.equal(restored.error, "");
  assert.equal(restored.data.rounds[0].awards[1].transferredFrom, "sam");
});
test("No thanks consumes both powers and blocks theft or a targeted effect", () => {
  for (const id of [
    "ill-take-that",
    "reverse-mulligan",
    "im-the-caddy",
    "swapsies",
  ]) {
    const r = round();
    r.awards = [power(id), power("no-thanks", "sam"), power("mulligan", "sam")];
    const next = usePowerUp(r, r.awards[0].id, "sam", {
      blockAward: r.awards[1].id,
      selectedAward: r.awards[2].id,
    });
    assert.equal(next.awards[0].blockedBy, r.awards[1].id);
    assert.equal(next.awards[0].used, true);
    assert.equal(next.awards[1].used, true);
    assert.equal(next.awards[2].player, "sam");
    assert.throws(() =>
      usePowerUp(r, r.awards[0].id, "taylor", { blockAward: r.awards[1].id }),
    );
  }
});
test("You decide grants a chosen eligible award and the caddy records a club", () => {
  let r = round();
  r.awards = [power("you-decide"), power("im-the-caddy"), power("tee-up")];
  assert.throws(() =>
    usePowerUp(r, r.awards[0].id, undefined, { selectedPrize: "tee-up" }),
  );
  r = usePowerUp(r, r.awards[0].id, undefined, {
    selectedPrize: "bigger-holes",
  });
  assert.equal(prizeForAward(r.awards.at(-1)!).id, "bigger-holes");
  assert.equal(r.awards.at(-1)!.revealed, true);
  assert.throws(() => usePowerUp(r, r.awards[1].id, "sam"));
  r = usePowerUp(r, r.awards[1].id, "sam", { club: "Putter" });
  assert.equal(r.awards[1].selectedClub, "Putter");
});
test("Pick 2 consumes once at spin time, saves two draws and never rerolls on recovery", () => {
  const r = round();
  r.game = "Battle Golf";
  r.awards = [power("pick-2")];
  assert.throws(() => usePowerUp(r, r.awards[0].id));
  const draw = spinForPlayer(r, "alex", "scheduled-0", r.awards[0].id);
  assert.equal(draw.awards.length, 2);
  assert.equal(draw.round.awards.length, 3);
  assert.equal(draw.round.awards[0].used, true);
  assert.throws(() => spinForPlayer(draw.round, "alex", "scheduled-0"));
  const saved = loadStore({
    getItem: () =>
      JSON.stringify({ ...structuredClone(seed), rounds: [draw.round] }),
  });
  assert.equal(saved.error, "");
  assert.deepEqual(
    saved.data.rounds[0].awards.map((a) => a.id),
    draw.round.awards.map((a) => a.id),
  );
  assert.throws(() => spinForPlayer(r, "sam", "scheduled-0", r.awards[0].id));
  assert.equal(spinForPlayer(r, "alex", "scheduled-0").awards.length, 1);
});

test("inventory cap counts duplicate copies and used powers free a slot", () => {
  let r = round();
  r.game = "Battle Golf";
  r.awards = Array.from({ length: 6 }, (_, i) =>
    power("mulligan", "alex", `fixture-${i}`),
  );
  assert.equal(inventoryCount("alex", r.awards), 6);
  assert.equal(inventoryGroups(r.awards)[0].length, 6);
  const fullDraw = spinForPlayer(r, "alex", "scheduled-0");
  assert.equal(fullDraw.awards[0].pendingChoice, true);
  assert.equal(inventoryCount("alex", fullDraw.round.awards), 6);
  r = usePowerUp(r, r.awards[0].id);
  assert.equal(inventoryCount("alex", r.awards), 5);
  assert.equal(inventoryGroups(r.awards).find((g) => !g[0].used)!.length, 5);
  r = spinForPlayer(r, "alex", "scheduled-0").round;
  assert.equal(inventoryCount("alex", r.awards), 6);
});
test("Pick 2 respects capacity after consuming its own card", () => {
  const r = round();
  r.game = "Battle Golf";
  r.awards = [
    power("pick-2"),
    ...Array.from({ length: 5 }, () => power("mulligan")),
  ];
  const full = spinForPlayer(r, "alex", "scheduled-0", r.awards[0].id);
  assert.equal(full.awards[0].pendingChoice, undefined);
  assert.equal(full.awards[1].pendingChoice, true);
  assert.equal(inventoryCount("alex", full.round.awards), 6);
  r.awards.pop();
  const result = spinForPlayer(r, "alex", "scheduled-0", r.awards[0].id);
  assert.equal(inventoryCount("alex", result.round.awards), 6);
});
test("full inventory replacement and discard choices persist across recovery", () => {
  const r = round();
  r.game = "Battle Golf";
  r.awards = Array.from({ length: 6 }, () => power("mulligan"));
  const spin = spinForPlayer(r, "alex", "scheduled-0");
  const id = spin.awards[0].id;
  const recovered = loadStore({
    getItem: () =>
      JSON.stringify({ ...structuredClone(seed), rounds: [spin.round] }),
  });
  assert.equal(recovered.error, "");
  assert.equal(recovered.data.rounds[0].awards.at(-1)!.pendingChoice, true);
  const replaced = resolvePowerChoice(
    recovered.data.rounds[0],
    id,
    r.awards[0].id,
  );
  assert.equal(inventoryCount("alex", replaced.awards), 6);
  assert.equal(replaced.awards[0].discarded, true);
  assert.equal(replaced.awards.at(-1)!.revealed, true);
  const discarded = resolvePowerChoice(spin.round, id);
  assert.equal(inventoryCount("alex", discarded.awards), 6);
  assert.equal(discarded.awards.at(-1)!.discarded, true);
  assert.throws(() => resolvePowerChoice(replaced, id));
  assert.throws(() => resolvePowerChoice(spin.round, id, "someone-else"));
});
test("unused one-hole powers never expire and previous expired cards recover", () => {
  const r = round();
  r.game = "Battle Golf";
  const a = power("one-man-scramble");
  a.expired = true;
  r.awards = [a];
  r.hole = 10;
  const loaded = loadStore({
    getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
  });
  assert.equal(loaded.error, "");
  const recovered = loaded.data.rounds[0];
  assert.equal(recovered.awards[0].expired, false);
  assert.equal(usePowerUp(recovered, a.id).awards[0].used, true);
  const second = power("one-man-scramble");
  recovered.awards.push(second);
  assert.equal(inventoryGroups(recovered.awards)[0].length, 2);
  assert.equal(
    eligiblePowerUps("alex", recovered.awards).some(
      (p) => p.id === "one-man-scramble",
    ),
    true,
  );
});

test("Battle strokeplay awards the worst net score, including tied last but not all ties", () => {
  const r = round();
  r.game = "Battle Golf";
  r.format = "Strokeplay";
  r.players.forEach((p) => (p.ph = 0));
  r.settled = [0];
  [4, 5, 6].forEach((s, i) => (r.scores[r.players[i].id][0] = s));
  assert.equal(spinKeys(r, r.players[0]).includes("loss-0"), false);
  assert.equal(spinKeys(r, r.players[1]).includes("loss-0"), false);
  assert.equal(spinKeys(r, r.players[2]).includes("loss-0"), true);
  r.scores.sam[0] = 6;
  assert.equal(spinKeys(r, r.players[1]).includes("loss-0"), true);
  r.scores.alex[0] = 6;
  r.players.forEach((p) =>
    assert.equal(spinKeys(r, p).includes("loss-0"), false),
  );
});

test("bonus spins default on for existing rounds and can be disabled without changing loss spins", () => {
  const r = round();
  r.game = "Battle Golf";
  r.players.forEach((p) => (p.ph = 0));
  assert.deepEqual(spinKeys(r, r.players[0]), ["scheduled-0"]);
  r.bonusSpins = false;
  for (const h of [0, 6, 12]) {
    r.hole = h;
    r.players.forEach((p) => assert.deepEqual(spinKeys(r, p), []));
  }
  r.hole = 1;
  r.settled = [0];
  [4, 5, 6].forEach((s, i) => (r.scores[r.players[i].id][0] = s));
  assert.deepEqual(spinKeys(r, r.players[0]), []);
  assert.deepEqual(spinKeys(r, r.players[1]), []);
  assert.deepEqual(spinKeys(r, r.players[2]), ["loss-0"]);
  const loaded = loadStore({
    getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
  });
  assert.equal(loaded.error, "");
  assert.equal(loaded.data.rounds[0].bonusSpins, false);
  r.bonusSpins = true;
  assert.deepEqual(spinKeys(r, r.players[0]), ["scheduled-0"]);
  assert.equal(
    validateStore({
      ...structuredClone(seed),
      rounds: [{ ...r, bonusSpins: "off" }],
    }),
    false,
  );
});

test("Sixes shares six points across every ordering and tie pattern", () => {
  const r = round();
  r.game = "Sixes";
  r.format = "Strokeplay";
  r.players.forEach((p) => (p.ph = 0));
  for (const [scores, expected] of [
    [
      [3, 4, 5],
      [4, 2, 0],
    ],
    [
      [4, 3, 5],
      [2, 4, 0],
    ],
    [
      [5, 4, 3],
      [0, 2, 4],
    ],
    [
      [3, 3, 5],
      [3, 3, 0],
    ],
    [
      [3, 5, 5],
      [4, 1, 1],
    ],
    [
      [4, 4, 4],
      [2, 2, 2],
    ],
  ]) {
    scores.forEach((s, i) => (r.scores[r.players[i].id][0] = s));
    assert.deepEqual(
      r.players.map((p) => sixesPoints(r, p, 0)),
      expected,
    );
  }
  for (let a = 2; a < 7; a++)
    for (let b = 2; b < 7; b++)
      for (let c = 2; c < 7; c++) {
        [a, b, c].forEach((s, i) => (r.scores[r.players[i].id][0] = s));
        assert.equal(
          r.players.reduce((sum, p) => sum + (sixesPoints(r, p, 0) ?? 0), 0),
          6,
        );
      }
});
test("Sixes waits for complete scores, ranks net strokes and recalculates edited holes", () => {
  const r = round();
  r.game = "Sixes";
  r.format = "Strokeplay";
  r.players.forEach((p) => (p.ph = 0));
  r.scores.alex[0] = 4;
  r.scores.sam[0] = 5;
  assert.equal(sixesPoints(r, r.players[0], 0), null);
  assert.equal(totals(r)[0].value, 0);
  assert.equal(totals(r)[0].played, 0);
  r.scores.taylor[0] = 6;
  r.players[2].ph = 36;
  assert.deepEqual(
    r.players.map((p) => sixesPoints(r, p, 0)),
    [3, 0, 3],
  );
  r.scores.alex[0] = 3;
  assert.equal(totals(r)[0].id, "alex");
  assert.equal(totals(r)[0].value, 4);
  r.scores.taylor[0] = null;
  assert.equal(totals(r)[0].value, 0);
  r.scores.taylor[0] = "pickup";
  assert.equal(holeReady(r, 0), false);
});
test("Sixes totals award 108 points over 18 holes and survive refresh and completion", () => {
  const r = round();
  r.game = "Sixes";
  r.format = "Strokeplay";
  r.players.forEach((p) => {
    p.ph = 0;
    r.scores[p.id] = r.tee.holes.map((h) => h.par);
  });
  r.status = "complete";
  assert.deepEqual(
    totals(r).map((p) => p.value),
    [36, 36, 36],
  );
  assert.equal(
    totals(r).reduce((sum, p) => sum + p.value, 0),
    108,
  );
  const loaded = loadStore({
    getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
  });
  assert.equal(loaded.error, "");
  assert.equal(loaded.data.rounds[0].game, "Sixes");
  assert.deepEqual(
    totals(loaded.data.rounds[0]).map((p) => p.value),
    [36, 36, 36],
  );
  assert.equal(
    validateStore({
      ...structuredClone(seed),
      rounds: [{ ...r, players: r.players.slice(0, 2) }],
    }),
    false,
  );
});

test("new installations contain no player records and existing local profiles are preserved", () => {
  assert.deepEqual(productionSeed.players, []);
  assert.deepEqual(loadStore({ getItem: () => null }).data.players, []);
  const r = round();
  const local = { ...structuredClone(seed), rounds: [r] };
  const recovered = loadStore({ getItem: () => JSON.stringify(local) });
  assert.equal(recovered.error, "");
  assert.deepEqual(recovered.data.players, local.players);
  assert.deepEqual(recovered.data.rounds, [r]);
});

test("optional player photos are saved once and survive round snapshots and backup restore", () => {
  const photo = "data:image/jpeg;base64,/9j/";
  const r = round();
  r.players[0].avatarId = "photo-1";
  const store = {
    ...structuredClone(seed),
    players: seed.players.map((p, i) =>
      i === 0 ? { ...p, avatarId: "photo-1" } : p,
    ),
    photos: { "photo-1": photo },
    rounds: [r],
  };
  assert.equal(validateStore(store), true);
  assert.equal(JSON.stringify(store).split(photo).length - 1, 1);
  const loaded = loadStore({ getItem: () => JSON.stringify(store) });
  assert.equal(loaded.error, "");
  assert.deepEqual(loaded.data.photos, store.photos);
  assert.equal(loaded.data.rounds[0].players[0].avatarId, "photo-1");
  assert.equal(
    validateStore({
      ...store,
      photos: { "photo-1": "https://example.com/photo.jpg" },
    }),
    false,
  );
  assert.equal(
    validateStore({
      ...store,
      photos: { "photo-1": "data:image/svg+xml;base64,PHN2Zy8+" },
    }),
    false,
  );
  assert.equal(
    validateStore({
      ...store,
      photos: { "photo-1": "data:image/jpeg;base64," + "A".repeat(100001) },
    }),
    false,
  );
  assert.equal(
    validateStore({
      ...store,
      players: [{ ...store.players[0], avatarId: 123 }],
    }),
    false,
  );
});
test("team identity is explicit for combined, best-ball and scramble but absent in singles", () => {
  const r = round();
  assert.equal(playerTeam(r, r.players[0]), undefined);
  for (const mode of ["combined", "best-ball", "scramble"] as const) {
    r.teamMode = mode;
    assert.equal(playerTeam(r, r.players[0]), "A");
    assert.equal(playerTeam(r, r.players[1]), "B");
  }
  assert.equal(playerTeam(r, { ...r.players[0], id: "team-A" }), "A");
  assert.equal(playerTeam(r, { ...r.players[0], id: "team-B" }), "B");
});

test("photo cleanup preserves profile and round references and drops unused images", () => {
  const r = round();
  r.players[0].avatarId = "old";
  const data = {
    ...structuredClone(seed),
    players: seed.players.map((p, i) =>
      i === 0 ? { ...p, avatarId: "current" } : p,
    ),
    rounds: [r],
    photos: { old: "old", current: "current", unused: "unused" },
  };
  assert.deepEqual(compactPhotos(data).photos, {
    old: "old",
    current: "current",
  });
});

function teamBattleRound(
  mode: "combined" | "best-ball" | "scramble" = "combined",
): Round {
  const r = round();
  r.game = "Battle Golf";
  r.teamMode = mode;
  r.players.push({ id: "morgan", name: "Morgan", hi: 12, ph: 0 });
  r.players.forEach((p) => {
    p.ph = 0;
    p.tee = structuredClone(r.tee);
  });
  r.teams = { alex: "A", taylor: "A", sam: "B", morgan: "B" };
  if (mode === "scramble")
    r.players = ["A", "B"].map((t) => ({
      id: `team-${t}`,
      name: `Team ${t}`,
      hi: 0,
      ph: 0,
      tee: r.tee,
      teamPlayers: r.players.filter((p) => r.teams[p.id] === t),
      members: r.players.filter((p) => r.teams[p.id] === t).map((p) => p.name),
    }));
  r.scores = Object.fromEntries(
    r.players.map((p) => [p.id, Array(18).fill(null)]),
  );
  return r;
}
test("team Battle awards only one scheduled spin per team, even if another member tries", () => {
  let r = teamBattleRound();
  assert.deepEqual(
    battleSides(r).map((p) => p.id),
    ["team-A", "team-B"],
  );
  assert.equal(battleOwner(r, "alex"), "team-A");
  assert.equal(battleOwner(r, "taylor"), "team-A");
  const result = spinForPlayer(r, "alex", "scheduled-0");
  r = result.round;
  assert.equal(result.awards[0].player, "team-A");
  assert.deepEqual(
    spinKeys(
      r,
      r.players.find((p) => p.id === "taylor")!,
    ),
    [],
  );
  assert.throws(() => spinForPlayer(r, "taylor", "scheduled-0"));
  assert.deepEqual(spinKeys(r, battleSides(r)[1]), ["scheduled-0"]);
});
test("team loss spins compare combined or best-ball scores, never individual losers", () => {
  const r = teamBattleRound();
  r.bonusSpins = false;
  r.hole = 1;
  r.settled = [0];
  // A: 4 + 0 = 4; B: 3 + 3 = 6. Combined loses A; best-ball loses B.
  r.scores.alex[0] = 2;
  r.scores.taylor[0] = 6;
  r.scores.sam[0] = 3;
  r.scores.morgan[0] = 3;
  assert.deepEqual(
    battleSides(r).map((p) => spinKeys(r, p)),
    [["loss-0"], []],
  );
  r.teamMode = "best-ball";
  assert.deepEqual(
    battleSides(r).map((p) => spinKeys(r, p)),
    [[], ["loss-0"]],
  );
  r.scores.sam[0] = 2;
  assert.deepEqual(
    battleSides(r).map((p) => spinKeys(r, p)),
    [[], []],
  );
  r.teamMode = "combined";
  r.format = "Strokeplay";
  r.scores.sam[0] = 4;
  r.scores.morgan[0] = 5;
  assert.deepEqual(
    battleSides(r).map((p) => spinKeys(r, p)),
    [[], ["loss-0"]],
  );
});
test("scramble Battle spins belong to the team and effects can be used by either member", () => {
  let r = teamBattleRound("scramble");
  r.bonusSpins = false;
  r.hole = 1;
  r.settled = [0];
  r.scores["team-A"][0] = 3;
  r.scores["team-B"][0] = 5;
  assert.deepEqual(
    battleSides(r).map((p) => spinKeys(r, p)),
    [[], ["loss-0"]],
  );
  r.awards = [power("mulligan", "team-A")];
  assert.throws(() => usePowerUp(r, r.awards[0].id));
  r = usePowerUp(r, r.awards[0].id, undefined, { actor: "taylor" });
  assert.equal(r.awards[0].usedBy, "taylor");
  assert.equal(r.awards[0].used, true);
});
test("team defence, theft and chosen prizes all use shared ownership", () => {
  let r = teamBattleRound();
  r.awards = [
    power("reverse-mulligan", "team-A"),
    power("no-thanks", "team-B"),
    power("ill-take-that", "team-A"),
    power("mulligan", "team-B"),
    power("you-decide", "team-A"),
  ];
  assert.deepEqual(
    powerTargets(r, r.awards[0], "alex").map((p) => p.id),
    ["sam", "morgan"],
  );
  assert.throws(() =>
    usePowerUp(r, r.awards[0].id, "sam", { actor: "morgan" }),
  );
  r = usePowerUp(r, r.awards[0].id, "morgan", {
    actor: "taylor",
    blockAward: r.awards[1].id,
  });
  assert.equal(r.awards[0].blockedBy, r.awards[1].id);
  assert.equal(r.awards[1].usedBy, "morgan");
  r = usePowerUp(r, r.awards[2].id, "sam", {
    actor: "alex",
    selectedAward: r.awards[3].id,
  });
  assert.equal(r.awards[3].player, "team-A");
  assert.equal(r.awards[3].earnedBy, "team-B");
  r = usePowerUp(r, r.awards[4].id, undefined, {
    actor: "taylor",
    selectedPrize: "bigger-holes",
  });
  assert.equal(r.awards.at(-1)!.player, "team-A");
  assert.equal(
    eligiblePowerUps("team-A", r.awards).some((p) => p.id === "bigger-holes"),
    false,
  );
  assert.equal(
    eligiblePowerUps("team-B", r.awards).some((p) => p.id === "bigger-holes"),
    true,
  );
  const restored = loadStore({
    getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
  });
  assert.equal(restored.error, "");
  assert.equal(restored.data.rounds[0].awards[0].usedBy, "taylor");
});
test("team Pick 2 and the six-slot bag are shared", () => {
  const r = teamBattleRound();
  r.awards = [
    power("pick-2", "team-A"),
    ...Array.from({ length: 5 }, () => power("mulligan", "team-A")),
  ];
  const result = spinForPlayer(r, "taylor", "scheduled-0", r.awards[0].id);
  assert.equal(result.awards.length, 2);
  assert.equal(result.awards[0].player, "team-A");
  assert.equal(result.awards[1].pendingChoice, true);
  assert.equal(inventoryCount("team-A", result.round.awards), 6);
});

test("team Battle backups validate two complete teams and retain scramble effect users", () => {
  const r = teamBattleRound("scramble");
  r.awards = [
    power("reverse-mulligan", "team-A"),
    power("no-thanks", "team-B"),
  ];
  const next = usePowerUp(r, r.awards[0].id, "morgan", {
    actor: "taylor",
    blockAward: r.awards[1].id,
  });
  assert.equal(next.awards[0].usedBy, "taylor");
  assert.equal(next.awards[1].usedBy, "morgan");
  const store = { ...structuredClone(seed), rounds: [next] };
  assert.equal(validateStore(store), true);
  assert.equal(
    loadStore({ getItem: () => JSON.stringify(store) }).data.rounds[0].awards[0]
      .usedBy,
    "taylor",
  );
  assert.equal(
    validateStore({ ...store, rounds: [{ ...next, format: "Matchplay" }] }),
    false,
  );
  const invalid = teamBattleRound();
  invalid.teams.sam = "A";
  assert.equal(validateStore({ ...store, rounds: [invalid] }), false);
});

test("shared course JSON validates full tee data and rejects duplicates or incomplete holes", () => {
  assert.deepEqual(productionSeed.courses, courseCatalogue);
  const unknown = structuredClone(courseCatalogue[0]);
  unknown.id = "unrated-test";
  unknown.tees.forEach((t) => {
    t.rating = null;
    t.slope = null;
    t.verified = false;
  });
  assert.equal(readCourseCatalogue([unknown])[0].tees[0].rating, null);
  assert.throws(
    () => readCourseCatalogue([courseCatalogue[0], courseCatalogue[0]]),
    /Duplicate/,
  );
  const short = structuredClone(unknown);
  short.tees[0].holes.pop();
  assert.throws(() => readCourseCatalogue([short]), /Invalid/);
  const duplicate = structuredClone(unknown);
  duplicate.tees.push(structuredClone(duplicate.tees[0]));
  assert.throws(() => readCourseCatalogue([duplicate]), /Invalid/);
  const badSI = structuredClone(unknown);
  badSI.tees[0].holes[1].si = badSI.tees[0].holes[0].si;
  assert.throws(() => readCourseCatalogue([badSI]), /Invalid/);
});
test("new shared course IDs appear without overwriting local course edits or round snapshots", () => {
  const local = structuredClone(courseCatalogue[0]);
  local.name = "Locally edited";
  local.tees[0].holes[0].yards = 333;
  const extra = {
    ...structuredClone(courseCatalogue[0]),
    id: "new-course",
    name: "Shared test course",
  };
  const merged = mergeCourseCatalogue([local], [courseCatalogue[0], extra]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].name, "Locally edited");
  assert.equal(merged[0].tees[0].holes[0].yards, 333);
  assert.equal(
    mergeCourseCatalogue(merged, [courseCatalogue[0], extra]).length,
    2,
  );
  const r = round(),
    privateCourse = { ...local, id: "private-course" };
  const data = {
    ...structuredClone(seed),
    courses: [privateCourse],
    rounds: [r],
  };
  const loaded = loadStore({ getItem: () => JSON.stringify(data) });
  assert.equal(loaded.error, "");
  assert.deepEqual(
    loaded.data.courses.map((c) => c.id),
    ["private-course", ...courseCatalogue.map((c) => c.id)],
  );
  assert.deepEqual(loaded.data.rounds[0].tee, r.tee);
});

test("approved Ashbury ratings update existing local tees once and preserve round snapshots", () => {
  const expected: Record<string, Record<string, [number, number]>> = {
    pines: { white: [71.1, 128], yellow: [69.7, 125], red: [71.3, 126] },
    oakwood: { white: [66.8, 117], yellow: [65.8, 115] },
    willows: { "white/red": [72, 125] },
  };
  const old = structuredClone(seed);
  old.appliedUpdates = ["hennerton-tee-ratings-2026-11-27"];
  for (const [name, tees] of Object.entries(expected)) {
    const c = old.courses.find(
      (c) => c.id === `gb-eng-ashbury-golf-club-ashbury-${name}-18`,
    )!;
    for (const t of c.tees) {
      assert.deepEqual([t.rating, t.slope], tees[t.id]);
      assert.equal(t.verified, true);
      t.rating = 60;
      t.slope = 100;
      t.verified = false;
    }
  }
  const course = old.courses.find((c) => c.id.endsWith("pines-18"))!;
  course.name = "My Pines name";
  course.tees[0].holes[0].yards = 432;
  const r = round();
  r.course = course.name;
  r.tee = structuredClone(course.tees[0]);
  old.rounds = [r];
  const originalRound = JSON.stringify(r);
  const result = loadStore({ getItem: () => JSON.stringify(old) });
  assert.equal(result.error, "");
  for (const [name, tees] of Object.entries(expected)) {
    const c = result.data.courses.find(
      (c) => c.id === `gb-eng-ashbury-golf-club-ashbury-${name}-18`,
    )!;
    for (const t of c.tees) {
      assert.deepEqual([t.rating, t.slope], tees[t.id]);
      assert.equal(t.verified, true);
      assert.ok(Number.isFinite(handicapForTee(15, t, "Stableford", 95).ph));
    }
  }
  const updated = result.data.courses.find((c) => c.id === course.id)!;
  assert.equal(updated.name, "My Pines name");
  assert.equal(updated.tees[0].holes[0].yards, 432);
  assert.equal(JSON.stringify(result.data.rounds[0]), originalRound);
  updated.tees[0].rating = 69;
  assert.equal(
    applyCourseUpdates(result.data).courses.find((c) => c.id === course.id)!
      .tees[0].rating,
    69,
  );
  assert.equal(validateStore(result.data), true);
});

test("Return to sender is Rare, reaction-only, and reflects targeted powers once", () => {
  const prize = prizes.find((p) => p.id === "return-to-sender")!;
  assert.equal(prize.tier, "Rare");
  assert.equal(prize.duration, "One use");
  for (const id of [
    "reverse-mulligan",
    "pick-me",
    "swapsies",
    "im-the-caddy",
  ]) {
    const r = round();
    r.game = "Battle Golf";
    r.awards = [power(id), power("return-to-sender", "sam")];
    const next = usePowerUp(r, r.awards[0].id, "sam", {
      reflectAward: r.awards[1].id,
      club: "Putter",
    });
    const attack = next.awards[0];
    assert.equal(attack.player, "alex");
    assert.equal(attack.reflectedBy, r.awards[1].id);
    assert.equal(attack.usedBy, "sam");
    assert.equal(attack.targetPlayer, "alex");
    assert.equal(attack.used, true);
    assert.equal(next.awards[1].used, true);
    assert.equal(inventoryCount("sam", next.awards), 0);
    if (id === "im-the-caddy") assert.equal(attack.selectedClub, "Putter");
    const restored = loadStore({
      getItem: () =>
        JSON.stringify({ ...structuredClone(seed), rounds: [next] }),
    });
    assert.equal(restored.error, "");
    restored.data.rounds[0].awards.forEach(({ draw: _draw, ...saved }, i) => {
      const { draw: _originalDraw, ...expected } = next.awards[i];
      assert.deepEqual(saved, expected);
    });
    assert.throws(() =>
      usePowerUp(next, attack.id, "sam", { reflectAward: r.awards[1].id }),
    );
  }
  const r = round();
  r.awards = [power("return-to-sender")];
  assert.throws(() => usePowerUp(r, r.awards[0].id), /option is offered/);
});

test("reflected theft takes from the attacker and respects round-long ownership", () => {
  let r = round();
  r.awards = [
    power("ill-take-that"),
    power("return-to-sender", "sam"),
    power("mulligan"),
    power("tee-up"),
  ];
  const [attack, reflection, stolen] = r.awards;
  assert.throws(
    () =>
      usePowerUp(r, attack.id, "sam", {
        reflectAward: reflection.id,
        selectedAward: reflection.id,
      }),
    /available/,
  );
  r = usePowerUp(r, attack.id, "sam", {
    reflectAward: reflection.id,
    selectedAward: stolen.id,
  });
  assert.equal(r.awards[2].player, "sam");
  assert.equal(r.awards[2].transferredFrom, "alex");
  assert.equal(r.awards[0].player, "alex");
  assert.equal(r.awards[0].used, true);
  const empty = round();
  empty.awards = [power("ill-take-that"), power("return-to-sender", "sam")];
  const cancelled = usePowerUp(empty, empty.awards[0].id, "sam", {
    reflectAward: empty.awards[1].id,
  });
  assert.ok(cancelled.awards.every((a) => a.used));
  assert.equal(cancelled.awards[0].reflectedBy, empty.awards[1].id);
  const duplicate = round();
  duplicate.awards = [
    power("ill-take-that"),
    power("return-to-sender", "sam"),
    power("tee-up"),
    power("tee-up", "sam"),
  ];
  const blocked = usePowerUp(duplicate, duplicate.awards[0].id, "sam", {
    reflectAward: duplicate.awards[1].id,
  });
  assert.equal(blocked.awards[2].player, "alex");
  assert.equal(blocked.awards[3].player, "sam");
});

test("reflection rejects invalid reactions, combined defences and non-targeted powers", () => {
  const r = round();
  r.awards = [
    power("reverse-mulligan"),
    power("return-to-sender", "sam"),
    power("no-thanks", "sam"),
  ];
  const [attack, reaction, block] = r.awards;
  for (const invalid of [
    { ...reaction, used: true },
    { ...reaction, revealed: false },
    { ...reaction, player: "taylor" },
    { ...reaction, pendingChoice: true },
    { ...reaction, discarded: true },
    block,
  ]) {
    const bad = { ...r, awards: [attack, invalid] };
    assert.throws(
      () => usePowerUp(bad, attack.id, "sam", { reflectAward: invalid.id }),
      /reflection/,
    );
  }
  assert.throws(
    () =>
      usePowerUp(r, attack.id, "sam", {
        reflectAward: reaction.id,
        blockAward: block.id,
      }),
    /reflection/,
  );
  r.awards[0] = power("mulligan");
  assert.throws(
    () => usePowerUp(r, r.awards[0].id, "sam", { reflectAward: reaction.id }),
    /reflection/,
  );
});

test("team Return to sender protects either teammate and sends effects to the actual attacker", () => {
  for (const mode of ["combined", "scramble"] as const) {
    let r = teamBattleRound(mode);
    r.awards = [
      power("im-the-caddy", "team-A"),
      power("return-to-sender", "team-B"),
      power("no-thanks", "team-A"),
    ];
    const [attack, reflection] = r.awards;
    r = usePowerUp(r, attack.id, "morgan", {
      actor: "taylor",
      reflectAward: reflection.id,
      club: "Driver",
    });
    assert.equal(r.awards[0].player, "team-A");
    assert.equal(r.awards[0].usedBy, "morgan");
    assert.equal(r.awards[0].targetPlayer, "taylor");
    assert.equal(r.awards[0].selectedClub, "Driver");
    assert.equal(r.awards[1].usedBy, "morgan");
    assert.equal(r.awards[2].used, false);
    assert.equal(
      validateStore({ ...structuredClone(seed), rounds: [r] }),
      true,
    );
  }
});

test("Battle activity hides spin prizes until revealed and never duplicates after refresh or score edits", () => {
  const r = round();
  r.game = "Battle Golf";
  let logged = recordBattleActivity(undefined, r, "2026-11-27T10:00:00Z");
  assert.equal(logged.activity!.length, 1);
  const spin = spinForPlayer(logged, "alex", "scheduled-0");
  logged = recordBattleActivity(logged, spin.round, "2026-11-27T10:01:00Z");
  const hidden = logged.activity!.at(-1)!;
  assert.equal(hidden.kind, "spin");
  assert.equal(hidden.powerUp, undefined);
  assert.doesNotMatch(
    hidden.description,
    new RegExp(prizeForAward(spin.awards[0]).name),
  );
  logged = recordBattleActivity(
    logged,
    { ...logged, awards: logged.awards.map((a) => ({ ...a, revealed: true })) },
    "2026-11-27T10:02:00Z",
  );
  assert.equal(
    logged.activity!.at(-1)!.powerUp!.name,
    prizeForAward(spin.awards[0]).name,
  );
  const count = logged.activity!.length;
  logged = recordBattleActivity(logged, {
    ...logged,
    scores: { ...logged.scores, alex: [4, ...logged.scores.alex.slice(1)] },
  });
  assert.equal(logged.activity!.length, count);
  const restored = loadStore({
    getItem: () =>
      JSON.stringify({ ...structuredClone(seed), rounds: [logged] }),
  });
  assert.equal(restored.error, "");
  assert.deepEqual(restored.data.rounds[0].activity, logged.activity);
  assert.deepEqual(
    recordBattleActivity(restored.data.rounds[0], restored.data.rounds[0])
      .activity,
    logged.activity,
  );
});

test("Battle activity names actual attackers and defenders for blocks, reflections and team theft", () => {
  for (const defence of ["no-thanks", "return-to-sender"]) {
    let r = teamBattleRound();
    r.activity = [];
    r.awards = [power("im-the-caddy", "team-A"), power(defence, "team-B")];
    const next = usePowerUp(r, r.awards[0].id, "morgan", {
      actor: "taylor",
      club: "Putter",
      ...(defence === "no-thanks"
        ? { blockAward: r.awards[1].id }
        : { reflectAward: r.awards[1].id }),
    });
    r = recordBattleActivity(r, next);
    assert.equal(r.activity!.length, 1);
    assert.match(r.activity![0].description, /Morgan \(Team B\)/);
    assert.match(r.activity![0].description, /Taylor \(Team A\)/);
    assert.equal(
      r.activity![0].kind,
      defence === "no-thanks" ? "block" : "reflect",
    );
    if (defence === "return-to-sender")
      assert.match(r.activity![0].detail!, /Putter/);
  }
  let r = teamBattleRound();
  r.activity = [];
  r.awards = [
    power("ill-take-that", "team-A"),
    power("return-to-sender", "team-B"),
    power("mulligan", "team-A"),
  ];
  const next = usePowerUp(r, r.awards[0].id, "morgan", {
    actor: "alex",
    reflectAward: r.awards[1].id,
    selectedAward: r.awards[2].id,
  });
  r = recordBattleActivity(r, next);
  assert.deepEqual(
    r.activity!.map((e) => e.kind),
    ["reflect", "steal"],
  );
  assert.match(
    r.activity![1].description,
    /Morgan \(Team B\) stole Mulligan from Team A/,
  );
});

test("Battle activity records Pick 2, chosen powers and six-slot bag decisions", () => {
  let r = round();
  r.game = "Battle Golf";
  r.activity = [];
  r.awards = [power("pick-2")];
  const spin = spinForPlayer(r, "alex", "scheduled-0", r.awards[0].id);
  const next = recordBattleActivity(r, spin.round);
  assert.deepEqual(
    next.activity!.map((e) => e.kind),
    ["use", "spin", "spin"],
  );
  assert.match(next.activity!.at(-1)!.detail!, /Pick 2/);
  r.awards = [power("you-decide")];
  const chosen = recordBattleActivity(
    r,
    usePowerUp(r, r.awards[0].id, undefined, { selectedPrize: "mulligan" }),
  );
  assert.match(chosen.activity!.at(-1)!.description, /Alex chose Mulligan/);
  r.awards = Array.from({ length: 6 }, (_, i) =>
    power("mulligan", "alex", `slot-${i}`),
  );
  const pending = power("reverse-mulligan");
  pending.pendingChoice = true;
  pending.revealed = false;
  r.awards.push(pending);
  const replaced = recordBattleActivity(
    r,
    resolvePowerChoice(r, pending.id, r.awards[0].id),
  );
  assert.match(replaced.activity!.at(-1)!.detail!, /Replaced Mulligan/);
  assert.equal(
    replaced.activity!.filter((e) =>
      e.description.includes("discarded Mulligan"),
    ).length,
    0,
  );
  const discarded = recordBattleActivity(r, resolvePowerChoice(r, pending.id));
  assert.match(
    discarded.activity!.at(-1)!.description,
    /Alex discarded Reverse Mulligan/,
  );
});

test("Battle activity records loss-spin reasons at hole lock and keeps past entries immutable", () => {
  let r = round();
  r.game = "Battle Golf";
  r.activity = [];
  r.players.forEach((p) => {
    p.ph = 0;
  });
  r.scores.alex[0] = 4;
  r.scores.sam[0] = 5;
  r.scores.taylor[0] = 5;
  let next = recordBattleActivity(r, { ...r, hole: 1, settled: [0] });
  assert.equal(next.activity![0].hole, 0);
  assert.match(next.activity![0].detail!, /Sam and Taylor earned loss spins/);
  const entry = structuredClone(next.activity![0]);
  next.players[1].name = "Renamed later";
  next = recordBattleActivity(next, { ...next, hole: 0 });
  assert.deepEqual(next.activity![0], entry);
  r.scores.sam[0] = 4;
  r.scores.taylor[0] = 4;
  const tied = recordBattleActivity(r, { ...r, hole: 1, settled: [0] });
  assert.equal(tied.activity![0].detail, "No loss spins awarded.");
});

test("legacy rounds begin logging without inventing earlier actions; activity validates and survives backups", () => {
  const r = round();
  r.game = "Battle Golf";
  r.hole = 3;
  r.awards = [power("mulligan")];
  const next = recordBattleActivity(r, usePowerUp(r, r.awards[0].id));
  assert.deepEqual(
    next.activity!.map((e) => e.kind),
    ["round", "use"],
  );
  assert.match(next.activity![0].detail!, /Earlier actions/);
  assert.equal(next.activity![1].hole, 3);
  const data = { ...structuredClone(seed), rounds: [next] };
  assert.equal(validateStore(data), true);
  const backup = JSON.parse(JSON.stringify(data));
  assert.deepEqual(
    loadStore({ getItem: () => JSON.stringify(backup) }).data.rounds[0]
      .activity,
    next.activity,
  );
  for (const invalid of [
    { hole: 18 },
    { at: "invalid" },
    { kind: "unknown" },
    { description: "" },
  ]) {
    const bad = structuredClone(data);
    Object.assign(bad.rounds[0].activity![0], invalid);
    assert.equal(validateStore(bad), false);
  }
  const classic = round();
  assert.equal(recordBattleActivity(undefined, classic).activity, undefined);
});

test("That’s Good consumes one copy, frees a slot and stays used after refresh in individual and team bags", () => {
  for (const mode of ["individual", "combined", "scramble"] as const) {
    let r = mode === "individual" ? round() : teamBattleRound(mode);
    r.game = "Battle Golf";
    r.activity = [];
    const owner = mode === "individual" ? "alex" : "team-A";
    const actor = mode === "individual" ? "alex" : "taylor";
    r.awards = [
      power("thats-good", owner, "copy-1"),
      power("thats-good", owner, "copy-2"),
    ];
    // Reproduce a card saved by the previous release, including its old demo copy.
    r.awards[0].powerUp!.rule =
      "On the green, record two putts. Timing needs agreement; demo only.";
    const loaded = loadStore({
      getItem: () => JSON.stringify({ ...structuredClone(seed), rounds: [r] }),
    });
    assert.equal(loaded.error, "");
    r = loaded.data.rounds[0];
    assert.doesNotMatch(r.awards[0].powerUp!.rule, /demo|agreement/);
    const scores = structuredClone(r.scores);
    const first = r.awards[0].id;
    const used = recordBattleActivity(
      r,
      usePowerUp(r, first, undefined, { actor }),
    );
    assert.equal(inventoryCount(owner, used.awards), 1);
    assert.equal(used.awards[0].used, true);
    assert.equal(used.awards[0].usedBy, actor);
    assert.equal(used.awards[1].used, false);
    assert.deepEqual(used.scores, scores);
    assert.equal(used.activity!.at(-1)!.kind, "use");
    assert.match(used.activity!.at(-1)!.description, /used That’s Good/);
    const recovered = loadStore({
      getItem: () =>
        JSON.stringify({ ...structuredClone(seed), rounds: [used] }),
    });
    assert.equal(recovered.error, "");
    assert.equal(recovered.data.rounds[0].awards[0].used, true);
    assert.throws(
      () => usePowerUp(recovered.data.rounds[0], first, undefined, { actor }),
      /cannot/,
    );
    const second = usePowerUp(
      recovered.data.rounds[0],
      r.awards[1].id,
      undefined,
      { actor },
    );
    assert.equal(inventoryCount(owner, second.awards), 0);
  }
});
