import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  courseHandicap,
  playingHandicap,
  scrambleHandicap,
  shots,
  points,
  received,
  holeValue,
  totals,
  teamTotals,
  waynePoints,
  wayneRemaining,
  spinKeys,
  newAward,
  loadStore,
  validateStore,
  holeReady,
  STORAGE_KEY,
  type Round,
  playerTee,
  handicapForTee,
  applyCourseUpdates,
} from "./model";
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
    teams: { anthony: "A", nick: "B", rich: "A" },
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
  r.scores.anthony[0] = "pickup";
  assert.equal(totals(r).find((p) => p.id === "anthony")!.gross, 0);
});
test("strokeplay net totals use only entered scores", () => {
  const r = round();
  r.format = "Strokeplay";
  r.scores.anthony[0] = 5;
  assert.equal(holeValue(r, r.players[0], 0), 4);
  assert.equal(totals(r).find((p) => p.id === "anthony")!.value, 0);
  assert.equal(totals(r).find((p) => p.id === "anthony")!.played, 1);
});
test("singles matchplay uses handicap difference and supports concessions", () => {
  const r = round();
  r.format = "Matchplay";
  r.players = r.players.slice(0, 2);
  assert.equal(received(r, r.players[0], 2), 1);
  assert.equal(received(r, r.players[1], 2), 0);
  r.scores.anthony[2] = 4;
  r.scores.nick[2] = 4;
  assert.equal(totals(r)[0].id, "anthony");
  assert.equal(totals(r)[0].value, 1);
  r.scores.nick[0] = "conceded";
  r.scores.anthony[0] = 5;
  assert.equal(totals(r)[0].value, 2);
});
test("combined adds both scores; best ball takes best net result", () => {
  const r = round();
  r.scores.anthony[0] = 5;
  r.scores.rich[0] = 6;
  r.scores.nick[0] = 4;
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
  r.wayne[0] = "nick";
  assert.equal(waynePoints(r, r.players[0], 0), 5);
  assert.equal(waynePoints(r, r.players[1], 0), 5);
  assert.equal(waynePoints(r, r.players[2], 0), 6);
  r.wayne[0] = "solo";
  assert.equal(waynePoints(r, r.players[0], 0), 6);
  assert.equal(waynePoints(r, r.players[1], 0), 5);
  assert.equal(waynePoints(r, r.players[2], 0), 5);
  assert.equal(wayneRemaining(r, "anthony", "solo"), 2);
});
test("One Club cannot complete hole without all saved draws", () => {
  const r = round();
  r.game = "One Club";
  r.players.forEach((p) => (r.scores[p.id][0] = 4));
  assert.equal(holeReady(r, 0), false);
  r.players.forEach((p) => (r.clubs[`${p.id}-0`] = "7 iron"));
  assert.equal(holeReady(r, 0), true);
});
test("Battle spins include every beaten player, exclude joint winners and all ties", () => {
  const r = round();
  r.game = "Battle Golf";
  r.players.forEach((p) => (p.ph = 0));
  r.scores.anthony[0] = 4;
  r.scores.nick[0] = 5;
  r.scores.rich[0] = 6;
  r.settled = [0];
  assert.deepEqual(spinKeys(r, r.players[0]), ["scheduled-0"]);
  assert.deepEqual(spinKeys(r, r.players[1]), ["scheduled-0", "loss-0"]);
  assert.deepEqual(spinKeys(r, r.players[2]), ["scheduled-0", "loss-0"]);
  r.scores.nick[0] = 4;
  assert.deepEqual(spinKeys(r, r.players[1]), ["scheduled-0"]);
  r.scores.rich[0] = 4;
  assert.deepEqual(spinKeys(r, r.players[2]), ["scheduled-0"]);
});
test("awards, inventory, draws, choices, paused status and snapshots survive storage recovery", () => {
  const r = round();
  r.status = "paused";
  r.awards = [newAward("anthony", "scheduled-0", 0)];
  r.clubs["anthony-0"] = "Driver";
  r.wayne[0] = "solo";
  r.scores.anthony[0] = 5;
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
  assert.equal(result.data.rounds[0].players[0].hi, 14.9);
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
  r.scores.anthony[0] = 5;
  r.scores.nick[0] = 5;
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
