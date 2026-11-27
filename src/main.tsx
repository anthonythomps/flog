import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Flag,
  House,
  History,
  Settings,
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  Check,
  ArrowUpRight,
  Users,
  ChartNoAxesColumnIncreasing,
  Table2,
  LogOut,
  Download,
  Upload,
  ShieldCheck,
  Sparkles,
  X,
  RotateCcw,
} from "lucide-react";
import { preparePhoto } from "./photos";
import { CourseArt, TrophyArt } from "./Art";
import { PrizeWheel, PowerUpImage } from "./PrizeWheel";
import { WHEEL_SPIN_MS } from "./wheel";
import { prizeChances, percent, oddsLabel } from "./battleOdds";
import {
  type Store,
  type Round,
  type Game,
  type Format,
  type TeamMode,
  type Player,
  type Course,
  type Tee,
  type Score,
  type Award,
  loadStore,
  STORAGE_KEY,
  uid,
  courseHandicap,
  scrambleHandicap,
  type Entrant,
  playerTee,
  playerTeam,
  compactPhotos,
  teePar,
  teeSummary,
  applyCourseUpdates,
  migrateBattleTiers,
  defaultTee,
  usePowerUp,
  spinForPlayer,
  inventoryCount,
  inventoryGroups,
  POWER_UP_LIMIT,
  pendingBattleSpins,
  beginBattleHole,
  resolvePowerChoice,
  usableAward,
  stealableAwards,
  type PowerUseOptions,
  prizeForAward,
  handicapForTee,
  received,
  points,
  totals,
  teamTotals,
  holeReady,
  prizes,
  newAward,
  eligiblePowerUps,
  demoHistory,
  clubs,
  wayneRemaining,
  waynePoints,
  sixesPoints,
  wayneSolo,
  validateStore,
  validTee,
} from "./model";
import "@fontsource-variable/nunito";
import "@fontsource-variable/dm-sans";
import "./style.css";
const loaded = loadStore(localStorage);
const teeSource = (t: Tee) => t.source.replace(/, (Men|Women) category,/g, ",");

const scoringLabel = (r: Round) => (r.game === "Sixes" ? "Sixes" : r.format);
const signed = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : `${n}`);
function download(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const AvatarContext = React.createContext<{
  photos: Record<string, string>;
  players: Player[];
}>({ photos: {}, players: [] });
function App() {
  const [data, setData] = useState<Store>(loaded.data),
    [error, setError] = useState(loaded.error),
    [page, setPage] = useState("home"),
    [roundId, setRoundId] = useState<string | null>(null),
    [tab, setTab] = useState("play"),
    [notice, setNotice] = useState(""),
    [showExit, setShowExit] = useState(false),
    [reveal, setReveal] = useState<{ award: Award; demo: boolean } | null>(
      null,
    );
  const active = data.rounds.find(
    (r) => r.status === "active" || r.status === "paused",
  );
  const round = data.rounds.find((r) => r.id === roundId);
  const demoPool = eligiblePowerUps("demo", demoHistory(data));
  const demoChances = prizeChances(demoPool);
  function save(next: Store) {
    try {
      if (loaded.error && error) throw Error("recovery");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setData(next);
      setError("");
      return true;
    } catch {
      setData(next);
      setError(
        loaded.error ||
          "Storage is full or unavailable. Your changes are in memory only. Export a backup now.",
      );
      return false;
    }
  }
  function updateRound(next: Round) {
    save({
      ...data,
      rounds: data.rounds.map((r) => (r.id === next.id ? next : r)),
    });
  }
  function openRound(r: Round) {
    if (r.status === "paused") updateRound({ ...r, status: "active" });
    setRoundId(r.id);
    setTab(r.status === "complete" ? "scores" : "play");
    setPage("round");
    window.scrollTo(0, 0);
  }
  function award(a: Award, demo: boolean) {
    if (demo)
      save({ ...data, demoAward: a, demoAwards: [...demoHistory(data), a] });
    else if (round) updateRound({ ...round, awards: [...round.awards, a] });
    setReveal({ award: a, demo });
  }
  function closeReveal(replaceId?: string) {
    if (!reveal) return;
    const resolved =
      !reveal.demo && round && reveal.award.pendingChoice
        ? resolvePowerChoice(round, reveal.award.id, replaceId)
        : round;
    const a = resolved?.awards.find((x) => x.id === reveal.award.id) ?? {
      ...reveal.award,
      revealed: true,
    };
    if (reveal.demo)
      save({
        ...data,
        demoAward: a,
        demoAwards: demoHistory(data).map((x) => (x.id === a.id ? a : x)),
      });
    else if (round)
      updateRound({
        ...resolved!,
        awards: resolved!.awards.map((x) =>
          x.id === a.id ? { ...a, revealed: true } : x,
        ),
      });
    const next =
      !reveal.demo && round
        ? round.awards.find((x) => x.id !== a.id && !x.revealed)
        : null;
    setReveal(next ? { award: next, demo: false } : null);
  }
  const navigate = (p: string) => {
    setPage(p);
    setNotice("");
    window.scrollTo(0, 0);
  };
  return (
    <AvatarContext.Provider
      value={{ photos: data.photos ?? {}, players: data.players }}
    >
      <header className="topbar">
        <button
          className="wordmark"
          aria-label="FLOG home"
          onClick={() => navigate("home")}
        >
          flog<span>⚑</span>
        </button>
        <span className="tagline">A good round together.</span>
      </header>
      <main key={page} className={page === "round" ? "in-round" : ""}>
        {error && (
          <div className="alert">
            {error}
            <button
              onClick={() =>
                download(
                  localStorage.getItem(STORAGE_KEY) || data,
                  "flog-recovery.json",
                )
              }
            >
              Download recovery
            </button>
            {loaded.error && (
              <button
                onClick={() => {
                  loaded.error = "";
                  setError("");
                  save(data);
                }}
              >
                Reset to fresh data
              </button>
            )}
          </div>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button aria-label="Dismiss" onClick={() => setNotice("")}>
              <X size={18} />
            </button>
          </div>
        )}
        {page === "home" && (
          <>
            <div className="home-hero">
              <div className="hero-copy">
                <span className="eyebrow">
                  <span className="status-dot" /> LESS ADMIN. MORE GOLF.
                </span>
                <h1>
                  Good company.
                  <br />
                  Great <em>rounds.</em>
                </h1>
                <p>
                  A little competition. A lot of good company.
                  <br className="desktop" /> Keep the score. Enjoy the game.
                </p>
                <button className="primary" onClick={() => navigate("setup")}>
                  Start a round <ArrowUpRight size={20} />
                </button>
                <span className="hero-foot">
                  Made for your favourite golf crew.
                </span>
              </div>
              <CourseArt />
            </div>
            {active && (
              <button className="resume-card" onClick={() => openRound(active)}>
                <span className="round-icon">
                  <Flag />
                </span>
                <span>
                  <strong>Your round is right here</strong>
                  <small>
                    {active.course.replace(" Golf Club", "")} · {active.format}{" "}
                    · Hole {active.hole + 1}
                  </small>
                </span>
                <ChevronRight />
              </button>
            )}
            <section className="section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">YOUR NEXT TEE TIME</span>
                  <h2>Pick your kind of fun</h2>
                </div>
                <span className="little-note">
                  Same friends. New rivalries.
                </span>
              </div>
              <div className="game-grid">
                <button
                  className="game-card classic"
                  onClick={() => navigate("setup")}
                >
                  <span className="game-illustration flag-illustration">
                    ⚑<i />
                  </span>
                  <span className="pill">THE CLASSICS</span>
                  <h3>Just good golf.</h3>
                  <p>
                    Stableford, strokeplay or matchplay. <br />
                    Your usual game, beautifully simple.
                  </p>
                  <span className="text-link">
                    Let’s play <ChevronRight size={17} />
                  </span>
                </button>
                <button
                  className="game-card battle"
                  onClick={() => {
                    setPage("battle-demo");
                  }}
                >
                  <span className="game-illustration battle-illustration">
                    ϟ<span>✦</span>
                  </span>
                  <span className="pill">A LITTLE HELP. A LITTLE HAVOC.</span>
                  <h3>Battle Golf</h3>
                  <p>
                    A lucky spin can change everything. <br />
                    Meet your next unfair advantage.
                  </p>
                  <span className="text-link">
                    Try the prize reveal <ChevronRight size={17} />
                  </span>
                  <span className="demo-tag">DEMO</span>
                </button>
              </div>
            </section>
            <section className="section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">THE CLUBHOUSE</span>
                  <h2>Your regulars</h2>
                </div>
                <button
                  className="text-link"
                  onClick={() => navigate("settings")}
                >
                  Manage <ChevronRight size={16} />
                </button>
              </div>
              {data.players.length === 0 && (
                <div className="panel empty">
                  <Users size={28} />
                  <h3>Bring your people.</h3>
                  <p>
                    Add players to this device to start your first round. Names
                    and handicaps are saved only in this browser.
                  </p>
                  <button
                    className="secondary"
                    onClick={() => navigate("settings")}
                  >
                    Add players <Plus size={16} />
                  </button>
                </div>
              )}
              <div className="regulars">
                {data.players.map((p, i) => (
                  <div className="regular" key={p.id}>
                    <Avatar
                      name={p.name}
                      i={i}
                      avatarId={p.avatarId}
                      playerId={p.id}
                    />
                    <div>
                      <strong>{p.name}</strong>
                      <small>
                        Handicap index <b>{p.hi.toFixed(1)}</b>
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="section">
              <div className="section-heading">
                <h2>From the scorebook</h2>
                <button
                  className="text-link"
                  onClick={() => navigate("history")}
                >
                  View history <ChevronRight size={16} />
                </button>
              </div>
              {data.rounds.filter((r) => r.status === "complete").length ? (
                <RoundList
                  rounds={data.rounds
                    .filter((r) => r.status === "complete")
                    .slice(0, 3)}
                  open={openRound}
                />
              ) : (
                <div className="empty-scorebook">
                  <Flag size={23} />
                  <p>
                    Your first round is a fresh start.
                    <small>
                      Finish a round and the bragging rights live here.
                    </small>
                  </p>
                </div>
              )}
            </section>
            <p className="footer-note">
              <ShieldCheck size={15} /> Saved on this device. Just you, your
              friends and the fairway.
            </p>
          </>
        )}
        {page === "setup" && (
          <Setup
            data={data}
            manage={() => navigate("settings")}
            start={(r) => {
              save({ ...data, rounds: [r, ...data.rounds] });
              openRound(r);
            }}
            hasActive={!!active}
            resume={() => active && openRound(active)}
          />
        )}
        {page === "round" && round && (
          <>
            <div className="round-top">
              <div>
                <span className="eyebrow">
                  {round.game === "Classic"
                    ? "A GOOD ROUND TOGETHER"
                    : round.game.toUpperCase()}
                  {round.game === "Battle Golf" ? " · HOUSE-RULE DEMO" : ""}
                </span>
                <h2>{round.course.replace(" Golf Club", "")}</h2>
                <p>
                  {teeSummary(round)} · {scoringLabel(round)}
                  {round.teamMode !== "individual"
                    ? ` · ${round.teamMode}`
                    : ""}
                </p>
              </div>
              <button
                className="quiet exit"
                onClick={() => {
                  if (
                    round.status === "complete" ||
                    round.status === "abandoned"
                  )
                    navigate("home");
                  else setShowExit(true);
                }}
              >
                <LogOut size={17} />
                {round.status === "complete" || round.status === "abandoned"
                  ? "Home"
                  : "Exit round"}
              </button>
            </div>
            <div className="round-tabs">
              {[
                ["play", "Play", Flag],
                [
                  "scores",
                  round.status === "complete" ? "Results" : "Standings",
                  ChartNoAxesColumnIncreasing,
                ],
                ["card", "Scorecard", Table2],
              ].map(([id, label, Icon]) => (
                <button
                  key={id as string}
                  className={tab === id ? "selected" : ""}
                  onClick={() => setTab(id as string)}
                >
                  {React.createElement(Icon as typeof Flag, { size: 18 })}
                  {label as string}
                </button>
              ))}
            </div>
            {tab === "play" && (
              <Play
                round={round}
                update={updateRound}
                showAward={(a) => setReveal({ award: a, demo: false })}
                finish={() => {
                  if (
                    !Array.from({ length: 18 }, (_, h) =>
                      holeReady(round, h),
                    ).every(Boolean)
                  ) {
                    setNotice(
                      "Enter every player’s score on all 18 holes before finishing.",
                    );
                    setTab("card");
                    return;
                  }
                  updateRound({
                    ...round,
                    status: "complete",
                    settled:
                      round.game === "Battle Golf"
                        ? Array.from({ length: 18 }, (_, h) => h)
                        : round.settled,
                  });
                  setTab("scores");
                  window.scrollTo(0, 0);
                }}
              />
            )}
            {tab === "scores" && (
              <Standings round={round} back={() => setTab("play")} />
            )}
            {tab === "card" && (
              <Scorecard
                round={round}
                edit={(h) => {
                  updateRound({ ...round, hole: h });
                  setTab("play");
                }}
              />
            )}

            <p className="save-caption">
              <Check size={14} />{" "}
              {error
                ? "Saving needs attention"
                : "Every change saved on this device"}
            </p>
          </>
        )}
        {page === "history" && (
          <>
            <PageTitle
              eyebrow="THE SCOREBOOK"
              title="Rounds worth remembering"
              text="The good, the bad and the almost-birdies."
            />
            {data.rounds.length ? (
              <>
                <RoundList rounds={data.rounds} open={openRound} />
                <h2 className="spaced">Player records</h2>
                <p className="muted">
                  Completed classic individual rounds with scratch or verified
                  handicaps only. Layouts and handicap bases are compared
                  separately; group-agreed house games stay in round history.
                </p>
                {data.players.map((p) => {
                  const rs = data.rounds.filter(
                    (r) =>
                      r.status === "complete" &&
                      r.game === "Classic" &&
                      r.teamMode === "individual" &&
                      !r.handicapNote.startsWith("House") &&
                      r.players.some((x) => x.id === p.id),
                  );
                  const recordKey = (r: Round) =>
                    JSON.stringify([
                      r.course,
                      playerTee(
                        r,
                        r.players.find((x) => x.id === p.id)!,
                      ).name,
                      playerTee(
                        r,
                        r.players.find((x) => x.id === p.id)!,
                      ).category,
                      playerTee(
                        r,
                        r.players.find((x) => x.id === p.id)!,
                      ).holes,
                      playerTee(
                        r,
                        r.players.find((x) => x.id === p.id)!,
                      ).rating,
                      playerTee(
                        r,
                        r.players.find((x) => x.id === p.id)!,
                      ).slope,
                      r.format,
                      r.handicapNote,
                      r.allowance,
                    ]);
                  const groups = [...new Set(rs.map(recordKey))];
                  return (
                    <div className="panel" key={p.id}>
                      <h3>{p.name}</h3>
                      {!rs.length ? (
                        <p>No comparable completed rounds yet.</p>
                      ) : (
                        groups.map((g) => {
                          const subset = rs.filter((r) => recordKey(r) === g);
                          const vals = subset.map(
                            (r) => totals(r).find((x) => x.id === p.id)!.value,
                          );
                          const format = subset[0].format;
                          return (
                            <p key={g}>
                              {subset[0].course} ·{" "}
                              {
                                playerTee(
                                  subset[0],
                                  subset[0].players.find((x) => x.id === p.id)!,
                                ).name
                              }{" "}
                              · {format} ·{" "}
                              {subset[0].handicapNote.startsWith("Scratch")
                                ? "Scratch"
                                : `${subset[0].allowance}% handicap`}
                              <br />
                              <strong>
                                Best:{" "}
                                {format === "Strokeplay"
                                  ? signed(Math.min(...vals))
                                  : Math.max(...vals)}{" "}
                                {format === "Stableford"
                                  ? "pts"
                                  : format === "Matchplay"
                                    ? "hole advantage"
                                    : "net to par"}
                              </strong>{" "}
                              · {subset.length} round(s)
                            </p>
                          );
                        })
                      )}
                    </div>
                  );
                })}
                <h2 className="spaced">Head to head</h2>
                {data.rounds
                  .filter(
                    (r) =>
                      r.status === "complete" &&
                      r.format === "Matchplay" &&
                      r.game === "Classic" &&
                      !r.handicapNote.startsWith("House"),
                  )
                  .map((r) => (
                    <button
                      className="history-row"
                      key={r.id}
                      onClick={() => openRound(r)}
                    >
                      {r.players.map((p) => p.name).join(" vs ")}
                      <strong>{matchResult(r)}</strong>
                    </button>
                  ))}
                <p className="muted">
                  Classic singles matches appear here when completed.
                </p>
              </>
            ) : (
              <div className="panel empty">
                <TrophyArt />
                <h2>
                  A blank scorecard.
                  <br />
                  Endless possibilities.
                </h2>
                <p>
                  Your finished, paused and abandoned rounds will appear here.
                </p>
                <button className="primary" onClick={() => navigate("setup")}>
                  Start your first round <Flag size={18} />
                </button>
              </div>
            )}
          </>
        )}
        {page === "settings" && (
          <SettingsPage data={data} save={save} notify={setNotice} />
        )}
        {page === "battle-demo" && (
          <>
            <PageTitle
              eyebrow="THE WILD SIDE OF THE FAIRWAY"
              title="A little help. A little havoc."
              text="The Battle Golf prize reveal."
            />
            <div className="demo-layout">
              <div className="panel demo-panel">
                <span className="pill butter">INTERACTIVE DEMO</span>
                {demoPool.length ? (
                  <PrizeWheel award={null} spinning={false} pool={demoPool} />
                ) : (
                  <div className="panel empty">
                    <Sparkles />
                    <h3>Every power-up collected</h3>
                    <p>Reset the demo for a fresh wheel.</p>
                  </div>
                )}
                <h2>
                  {data.demoAward?.revealed
                    ? `Last spin: ${prizeForAward(data.demoAward).name}`
                    : "Your luck is about to turn."}
                </h2>
                <p>
                  {data.demoAward?.revealed
                    ? prizeForAward(data.demoAward).rule
                    : `${demoPool.length} available power-ups. One very satisfying spin.`}
                </p>
                <button
                  className="primary"
                  disabled={
                    !demoPool.length &&
                    (!data.demoAward || data.demoAward.revealed)
                  }
                  onClick={() => {
                    if (data.demoAward && !data.demoAward.revealed)
                      setReveal({ award: data.demoAward, demo: true });
                    else
                      award(
                        newAward("demo", "demo", 0, demoHistory(data)),
                        true,
                      );
                  }}
                >
                  <Sparkles size={18} />
                  {data.demoAward && !data.demoAward.revealed
                    ? "Reveal saved prize"
                    : "Give it a spin"}
                </button>
                <small>Round-long prizes leave your wheel once won.</small>
                {demoHistory(data).length > 0 && (
                  <button
                    className="quiet reset-demo"
                    onClick={() =>
                      save({ ...data, demoAward: null, demoAwards: [] })
                    }
                  >
                    Reset demo
                  </button>
                )}
              </div>
              <div className="panel">
                <h3>A twist in the tale</h3>
                <p>
                  Everyone spins on holes 1, 7 and 13. Lose a hole? Take another
                  spin. Last-place players get the loss spins, including ties
                  for last. If everyone ties, nobody gets a loss spin. Each
                  player holds up to six power-ups, counting duplicate copies.
                </p>
                <p>
                  Round-long effects activate immediately. One-use prizes stay
                  in your bag until needed.
                </p>
                <p className="warning">
                  {oddsLabel()}. Prizes within each tier share its chance
                  equally. Round-long prizes can only be won once per player,
                  per round, and are removed from their wheel. Battle Golf
                  remains a house-rule demo.
                </p>
                <div className="prize-list">
                  {prizes.map((p) => (
                    <div key={p.name}>
                      <span className={`prize-symbol ${p.tier}`}>
                        <PowerUpImage prize={p} />
                      </span>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.tier} ·{" "}
                          {demoPool.some((x) => x.id === p.id)
                            ? `${percent((demoChances[demoPool.findIndex((x) => x.id === p.id)] ?? 0) * 100)} chance · ${p.duration}`
                            : "Already won · removed from wheel"}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
                <button className="secondary" onClick={() => navigate("setup")}>
                  Set up a round <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {[
          ["home", "Home", House],
          ["setup", "Play", Flag],
          ["history", "History", History],
          ["settings", "Settings", Settings],
        ].map(([id, label, Icon]) => (
          <button
            key={id as string}
            onClick={() => navigate(id as string)}
            className={
              page === id || (id === "setup" && page === "round")
                ? "active"
                : ""
            }
          >
            {React.createElement(Icon as typeof Flag, { size: 21 })}
            <span>{label as string}</span>
          </button>
        ))}
      </nav>
      {showExit && round && (
        <ExitRoundDialog
          close={() => setShowExit(false)}
          pause={() => {
            updateRound({ ...round, status: "paused" });
            setShowExit(false);
            navigate("home");
          }}
          deleteRound={() => {
            save({
              ...data,
              rounds: data.rounds.filter((r) => r.id !== round.id),
            });
            setShowExit(false);
            setRoundId(null);
            navigate("home");
            setNotice("Round deleted.");
          }}
        />
      )}
      {reveal && (
        <Reveal
          key={reveal.award.id}
          award={reveal.award}
          close={closeReveal}
          round={reveal.demo ? undefined : (round ?? undefined)}
        />
      )}
    </AvatarContext.Provider>
  );
}
function ExitRoundDialog({
  close,
  pause,
  deleteRound,
}: {
  close: () => void;
  pause: () => void;
  deleteRound: () => void;
}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  React.useEffect(() => {
    dialog.current?.showModal();
  }, []);
  React.useEffect(() => {
    dialog.current
      ?.querySelector<HTMLButtonElement>("[data-initial-focus]")
      ?.focus();
  }, [confirmDelete]);
  return (
    <dialog
      ref={dialog}
      className="modal exit-round-dialog"
      aria-labelledby="exit-round-title"
      aria-describedby="exit-round-description"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="section-heading">
        <h2 id="exit-round-title">
          {confirmDelete ? "Delete this round?" : "Heading back?"}
        </h2>
        <button
          className="icon-button"
          aria-label="Close exit options"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      <p id="exit-round-description">
        {confirmDelete
          ? "This permanently removes this round, its scores and game progress from this device. This cannot be undone."
          : "Save your place for later, or delete this round if you’re starting afresh."}
      </p>
      {confirmDelete ? (
        <>
          <button
            className="secondary"
            data-initial-focus
            onClick={() => setConfirmDelete(false)}
          >
            Keep round
          </button>
          <button
            className="secondary delete-round-button"
            onClick={deleteRound}
          >
            Delete round
          </button>
        </>
      ) : (
        <>
          <button className="primary" data-initial-focus onClick={pause}>
            Exit to front page <LogOut size={18} />
          </button>
          <button
            className="secondary delete-round-button"
            onClick={() => setConfirmDelete(true)}
          >
            Exit and delete round
          </button>
        </>
      )}
      <button className="quiet" onClick={close}>
        Keep playing
      </button>
    </dialog>
  );
}
function Avatar({
  name,
  i = 0,
  avatarId,
  playerId,
  photo,
}: {
  name: string;
  i?: number;
  avatarId?: string;
  playerId?: string;
  photo?: string;
}) {
  const context = React.useContext(AvatarContext);
  const profile = context.players.find((p) => p.id === playerId);
  const id = profile ? profile.avatarId : avatarId;
  const url =
    photo ??
    (id
      ? Object.hasOwn(context.photos, id)
        ? context.photos[id]
        : undefined
      : undefined);
  const [failed, setFailed] = useState("");
  return (
    <span
      className={`avatar tone-${i % 4}`}
      aria-label={`${name || "Player"} avatar`}
    >
      {url && url !== failed ? (
        <img src={url} alt="" onError={() => setFailed(url)} />
      ) : (
        name.charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
function PageTitle({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-title">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
function Setup({
  data,
  start,
  manage,
  hasActive,
  resume,
}: {
  data: Store;
  start: (r: Round) => void;
  manage: () => void;
  hasActive: boolean;
  resume: () => void;
}) {
  const [game, setGame] = useState<Game>("Classic"),
    [format, setFormat] = useState<Format>("Stableford"),
    [bonusSpins, setBonusSpins] = useState(true),
    [teamMode, setTeamMode] = useState<TeamMode>("individual"),
    [courseId, setCourse] = useState(data.courses[0].id),
    [teeId, setTee] = useState(defaultTee(data.courses[0]).id),
    [playerTees, setPlayerTees] = useState<Record<string, string>>({}),
    [selected, setSelected] = useState(data.players.map((p) => p.id)),
    [method, setMethod] = useState(
      defaultTee(data.courses[0]).verified ? "rated" : "scratch",
    ),
    [manual, setManual] = useState<Record<string, string>>({}),
    [allowance, setAllowance] = useState(95),
    [teams, setTeams] = useState<Record<string, string>>({}),
    [scrambleSize, setScrambleSize] = useState("two");
  const course = data.courses.find((c) => c.id === courseId)!;
  const tee = course.tees.find((t) => t.id === teeId) || defaultTee(course);
  const ps = selected
    .map((id) => data.players.find((p) => p.id === id)!)
    .filter(Boolean);
  const par = tee.holes.reduce((s, h) => s + h.par, 0);
  const selectedTee = (p: Player) =>
    course.tees.find(
      (t) => t.id === (playerTees[p.id] || defaultTee(course).id),
    ) || defaultTee(course);
  const mixedTees = new Set(ps.map((p) => selectedTee(p).id)).size > 1;
  const referenceTee =
    teamMode === "scramble"
      ? tee
      : [...ps.map(selectedTee)].sort((a, b) => teePar(a) - teePar(b))[0] ||
        tee;
  const scrambleTeeMismatch =
    teamMode === "scramble" && ps.some((p) => selectedTee(p).id !== tee.id);
  const rated =
    ps.length > 0 &&
    ps.every((p) => {
      const t = selectedTee(p);
      return t.verified && t.rating !== null && t.slope !== null;
    }) &&
    !scrambleTeeMismatch;

  const team = (p: Player) =>
    teamMode === "scramble" && scrambleSize === "one"
      ? "A"
      : teams[p.id] || ["A", "B"][ps.findIndex((x) => x.id === p.id) % 2];
  let invalid =
    ps.length < 2
      ? "Choose at least two players."
      : format === "Matchplay" && ps.length !== 2
        ? "Singles matchplay needs exactly two players."
        : (game === "Wayneball" || game === "Sixes") && ps.length !== 3
          ? `${game} needs exactly three players.`
          : teamMode !== "individual" && ps.length !== 4
            ? "Team formats need four players. Add a fourth in Settings."
            : teamMode !== "individual" &&
                !(teamMode === "scramble" && scrambleSize === "one") &&
                ps.filter((p) => team(p) === "A").length !== 2
              ? "Assign two players to each team."
              : method === "manual" &&
                  ps.some(
                    (p) =>
                      manual[p.id] === undefined ||
                      manual[p.id] === "" ||
                      !Number.isInteger(Number(manual[p.id])) ||
                      Number(manual[p.id]) < -10 ||
                      Number(manual[p.id]) > 54,
                  )
                ? "Enter an agreed playing handicap for every player (−10 to 54)."
                : method === "rated" && !rated
                  ? scrambleTeeMismatch
                    ? "Use scratch or group-agreed handicaps for a scramble with different driving and scoring tees."
                    : "Verify every selected tee’s ratings in Settings first."
                  : "";
  function launch() {
    if (invalid) return;
    let entrants: Entrant[] = ps.map((p) => {
      const t = selectedTee(p);
      const handicap =
        method === "rated"
          ? handicapForTee(
              p.hi,
              t,
              format,
              allowance,
              teamMode === "scramble" ? teePar(t) : teePar(referenceTee),
            )
          : {
              ph: method === "scratch" ? 0 : Number(manual[p.id]),
              parAdjustment: 0,
            };
      return { ...p, tee: structuredClone(t), ...handicap };
    });
    const assignments = Object.fromEntries(ps.map((p) => [p.id, team(p)]));
    if (teamMode === "scramble") {
      const groups = scrambleSize === "one" ? ["A"] : ["A", "B"];
      entrants = groups.map((g) => {
        const members =
          scrambleSize === "one"
            ? entrants
            : entrants.filter((p) => assignments[p.id] === g);
        const hs = members.map((p) =>
          method === "rated"
            ? courseHandicap(
                p.hi,
                p.tee!.rating!,
                p.tee!.slope!,
                teePar(p.tee!),
              )
            : p.ph,
        );
        return {
          id: `team-${g}`,
          name: `Team ${g}`,
          hi: 0,
          ph: scrambleHandicap(hs),
          members: members.map((p) => p.name),
          tee: structuredClone(tee),
          teamPlayers: members,
        };
      });
    }
    const r: Round = {
      id: uid(),
      created: new Date().toISOString(),
      status: "active",
      game,
      format,
      teamMode,
      course: course.name,
      tee: structuredClone(referenceTee),
      players: entrants,
      teams: assignments,
      scores: Object.fromEntries(
        entrants.map((p) => [p.id, Array(18).fill(null)]),
      ),
      hole: 0,
      handicapNote:
        method === "scratch"
          ? "Scratch game: zero shots for everyone. No handicap inferred from Handicap Index."
          : method === "manual"
            ? "House game: playing handicaps explicitly agreed by the group, not calculated or verified WHS values."
            : `WHS calculation: HI × slope / 113 + (course rating − par); ${format === "Matchplay" ? 100 : allowance}% applied before rounding. Strokeplay and matchplay include any mixed-tee total-par adjustment. Matchplay uses difference from lowest playing handicap. Each player uses their own tee’s stroke indexes.`,
      allowance:
        method === "rated" ? (format === "Matchplay" ? 100 : allowance) : 100,
      clubs: {},
      wayne: {},
      awards: [],
      settled: [],
      startedHoles: [],
      ...(game === "Battle Golf" ? { bonusSpins } : {}),
      rulesVersion: 1,
    };
    start(r);
  }
  return (
    <>
      <PageTitle
        eyebrow="LET’S GET OUT THERE"
        title="Make it a good round."
        text="One phone. The whole group. Everything taken care of."
      />
      {hasActive ? (
        <div className="panel">
          <h2>You have a round on the go</h2>
          <p>
            Resume it, or choose Exit and delete round before starting a new
            one.
          </p>
          <button className="primary" onClick={resume}>
            Resume round <ChevronRight />
          </button>
        </div>
      ) : (
        <div className="setup-grid">
          <div>
            <section className="panel">
              <Step n="01" title="Choose your game" />
              <div className="choice-grid">
                {(
                  [
                    "Classic",
                    "One Club",
                    "Wayneball",
                    "Battle Golf",
                    "Sixes",
                  ] as Game[]
                ).map((g) => (
                  <button
                    className={`choice ${game === g ? "selected" : ""}`}
                    key={g}
                    onClick={() => {
                      setGame(g);
                      setTeamMode("individual");
                      setAllowance(g === "Sixes" ? 100 : 95);
                      if (g === "Wayneball") setFormat("Stableford");
                      if (g === "Sixes") setFormat("Strokeplay");
                    }}
                  >
                    <span>
                      {g === "Classic"
                        ? "⚑"
                        : g === "One Club"
                          ? "↗"
                          : g === "Wayneball"
                            ? "◉"
                            : g === "Sixes"
                              ? "6"
                              : "ϟ"}
                    </span>
                    <strong>{g}</strong>
                    <small>
                      {g === "Classic"
                        ? "The favourites"
                        : g === "One Club"
                          ? "Spin. Commit. Repeat."
                          : g === "Wayneball"
                            ? "Three friends, shifting sides"
                            : g === "Sixes"
                              ? "Three players. Six points a hole."
                              : "House-rule demo"}
                    </small>
                  </button>
                ))}
              </div>
              {game === "Battle Golf" && (
                <div className="bonus-spin-setting">
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={bonusSpins}
                      onChange={(e) => setBonusSpins(e.target.checked)}
                    />
                    Bonus spins
                  </label>
                  <p className="field-help">
                    Everyone spins before holes 1, 7 and 13. Loss spins still
                    apply when this is off.
                  </p>
                </div>
              )}
              <label>
                Scoring format
                <select
                  value={format}
                  disabled={game === "Wayneball" || game === "Sixes"}
                  onChange={(e) => {
                    setFormat(e.target.value as Format);
                    setTeamMode("individual");
                    setAllowance(95);
                  }}
                >
                  {(game === "Sixes"
                    ? ["Strokeplay"]
                    : ["Stableford", "Strokeplay", "Matchplay"]
                  ).map((f) => (
                    <option key={f} value={f}>
                      {game === "Sixes" ? "Sixes · 6 points per hole" : f}
                    </option>
                  ))}
                </select>
              </label>

              {game === "Classic" && format !== "Matchplay" && (
                <label>
                  Play as
                  <select
                    value={teamMode}
                    onChange={(e) => {
                      setTeamMode(e.target.value as TeamMode);
                      if (e.target.value === "best-ball") setAllowance(85);
                      else
                        setAllowance(
                          e.target.value === "individual" ? 95 : 100,
                        );
                    }}
                  >
                    <option value="individual">Individuals</option>
                    <option value="combined">Teams · combined scores</option>
                    <option value="best-ball">Teams · best ball</option>
                    <option value="scramble">
                      Team scramble · shared score
                    </option>
                  </select>
                </label>
              )}
              {teamMode === "scramble" && (
                <>
                  <label>
                    Scramble groups
                    <select
                      value={scrambleSize}
                      onChange={(e) => setScrambleSize(e.target.value)}
                    >
                      <option value="two">Two teams of two</option>
                      <option value="one">One team of four</option>
                    </select>
                  </label>
                  <p className="field-help">
                    Shared gross score per team. Handicap weights: two players
                    35% / 15%; four players 25% / 20% / 15% / 10%, lowest to
                    highest. Manual values must be agreed course handicaps
                    before these weights.
                  </p>
                </>
              )}
            </section>
            <section className="panel">
              <Step n="02" title="Pick your patch" />
              <label>
                Course
                <select
                  value={courseId}
                  onChange={(e) => {
                    setCourse(e.target.value);
                    setTee(
                      defaultTee(
                        data.courses.find((c) => c.id === e.target.value)!,
                      ).id,
                    );
                    setPlayerTees({});
                    setMethod("scratch");
                  }}
                >
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {teamMode === "scramble" && (
                <label>
                  Shared scoring tees
                  <select
                    aria-label="Shared scoring tees"
                    value={tee.id}
                    onChange={(e) => setTee(e.target.value)}
                  >
                    {course.tees.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p className="field-help">
                Choose each player’s tees below.
                {teamMode === "scramble"
                  ? " Shared team scores use the scoring tees selected above."
                  : ""}
              </p>
              <div className="course-stats">
                <span>
                  <b>18</b> holes
                </span>
                {teamMode === "scramble" ? (
                  <>
                    <span>
                      <b>{par}</b> par
                    </span>
                    <span>
                      <b>
                        {tee.holes
                          .reduce((sum, h) => sum + h.yards, 0)
                          .toLocaleString()}
                      </b>{" "}
                      yards
                    </span>
                  </>
                ) : (
                  <span>
                    <b>{course.tees.length}</b> tee choices
                  </span>
                )}
              </div>

              <button className="text-link" onClick={manage}>
                Edit courses & tees <ArrowUpRight size={16} />
              </button>
            </section>
          </div>
          <div>
            <section className="panel">
              <Step n="03" title="Who’s coming?" />
              {data.players.length === 0 && (
                <p className="field-help">
                  Add your players below. Their names and handicaps stay on this
                  device.
                </p>
              )}
              {data.players.map((p, i) => (
                <div
                  className={`setup-player ${teamMode !== "individual" && selected.includes(p.id) ? `team-${team(p)}` : ""}`}
                  key={p.id}
                >
                  <label className="player-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.id]
                            : selected.filter((id) => id !== p.id),
                        )
                      }
                    />
                    <Avatar
                      name={p.name}
                      i={i}
                      avatarId={p.avatarId}
                      playerId={p.id}
                    />
                    <span>
                      <strong>{p.name}</strong>
                      {teamMode !== "individual" && selected.includes(p.id) && (
                        <span className={`team-badge team-${team(p)}`}>
                          Team {team(p)}
                        </span>
                      )}
                      <small>HI {p.hi.toFixed(1)}</small>
                    </span>
                  </label>
                  {selected.includes(p.id) && (
                    <select
                      aria-label={`${p.name} tees`}
                      value={selectedTee(p).id}
                      onChange={(e) => {
                        setPlayerTees({
                          ...playerTees,
                          [p.id]: e.target.value,
                        });
                      }}
                    >
                      {course.tees.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {teamMode !== "individual" &&
                    selected.includes(p.id) &&
                    !(teamMode === "scramble" && scrambleSize === "one") && (
                      <select
                        className="team-select"
                        aria-label={`${p.name} team`}
                        value={team(p)}
                        onChange={(e) =>
                          setTeams({ ...teams, [p.id]: e.target.value })
                        }
                      >
                        <option value="A">Team A</option>
                        <option value="B">Team B</option>
                      </select>
                    )}
                </div>
              ))}
              <button className="text-link spaced" onClick={manage}>
                <Plus size={17} /> Add or edit players
              </button>
              {game === "Wayneball" && (
                <>
                  <p className="field-help">
                    Leadership order: {ps.map((p) => p.name).join(" → ")}.
                    Reorder below before starting.
                  </p>
                  <button
                    className="secondary"
                    onClick={() =>
                      setSelected([...selected].sort(() => Math.random() - 0.5))
                    }
                  >
                    <RotateCcw size={17} />
                    Randomise order
                  </button>
                  {ps.map((p, i) => (
                    <button
                      className="order-row"
                      key={p.id}
                      disabled={i === 0}
                      onClick={() => {
                        const next = [...selected];
                        [next[i - 1], next[i]] = [next[i], next[i - 1]];
                        setSelected(next);
                      }}
                    >
                      {i + 1}. {p.name} {i > 0 ? "↑ Move up" : ""}
                    </button>
                  ))}
                </>
              )}
            </section>
            <section className="panel">
              <Step n="04" title="Keep it fair" />
              {!rated && ps.length > 0 && (
                <div className="warning">
                  <strong>
                    {scrambleTeeMismatch
                      ? "Mixed-tee scramble is a house game"
                      : "Selected tee ratings need verification"}
                  </strong>
                  <p>
                    {scrambleTeeMismatch
                      ? "Each player’s tee is saved, and shared team scores use the selected scoring tees. Use scratch or group-agreed handicaps for this combination."
                      : "Every selected player’s tee needs verified ratings before handicaps can be calculated. Choose scratch or group-agreed handicaps, or update the tee ratings in Settings."}
                  </p>
                </div>
              )}
              <label>
                Handicap basis
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="scratch">
                    Scratch · everyone plays off zero
                  </option>
                  <option value="manual">
                    Group-agreed handicaps · house game
                  </option>
                  <option value="rated" disabled={!rated}>
                    Calculate from verified course ratings
                    {!rated ? " · unavailable" : ""}
                  </option>
                </select>
              </label>
              {method === "rated" &&
                format !== "Matchplay" &&
                teamMode !== "scramble" && (
                  <label>
                    Format allowance
                    <select
                      value={allowance}
                      onChange={(e) => setAllowance(Number(e.target.value))}
                    >
                      {(teamMode === "best-ball"
                        ? [85, 100]
                        : teamMode === "combined"
                          ? [100]
                          : [95, 100]
                      ).map((a) => (
                        <option key={a} value={a}>
                          {a}%
                          {a === 100
                            ? teamMode === "combined"
                              ? " · combined team scores"
                              : " · full handicap"
                            : a === 95
                              ? " · standard singles competition"
                              : " · four-ball"}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              {method === "manual" &&
                ps.map((p) => (
                  <label className="manual-row" key={p.id}>
                    {p.name}
                    <input
                      aria-label={`${p.name} playing handicap`}
                      type="number"
                      min="-10"
                      max="54"
                      step="1"
                      value={manual[p.id] ?? ""}
                      placeholder="Agreed PH"
                      onChange={(e) =>
                        setManual({ ...manual, [p.id]: e.target.value })
                      }
                    />
                  </label>
                ))}
              {method === "scratch" && (
                <p className="field-help">
                  Handicap indexes stay on player profiles. This round awards
                  zero shots, visibly labelled on every hole.
                </p>
              )}
            </section>
            <div className="start-summary">
              <p>
                {ps.length} players · {game === "Sixes" ? "Sixes" : format} ·{" "}
                {mixedTees
                  ? "Mixed tees"
                  : `${ps[0] ? selectedTee(ps[0]).name : tee.name} tees`}
              </p>
              <button className="primary" disabled={!!invalid} onClick={launch}>
                Off to the first tee <ArrowUpRight size={20} />
              </button>
              {invalid && (
                <p className="validation" role="status">
                  {invalid}
                </p>
              )}
              <small>
                <ShieldCheck size={14} /> Autosaved from the very first shot.
              </small>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
function Step({ n, title }: { n: string; title: string }) {
  return (
    <h2 className="step">
      <span>{n}</span>
      {title}
    </h2>
  );
}
function Play({
  round: r,
  update,
  showAward,
  finish,
}: {
  round: Round;
  update: (r: Round) => void;
  showAward: (a: Award) => void;
  finish: () => void;
}) {
  const h = r.hole,
    readonly = r.status === "complete" || r.status === "abandoned",
    locked = r.settled.includes(h);
  const ready = holeReady(r, h);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [usingAward, setUsingAward] = useState<Award | null>(null);
  const [pickTwo, setPickTwo] = useState<Record<string, string>>({});
  const [inventoryPlayer, setInventoryPlayer] = useState<string | null>(null);
  const started =
    r.startedHoles?.includes(h) ??
    (r.settled.includes(h) ||
      r.players.some((p) => r.scores[p.id][h] !== null));
  const beforeHole = r.game === "Battle Golf" && !readonly && !started;
  const pendingKeys = (p: Entrant) => pendingBattleSpins(r, p);
  const pendingReveals = r.awards.filter((a) => !a.revealed);
  const spinsDue =
    r.players.some((p) => pendingKeys(p).length > 0) ||
    pendingReveals.length > 0;
  function score(id: string, value: Score) {
    update({
      ...r,
      scores: {
        ...r.scores,
        [id]: r.scores[id].map((s, i) => (i === h ? value : s)),
      },
    });
  }
  return (
    <>
      <div className="play-layout focused-play">
        <div className="hole-panel">
          <div className="hole-landscape">
            <CourseArt small />
            <span className="pill">{scoringLabel(r)}</span>
          </div>
          <div className="hole-heading">
            <div>
              <span className="eyebrow">
                {h < 9 ? "THE FRONT NINE" : "THE BACK NINE"}
              </span>
              <h1>
                Hole {h + 1}
                <span> / 18</span>
              </h1>
            </div>
            <div className="hole-details">
              {Array.from(
                new Map(
                  r.players.map((p) => {
                    const t = playerTee(r, p);
                    return [t.id, t];
                  }),
                ).values(),
              ).map((t) => (
                <div className="hole-tee" key={t.id}>
                  <b>
                    {t.name} · Par {t.holes[h].par}
                  </b>
                  <span>
                    SI {t.holes[h].si} · {t.holes[h].yards} yds
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="progress-track">
            {r.tee.holes.map((_, i) => (
              <button
                key={i}
                aria-label={`Go to hole ${i + 1}`}
                title={`Hole ${i + 1}`}
                className={`${i === h ? "current" : ""} ${holeReady(r, i) ? "done" : ""}`}
                onClick={() => update({ ...r, hole: i })}
              >
                <span />
              </button>
            ))}
          </div>
          {beforeHole && (
            <section className="pre-hole">
              <span className="eyebrow">BEFORE THE FIRST SHOT</span>
              <h2>
                {spinsDue
                  ? "A little luck before you tee off."
                  : "Ready for the tee?"}
              </h2>
              <p>
                {spinsDue
                  ? "Collect everyone’s power-ups, then start the hole."
                  : "Your power-ups are ready. Let’s play."}
              </p>
              {r.players.map((p, i) => (
                <div className="pre-hole-player" key={p.id}>
                  <Avatar
                    name={p.name}
                    i={i}
                    avatarId={p.avatarId}
                    playerId={p.id}
                  />
                  <strong>{p.name}</strong>
                  <button
                    className="secondary compact"
                    disabled={!pendingKeys(p).length}
                    onClick={() => {
                      const result = spinForPlayer(
                        r,
                        p.id,
                        pendingKeys(p)[0],
                        pickTwo[p.id] || undefined,
                      );
                      update(result.round);
                      setPickTwo({ ...pickTwo, [p.id]: "" });
                      showAward(result.awards[0]);
                    }}
                  >
                    <Sparkles size={16} />
                    {pendingKeys(p).length
                      ? `Spin (${pendingKeys(p).length})`
                      : inventoryCount(p.id, r.awards) >= POWER_UP_LIMIT
                        ? `Full · ${inventoryCount(p.id, r.awards)}/${POWER_UP_LIMIT}`
                        : "Ready"}
                  </button>
                  <button
                    className="text-link pre-hole-inventory"
                    onClick={() =>
                      setInventoryPlayer(inventoryPlayer === p.id ? null : p.id)
                    }
                  >
                    {inventoryPlayer === p.id
                      ? "Close powers"
                      : `Power-ups · ${inventoryCount(p.id, r.awards)}/${POWER_UP_LIMIT}`}
                  </button>
                  {inventoryCount(p.id, r.awards) >= POWER_UP_LIMIT && (
                    <small className="inventory-full">
                      You can still spin: discard the new power-up or replace
                      one in your bag.
                    </small>
                  )}
                  {inventoryPlayer === p.id && (
                    <BattleInventory
                      round={r}
                      player={p}
                      showAward={showAward}
                      use={setUsingAward}
                    />
                  )}
                  {pendingKeys(p).length > 0 &&
                    r.awards.some(
                      (a) =>
                        a.player === p.id &&
                        usableAward(a) &&
                        prizeForAward(a).id === "pick-2",
                    ) && (
                      <label className="check-label pick-two-option">
                        <input
                          type="checkbox"
                          checked={!!pickTwo[p.id]}
                          onChange={(e) =>
                            setPickTwo({
                              ...pickTwo,
                              [p.id]: e.target.checked
                                ? r.awards.find(
                                    (a) =>
                                      a.player === p.id &&
                                      usableAward(a) &&
                                      prizeForAward(a).id === "pick-2",
                                  )!.id
                                : "",
                            })
                          }
                        />
                        Use Pick 2 · keep both spins
                      </label>
                    )}
                </div>
              ))}
              {pendingReveals.map((a) => (
                <button
                  className="secondary"
                  key={a.id}
                  onClick={() => showAward(a)}
                >
                  Reveal {r.players.find((p) => p.id === a.player)?.name}’s
                  saved prize
                </button>
              ))}
              <button
                className="primary"
                disabled={spinsDue}
                onClick={() => {
                  update(beginBattleHole(r));
                  setInventoryPlayer(null);
                }}
              >
                Start hole {h + 1}
                <ChevronRight size={18} />
              </button>
            </section>
          )}
          {!beforeHole && (
            <>
              {r.game === "Sixes" && (
                <div className="sixes-hole-note">
                  <span className="eyebrow">SIX POINTS. EVERY HOLE.</span>
                  <p>
                    Lowest net score takes 4, middle takes 2, highest takes 0.
                    Tied places share their points.
                  </p>
                  <strong>
                    {ready
                      ? "6 points shared"
                      : "Points settle when all three scores are entered."}
                  </strong>
                </div>
              )}
              {r.game === "Wayneball" && (
                <div className="wayne-controls">
                  <span className="eyebrow">
                    {r.players[h % 3].name.toUpperCase()} LEADS THIS HOLE
                  </span>
                  <h3>Go solo or pick a partner?</h3>
                  <div className="wayne-choices">
                    {[
                      "solo",
                      ...r.players
                        .filter((p) => p.id !== r.players[h % 3].id)
                        .map((p) => p.id),
                    ].map((c) => {
                      const remaining = wayneRemaining(
                        r,
                        r.players[h % 3].id,
                        c,
                      );
                      return (
                        <button
                          key={c}
                          className={`choice ${r.wayne[h] === c ? "selected" : ""}`}
                          disabled={
                            readonly || (remaining <= 0 && r.wayne[h] !== c)
                          }
                          onClick={() =>
                            update({ ...r, wayne: { ...r.wayne, [h]: c } })
                          }
                        >
                          <strong>
                            {c === "solo"
                              ? "Go solo"
                              : r.players.find((p) => p.id === c)!.name}
                          </strong>
                          <small>
                            {remaining} left
                            {r.wayne[h] === c ? " · chosen" : ""}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                  <p className="field-help">
                    Choose before entering scores. The choice is saved
                    immediately.
                  </p>
                </div>
              )}
              <div className="score-entry">
                <div className="entry-label">
                  <span>PLAYER / SHOTS RECEIVED</span>
                  <span>GROSS STROKES</span>
                </div>
                {r.players.map((p, i) => {
                  const tee = playerTee(r, p),
                    hole = tee.holes[h];
                  const s = r.scores[p.id][h],
                    shots = received(r, p, h),
                    pts = points(s, hole.par, shots),
                    club = r.clubs[`${p.id}-${h}`];
                  return (
                    <div
                      className={`player-score ${r.game === "Battle Golf" ? "battle-card" : ""} ${playerTeam(r, p) ? `team-${playerTeam(r, p)}` : ""} ${inventoryPlayer === p.id ? "inventory-open" : ""}`}
                      key={p.id}
                    >
                      {inventoryPlayer === p.id ? (
                        <div className="inventory-face" key="inventory">
                          <div className="section-heading">
                            <h3>{p.name}’s power-ups</h3>
                            <button
                              className="secondary compact"
                              onClick={() => setInventoryPlayer(null)}
                            >
                              <RotateCcw size={16} /> Back to scoring
                            </button>
                          </div>
                          <BattleInventory
                            round={r}
                            player={p}
                            showAward={showAward}
                            use={setUsingAward}
                          />
                        </div>
                      ) : (
                        <div className="scoring-face" key="scoring">
                          <div className="player-score-top">
                            <Avatar
                              name={p.name}
                              i={i}
                              avatarId={p.avatarId}
                              playerId={p.id}
                            />
                            <div className="player-name">
                              <div className="player-identity">
                                <strong>{p.name}</strong>
                                {playerTeam(r, p) && (
                                  <span
                                    className={`team-badge team-${playerTeam(r, p)}`}
                                  >
                                    Team {playerTeam(r, p)}
                                  </span>
                                )}
                                {r.game === "Battle Golf" && (
                                  <button
                                    className="power-up-badges"
                                    aria-label={`${p.name} power-ups`}
                                    onClick={() => setInventoryPlayer(p.id)}
                                  >
                                    {inventoryGroups(
                                      r.awards.filter(
                                        (a) =>
                                          a.player === p.id &&
                                          !a.used &&
                                          !a.discarded &&
                                          !a.pendingChoice,
                                      ),
                                    ).map((group) => {
                                      const a = group[0];
                                      return (
                                        <span
                                          title={`${prizeForAward(a).name}${group.length > 1 ? ` ×${group.length}` : ""}`}
                                          className={prizeForAward(a).tier}
                                          key={a.id}
                                        >
                                          <PowerUpImage
                                            prize={prizeForAward(a)}
                                          />
                                          {group.length > 1 && (
                                            <b className="power-count">
                                              ×{group.length}
                                            </b>
                                          )}
                                        </span>
                                      );
                                    })}
                                    <small>Power-ups ↻</small>
                                  </button>
                                )}
                              </div>
                              <small>
                                {p.members
                                  ? p.members.join(" + ")
                                  : `HI ${p.hi.toFixed(1)} · ${r.handicapNote.startsWith("House") ? "agreed " : ""}PH ${p.ph}`}
                              </small>
                            </div>
                            <span className="shots-badge">
                              {shots === 0
                                ? "0 shots"
                                : `${shots > 0 ? "+" : ""}${shots} ${Math.abs(shots) === 1 ? "shot" : "shots"}`}
                            </span>
                          </div>
                          {r.game === "One Club" && (
                            <div className="club-choice">
                              <span>
                                {club
                                  ? `↗ ${club} · entire hole`
                                  : "Your club awaits"}
                              </span>
                              {!club && !readonly && (
                                <button
                                  className="secondary"
                                  onClick={() =>
                                    update({
                                      ...r,
                                      clubs: {
                                        ...r.clubs,
                                        [`${p.id}-${h}`]:
                                          clubs[
                                            Math.floor(
                                              Math.random() * clubs.length,
                                            )
                                          ],
                                      },
                                    })
                                  }
                                >
                                  Spin club
                                </button>
                              )}
                            </div>
                          )}
                          <div className="entry-controls">
                            <button
                              className="score-adjust"
                              disabled={
                                readonly ||
                                locked ||
                                (typeof s === "number" && s <= 1)
                              }
                              aria-label={`Decrease ${p.name} score`}
                              onClick={() =>
                                score(
                                  p.id,
                                  typeof s === "number" ? s - 1 : hole.par - 1,
                                )
                              }
                            >
                              <Minus size={22} />
                            </button>
                            <button
                              className={`score-value ${s === null ? "unentered" : ""}`}
                              disabled={readonly || locked}
                              aria-label={`Set ${p.name} to par`}
                              onClick={() => score(p.id, hole.par)}
                            >
                              <strong>
                                {s === null
                                  ? "—"
                                  : s === "pickup"
                                    ? "P/U"
                                    : s === "conceded"
                                      ? "C"
                                      : s}
                              </strong>
                              <small>
                                {s === null
                                  ? "Tap for par"
                                  : typeof s === "number"
                                    ? `(${s === hole.par ? "par" : signed(s - hole.par)})`
                                    : s === "pickup"
                                      ? "Picked up"
                                      : "Hole conceded"}
                              </small>
                            </button>
                            <button
                              className="score-adjust"
                              disabled={
                                readonly ||
                                locked ||
                                (typeof s === "number" && s >= 30)
                              }
                              aria-label={`Increase ${p.name} score`}
                              onClick={() =>
                                score(
                                  p.id,
                                  typeof s === "number" ? s + 1 : hole.par + 1,
                                )
                              }
                            >
                              <Plus size={22} />
                            </button>
                            <div className="points-value">
                              <strong>
                                {r.game === "Sixes"
                                  ? (sixesPoints(r, p, h) ?? "—")
                                  : r.format === "Stableford"
                                    ? r.game === "Wayneball"
                                      ? r.wayne[h] && s !== null
                                        ? waynePoints(r, p, h)
                                        : "—"
                                      : pts === null
                                        ? "—"
                                        : pts
                                    : typeof s === "number"
                                      ? s - shots
                                      : "—"}
                              </strong>
                              <small>
                                {r.game === "Sixes"
                                  ? typeof s === "number"
                                    ? `pts · net ${s - shots}`
                                    : "Sixes pts"
                                  : r.game === "Wayneball"
                                    ? wayneSolo(r, p, h)
                                      ? "points · ×2 solo"
                                      : "points · pair"
                                    : r.format === "Stableford"
                                      ? "points"
                                      : "net"}
                              </small>
                            </div>
                          </div>
                          <div className="player-actions">
                            {r.format === "Stableford" && (
                              <button
                                disabled={readonly || locked}
                                onClick={() => score(p.id, "pickup")}
                              >
                                Pick up {p.name.split(" ")[0]}
                              </button>
                            )}
                            {r.format === "Matchplay" && (
                              <button
                                disabled={readonly || locked}
                                onClick={() => {
                                  if (
                                    r.players.some(
                                      (x) =>
                                        x.id !== p.id &&
                                        r.scores[x.id][h] === "conceded",
                                    )
                                  )
                                    return;
                                  if (confirm(`${p.name} concedes this hole?`))
                                    score(p.id, "conceded");
                                }}
                              >
                                Concede hole
                              </button>
                            )}
                            <button
                              disabled={readonly || locked || s === null}
                              onClick={() => score(p.id, null)}
                            >
                              Clear score
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {!beforeHole && (
            <>
              <div className="hole-navigation">
                <button
                  className="secondary"
                  aria-label="Previous hole"
                  disabled={h === 0}
                  onClick={() => update({ ...r, hole: h - 1 })}
                >
                  <ChevronLeft size={20} />
                </button>
                {h < 17 ? (
                  <button
                    className="primary"
                    disabled={r.game === "Battle Golf" && !readonly && !ready}
                    onClick={() => {
                      update({
                        ...r,
                        hole: h + 1,
                        settled:
                          r.game === "Battle Golf" && !readonly && !locked
                            ? [...r.settled, h]
                            : r.settled,
                      });
                      document
                        .querySelector(".hole-panel")
                        ?.scrollIntoView({ block: "start" });
                    }}
                  >
                    {r.game === "Battle Golf" || ready
                      ? "Next hole"
                      : "Next hole · scores incomplete"}
                    <ChevronRight size={19} />
                  </button>
                ) : readonly ? (
                  <span className="pill">
                    {r.status === "complete"
                      ? "Round completed"
                      : "Round abandoned"}
                  </span>
                ) : (
                  <button
                    className="primary"
                    onClick={() => setConfirmFinish(true)}
                  >
                    Finish round <Check size={19} />
                  </button>
                )}
              </div>
            </>
          )}
          <p className="save-caption">
            {beforeHole ? (
              "Spins and progress saved automatically."
            ) : readonly ? (
              "Saved scorecard"
            ) : (
              <>
                {" "}
                <Check size={14} /> Saved as you score. Tap — to record par.
              </>
            )}
          </p>
        </div>
      </div>
      {usingAward && (
        <UsePowerUpDialog
          round={r}
          award={usingAward}
          close={() => setUsingAward(null)}
          apply={(target, options) => {
            update(usePowerUp(r, usingAward.id, target, options));
            setPickTwo({});
            setUsingAward(null);
          }}
        />
      )}
      {confirmFinish && (
        <div className="modal-backdrop">
          <div className="modal">
            <TrophyArt />
            <h2>Call it a round?</h2>
            <p>
              Finish once all 18 holes are entered. Your result will be saved in
              the scorebook.
            </p>
            <button
              className="primary"
              onClick={() => {
                setConfirmFinish(false);
                finish();
              }}
            >
              Finish & see results <Check size={18} />
            </button>
            <button className="quiet" onClick={() => setConfirmFinish(false)}>
              Keep playing
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function BattleInventory({
  round: r,
  player: p,
  showAward,
  use,
}: {
  round: Round;
  player: Entrant;
  showAward: (a: Award) => void;
  use: (a: Award) => void;
}) {
  const readonly = r.status === "complete" || r.status === "abandoned";
  const groups = inventoryGroups(
    r.awards.filter((a) => a.player === p.id && !a.used),
  );
  return (
    <div className="inventory-player">
      {groups.length === 0 && (
        <p>
          No power-ups in your bag. Your next spin is waiting before a scheduled
          hole or after a lost hole.
        </p>
      )}
      <p className="inventory-capacity">
        {inventoryCount(p.id, r.awards)} / {POWER_UP_LIMIT} power-ups · copies
        count toward the limit
      </p>
      {groups.map((group) => {
        const a = group[0];
        const prize = prizeForAward(a);
        return (
          <div className="inventory-item" key={a.id}>
            <span className={`prize-symbol ${prize.tier}`}>
              <PowerUpImage prize={prize} />
              {group.length > 1 && (
                <b className="power-count">×{group.length}</b>
              )}
            </span>
            <div>
              <strong>
                {prize.name}
                {group.length > 1 ? ` ×${group.length}` : ""}
              </strong>
              <small>
                {prize.tier} ·{" "}
                {prize.duration === "Rest of round"
                  ? "Active for round"
                  : prize.duration}
              </small>
              <small className="inventory-rule">{prize.rule}</small>
              {a.blockedBy && (
                <small className="power-status">Blocked by No thanks</small>
              )}
              {a.selectedClub && <small>Club chosen: {a.selectedClub}</small>}
              {a.transferredFrom && (
                <small>
                  Stolen from{" "}
                  {r.players.find((p) => p.id === a.transferredFrom)?.name}
                </small>
              )}
              {prize.id === "pick-2" && !a.used && (
                <small>Choose “Use Pick 2” before your next spin.</small>
              )}
              {prize.id === "no-thanks" && !a.used && (
                <small>Offered when another player targets you.</small>
              )}
              {a.used && a.targetPlayer && (
                <small>
                  {prize.target === "tee-shot" ? "Position: " : "Player: "}
                  {r.players.find((x) => x.id === a.targetPlayer)?.name ??
                    "Saved player"}
                  {a.usedOnHole !== undefined
                    ? ` · Hole ${a.usedOnHole + 1}`
                    : ""}
                </small>
              )}
            </div>
            {!a.revealed ? (
              <button className="text-link" onClick={() => showAward(a)}>
                Reveal
              </button>
            ) : (
              prize.duration !== "Rest of round" &&
              !a.used &&
              !readonly &&
              !["thats-good", "pick-2", "no-thanks"].includes(prize.id) && (
                <button className="text-link" onClick={() => use(a)}>
                  Use
                </button>
              )
            )}
          </div>
        );
      })}
      <p className="field-help">
        Round-long powers stay active. “That’s Good” is reveal-only until its
        rule is agreed.
      </p>
    </div>
  );
}
function matchResult(r: Round) {
  const p = totals(r)[0];
  const complete = Array.from({ length: 18 }, (_, h) => holeReady(r, h)).filter(
    Boolean,
  ).length;
  return p.value === 0
    ? "All square"
    : r.status === "complete"
      ? `${p.name} wins by ${p.value} hole${p.value === 1 ? "" : "s"}`
      : `${p.name} ${p.value} up · ${18 - complete} to play`;
}
function Standings({ round: r, back }: { round: Round; back: () => void }) {
  const rows = totals(r);
  const finished = r.status === "complete";
  const leader = rows[0];
  const tied = rows.filter((p) => p.value === leader.value);
  const team = r.teamMode === "combined" || r.teamMode === "best-ball";
  return (
    <div className="standings-wrap">
      <TrophyArt />
      <div className="center-heading">
        <span className="eyebrow">
          {finished ? "ONE FOR THE SCOREBOOK" : "EVERY SHOT TELLS A STORY"}
        </span>
        <h1>{finished ? "That’s a good round." : "The leaderboard"}</h1>
        <p>
          {scoringLabel(r)} ·{" "}
          {finished
            ? "18 holes complete"
            : `${Array.from({ length: 18 }, (_, h) => holeReady(r, h)).filter(Boolean).length} holes complete`}
        </p>
        {finished && (
          <div className="winner-pill">
            {team
              ? `${teamTotals(r)[0].name} ${teamTotals(r)[0].value === teamTotals(r)[1].value ? "& Team " + (teamTotals(r)[0].name === "Team A" ? "B" : "A") + " share the win" : "wins"}`
              : r.format === "Matchplay"
                ? matchResult(r)
                : `${tied.map((p) => p.name).join(" & ")} ${tied.length > 1 ? "share the win" : "takes the honours"}`}
          </div>
        )}
      </div>
      <div className="panel standings-panel">
        {team && (
          <>
            <h3>Team standings · {r.teamMode}</h3>
            {teamTotals(r).map((t, i) => (
              <div
                className={`leader-row team-${t.name === "Team A" ? "A" : "B"}`}
                key={t.name}
              >
                <span>{i + 1}</span>
                <strong>{t.name}</strong>
                <b>
                  {r.format === "Strokeplay" && r.game !== "Sixes"
                    ? signed(t.value)
                    : t.value}
                  <small>
                    {r.format === "Stableford" ? "points" : "net to par"} ·{" "}
                    {t.played} holes
                  </small>
                </b>
              </div>
            ))}
            <h3 className="spaced">Individual contributions</h3>
          </>
        )}
        {rows.map((p, i) => (
          <div
            className={`leader-row ${i === 0 ? "leader" : ""} ${playerTeam(r, p) ? `team-${playerTeam(r, p)}` : ""}`}
            key={p.id}
          >
            <span className="rank">
              {rows.findIndex((x) => x.value === p.value) + 1}
            </span>
            <Avatar
              name={p.name}
              avatarId={p.avatarId}
              playerId={p.id}
              i={r.players.findIndex((x) => x.id === p.id)}
            />
            <div>
              <strong>{p.name}</strong>
              {p.members && <small>{p.members.join(" + ")}</small>}
              {playerTeam(r, p) && (
                <span className={`team-badge team-${playerTeam(r, p)}`}>
                  Team {playerTeam(r, p)}
                </span>
              )}
              <small>
                {p.played} holes · {playerTee(r, p).name} ·{" "}
                {r.handicapNote.startsWith("Scratch")
                  ? "Scratch"
                  : `PH ${p.ph}`}
              </small>
              {r.game === "Wayneball" && (
                <small>
                  {r.scores[p.id].reduce<number>(
                    (s, v, h) =>
                      s +
                      (points(
                        v,
                        playerTee(r, p).holes[h].par,
                        received(r, p, h),
                      ) || 0),
                    0,
                  )}{" "}
                  normal Stableford pts
                </small>
              )}
            </div>
            <b>
              {r.format === "Strokeplay" && r.game !== "Sixes"
                ? signed(p.value)
                : r.format === "Matchplay"
                  ? p.value > 0
                    ? `${p.value} up`
                    : p.value === 0
                      ? "AS"
                      : `${-p.value} down`
                  : p.value}
              <small>
                {r.game === "Sixes"
                  ? "Sixes pts"
                  : r.game === "Wayneball"
                    ? "Wayneball pts"
                    : r.format === "Stableford"
                      ? "points"
                      : r.format === "Strokeplay"
                        ? "net to par"
                        : ""}
              </small>
            </b>
          </div>
        ))}
        {!finished && (
          <p className="field-help">
            {r.game === "Sixes"
              ? "Sixes points use completed holes only. Each completed hole shares six points."
              : "Live totals use entered scores. Compare completed holes before deciding the winner."}
          </p>
        )}
        <button className="primary" onClick={back}>
          {finished ? "View the holes" : "Back to the round"}
          <Flag size={18} />
        </button>
      </div>
    </div>
  );
}
function Scorecard({
  round: r,
  edit,
}: {
  round: Round;
  edit: (h: number) => void;
}) {
  const mixed = teeSummary(r) === "Mixed tees";
  return (
    <div className="panel scorecard-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">THE FULL PICTURE</span>
          <h2>Your scorecard</h2>
        </div>
        <span className="pill">
          {mixed ? "Mixed tees" : `Par ${teePar(r.tee)}`}
        </span>
      </div>
      <p className="field-help">
        {r.game === "Sixes"
          ? "Gross strokes and Sixes points shown. Points settle after all three scores; — = unentered."
          : "Gross strokes shown. P/U = pickup (0 pts); C = conceded; — = unentered."}{" "}
        Tap a hole to {r.status === "complete" ? "view" : "edit"}.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Hole</th>
              {!mixed && <th>Par / SI</th>}
              {r.players.map((p) => (
                <th
                  key={p.id}
                  className={playerTeam(r, p) ? `team-${playerTeam(r, p)}` : ""}
                >
                  {p.name}
                  {playerTeam(r, p) && <small>Team {playerTeam(r, p)}</small>}
                  <small>{playerTee(r, p).name}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.tee.holes.map((hole, h) => (
              <React.Fragment key={h}>
                <tr className={h === r.hole ? "current-row" : ""}>
                  <td>
                    <button className="hole-link" onClick={() => edit(h)}>
                      {h + 1}
                    </button>
                  </td>
                  {!mixed && (
                    <td>
                      {hole.par}
                      <small>SI {hole.si}</small>
                    </td>
                  )}
                  {r.players.map((p) => {
                    const s = r.scores[p.id][h],
                      playerHole = playerTee(r, p).holes[h];
                    return (
                      <td
                        className={s === null ? "blank-score" : ""}
                        key={p.id}
                      >
                        <strong>
                          {s === null
                            ? "—"
                            : s === "pickup"
                              ? "P/U"
                              : s === "conceded"
                                ? "C"
                                : s}
                        </strong>
                        <small>
                          {r.game === "Sixes"
                            ? `${sixesPoints(r, p, h) ?? "—"} pts`
                            : r.format === "Stableford"
                              ? r.game === "Wayneball"
                                ? `${r.wayne[h] && s !== null ? waynePoints(r, p, h) : "—"} pts${wayneSolo(r, p, h) ? " · ×2" : ""}`
                                : `${points(s, playerHole.par, received(r, p, h)) ?? "—"} pts`
                              : `${received(r, p, h)} shots`}
                        </small>
                        {mixed && (
                          <>
                            <small>
                              Par {playerHole.par} · SI {playerHole.si}
                            </small>
                            <small>{playerHole.yards} yds</small>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
                {(h === 8 || h === 17) && (
                  <tr className="subtotal">
                    <td>{h === 8 ? "OUT" : "IN"}</td>
                    {!mixed && (
                      <td>
                        {r.tee.holes
                          .slice(h === 8 ? 0 : 9, h + 1)
                          .reduce((s, x) => s + x.par, 0)}
                      </td>
                    )}
                    {r.players.map((p) => {
                      const slice = r.scores[p.id].slice(
                        h === 8 ? 0 : 9,
                        h + 1,
                      );
                      return (
                        <td key={p.id}>
                          {slice.every((s) => typeof s === "number")
                            ? slice.reduce<number>(
                                (s, x) => s + (typeof x === "number" ? x : 0),
                                0,
                              )
                            : "—"}
                          <small>
                            Par{" "}
                            {playerTee(r, p)
                              .holes.slice(h === 8 ? 0 : 9, h + 1)
                              .reduce((sum, x) => sum + x.par, 0)}
                          </small>
                        </td>
                      );
                    })}
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function RoundList({
  rounds,
  open,
}: {
  rounds: Round[];
  open: (r: Round) => void;
}) {
  return (
    <div className="round-list">
      {rounds.map((r) => (
        <button className="history-row" key={r.id} onClick={() => open(r)}>
          <span className="round-icon">
            {r.status === "complete" ? <Check /> : <Flag />}
          </span>
          <span>
            <strong>{r.course.replace(" Golf Club", "")}</strong>
            <small>
              {new Date(r.created).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              · {r.game === "Sixes" ? "Sixes" : `${r.format} · ${r.game}`}
            </small>
            <small>
              {r.players.map((p) => p.name).join(", ")} · {teeSummary(r)}
              {r.handicapNote.startsWith("House") ? " · agreed handicaps" : ""}
            </small>
          </span>
          <span className={`history-status ${r.status}`}>
            {r.status === "complete"
              ? "Finished"
              : r.status === "abandoned"
                ? "Abandoned"
                : `Resume · H${r.hole + 1}`}
          </span>
          <ChevronRight size={18} />
        </button>
      ))}
    </div>
  );
}
function SettingsPage({
  data,
  save,
  notify,
}: {
  data: Store;
  save: (d: Store) => boolean;
  notify: (s: string) => void;
}) {
  const [editing, setEditing] = useState<Player | null>(null),
    [courseEdit, setCourseEdit] = useState<Course | null>(null),
    [teeIndex, setTeeIndex] = useState(0),
    [importError, setImportError] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState<{
    id: string;
    data: string;
  } | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const photoRequest = React.useRef(0);
  React.useEffect(() => {
    photoRequest.current++;
    setPendingPhoto(null);
    setPhotoError("");
    setPhotoLoading(false);
    return () => {
      photoRequest.current++;
    };
  }, [editing?.id]);
  async function choosePhoto(file: File) {
    if (!editing) return;
    const request = ++photoRequest.current,
      id = editing.id;
    setPhotoLoading(true);
    setPhotoError("");
    try {
      const data = await preparePhoto(file);
      if (request !== photoRequest.current) return;
      const photoId = uid();
      setPendingPhoto({ id: photoId, data });
      setEditing((current) =>
        current?.id === id ? { ...current, avatarId: photoId } : current,
      );
    } catch (error) {
      if (request === photoRequest.current)
        setPhotoError(
          error instanceof Error ? error.message : "Could not open this photo.",
        );
    } finally {
      if (request === photoRequest.current) setPhotoLoading(false);
    }
  }
  async function importFile(file: File | undefined, kind: "backup" | "course") {
    if (!file) return;
    try {
      const parsed = migrateBattleTiers(JSON.parse(await file.text()));
      if (kind === "backup") {
        if (!validateStore(parsed)) throw Error("Not a valid FLOG backup.");
        if (
          confirm(
            "Replace all players, courses and rounds on this device with this backup?",
          )
        ) {
          loaded.error = "";
          if (!save(applyCourseUpdates(parsed)))
            throw Error(
              "This backup could not be saved. Check available browser storage before trying again.",
            );
          notify("Backup restored. Your rounds are ready.");
        }
      } else {
        const courses = Array.isArray(parsed) ? parsed : [parsed];
        if (
          !courses.length ||
          courses.some(
            (c: Course) =>
              !c.id ||
              !c.name ||
              !Array.isArray(c.tees) ||
              !c.tees.length ||
              !c.tees.every(validTee),
          )
        )
          throw Error(
            "Course must have a name, ID and tees with 18 valid holes, unique stroke indexes and valid ratings.",
          );
        const next = [...data.courses];
        courses.forEach((c: Course) => {
          const i = next.findIndex((x) => x.id === c.id);
          if (i >= 0) next[i] = c;
          else next.push(c);
        });
        save({ ...data, courses: next });
        notify("Courses imported. Existing rounds keep their snapshots.");
      }
      setImportError("");
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Could not read file.");
    }
  }
  function savePlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (
      !editing.name.trim() ||
      !Number.isFinite(editing.hi) ||
      editing.hi < -10 ||
      editing.hi > 54
    )
      return;
    const saved = save(
      compactPhotos({
        ...data,
        ...(pendingPhoto && pendingPhoto.id === editing.avatarId
          ? { photos: { ...data.photos, [pendingPhoto.id]: pendingPhoto.data } }
          : {}),
        players: data.players.some((p) => p.id === editing.id)
          ? data.players.map((p) =>
              p.id === editing.id
                ? { ...editing, name: editing.name.trim() }
                : p,
            )
          : [...data.players, { ...editing, name: editing.name.trim() }],
      }),
    );
    if (!saved) {
      setPhotoError(
        "Could not save on this device. Storage may be full; remove the photo or export a backup to free space.",
      );
      return;
    }
    setEditing(null);
    notify("Player saved. Past rounds keep their original details.");
  }
  function teeUpdate(patch: Partial<Tee>) {
    if (!courseEdit) return;
    setCourseEdit({
      ...courseEdit,
      tees: courseEdit.tees.map((t, i) =>
        i === teeIndex ? { ...t, ...patch } : t,
      ),
    });
  }
  return (
    <>
      <PageTitle
        eyebrow="MAKE YOURSELF AT HOME"
        title="The clubhouse settings"
        text="Your people, your courses, your way of playing."
      />
      <div className="settings-grid">
        <section className="panel">
          <div className="section-heading">
            <h2>
              <Users size={22} /> Players
            </h2>
            <button
              className="secondary compact"
              onClick={() => setEditing({ id: uid(), name: "", hi: 0 })}
            >
              <Plus size={17} />
              Add
            </button>
          </div>
          {data.players.map((p, i) => (
            <div className="manage-row" key={p.id}>
              <Avatar
                name={p.name}
                i={i}
                avatarId={p.avatarId}
                playerId={p.id}
              />
              <div>
                <strong>{p.name}</strong>
                <small>Handicap index {p.hi.toFixed(1)}</small>
              </div>
              <button
                className="text-link"
                onClick={() => setEditing({ ...p })}
              >
                Edit
              </button>
            </div>
          ))}
          <p className="field-help">
            Player IDs stay the same when you rename someone. Your scorebook
            stays intact.
          </p>
        </section>
        <section className="panel">
          <div className="section-heading">
            <h2>
              <Flag size={22} /> Courses
            </h2>
            <button
              className="secondary compact"
              onClick={() => {
                setTeeIndex(0);
                setCourseEdit({
                  id: uid(),
                  name: "New course",
                  tees: [
                    {
                      id: uid(),
                      name: "Yellow",
                      category: "Men",
                      holes: Array.from({ length: 18 }, (_, i) => ({
                        par: 4,
                        si: i + 1,
                        yards: 0,
                      })),
                      rating: null,
                      slope: null,
                      verified: false,
                      source:
                        "Draft course. Replace every placeholder hole before playing.",
                    },
                  ],
                });
              }}
            >
              <Plus size={17} />
              Add
            </button>
          </div>
          {data.courses.map((c) => (
            <div className="manage-row" key={c.id}>
              <span className="round-icon">
                <Flag size={20} />
              </span>
              <div>
                <strong>{c.name}</strong>
                <small>{c.tees.map((t) => t.name).join(" · ")} tees</small>
              </div>
              <button
                className="text-link"
                onClick={() => {
                  setTeeIndex(0);
                  setCourseEdit(structuredClone(c));
                }}
              >
                Edit
              </button>
            </div>
          ))}
          <div className="file-actions">
            <button
              className="secondary"
              onClick={() => download(data.courses, "flog-courses.json")}
            >
              <Download size={17} />
              Export courses
            </button>
            <label className="secondary file-label">
              <Upload size={17} />
              Import courses
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => {
                  importFile(e.target.files?.[0], "course");
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="field-help">
            Course JSON contains tee-specific pars, stroke indexes, yards,
            rating categories and rating provenance.
          </p>
        </section>
        <section className="panel">
          <h2>
            <ShieldCheck size={23} /> Keep a copy
          </h2>
          <p>
            Your data lives in this browser on this device. Export a backup
            before clearing site data or changing phones.
          </p>
          <div className="file-actions">
            <button
              className="primary"
              onClick={() => download(data, "flog-backup.json")}
            >
              <Download size={18} />
              Export backup
            </button>
            <label className="secondary file-label">
              <Upload size={17} />
              Restore backup
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => {
                  importFile(e.target.files?.[0], "backup");
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {importError && (
            <p className="validation" role="alert">
              {importError}
            </p>
          )}
        </section>
        <section className="panel">
          <span className="eyebrow">PROTOTYPE · V0.1</span>
          <h2>Ready for the first tee</h2>
          <p>
            Classic individual and team scoring, shared scramble scores, One
            Club draws, Wayneball choices, Sixes points and a Battle Golf
            house-rule demo.
          </p>
          <p>
            One Club uses a fixed prototype bag with no putter exception. Battle
            Golf effect timing and Tee Up still need final house rules. Handicap
            submission is outside this prototype.
          </p>
          <details className="rules-note">
            <summary>Course sources & verification</summary>
            <p>
              Hennerton hole data was checked against the club scorecard on 27
              November 2026. Hole 18 is corrected to par 5 on White and Yellow
              per the group’s correction. The group confirmed Yellow 62.3/104,
              White 63.2/106 and Red 64.1/109 on 27 November 2026.
            </p>
            <p>
              <a
                href="https://www.hennertongolfclub.co.uk/course/scorecard/"
                target="_blank"
                rel="noreferrer"
              >
                Club scorecard ↗
              </a>
            </p>
            <p>
              <a
                href="https://www.hennertongolfclub.co.uk/course/course-handicap-tables/"
                target="_blank"
                rel="noreferrer"
              >
                Club handicap tables ↗
              </a>
            </p>
            <p>
              <a
                href="https://www.randa.org/en/roh/appendices/appendix-c"
                target="_blank"
                rel="noreferrer"
              >
                R&amp;A handicap allowances ↗
              </a>
            </p>
          </details>
        </section>
      </div>
      {editing && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={savePlayer}>
            <div className="section-heading">
              <h2>
                {data.players.some((p) => p.id === editing.id)
                  ? "Edit player"
                  : "A new face"}
              </h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Close player editor"
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
            </div>
            <div className="player-photo-editor">
              <Avatar
                name={editing.name}
                avatarId={editing.avatarId}
                photo={
                  pendingPhoto && pendingPhoto.id === editing.avatarId
                    ? pendingPhoto.data
                    : undefined
                }
              />
              <div>
                <label className="secondary photo-picker">
                  {photoLoading
                    ? "Preparing photo…"
                    : editing.avatarId
                      ? "Change photo"
                      : "Add photo"}
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    aria-label="Player photo"
                    disabled={photoLoading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void choosePhoto(file);
                    }}
                  />
                </label>
                {editing.avatarId && (
                  <button
                    type="button"
                    className="text-link"
                    disabled={photoLoading}
                    onClick={() => {
                      setEditing({ ...editing, avatarId: undefined });
                      setPendingPhoto(null);
                      setPhotoError("");
                    }}
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
            <p className="field-help">
              Photos are cropped to a small square and stay on this device. Your
              backup export includes them.
            </p>
            {photoError && (
              <p className="validation" role="alert">
                {photoError}
              </p>
            )}
            <label>
              Name
              <input
                autoFocus
                required
                maxLength={30}
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
            </label>
            <label>
              Handicap Index
              <input
                required
                type="number"
                step="0.1"
                min="-10"
                max="54"
                value={editing.hi}
                onChange={(e) =>
                  setEditing({ ...editing, hi: Number(e.target.value) })
                }
              />
            </label>
            <p className="field-help">
              Use a negative number for a plus handicap, e.g. −2.4.
            </p>
            <button className="primary" type="submit" disabled={photoLoading}>
              Save player <Check size={18} />
            </button>
          </form>
        </div>
      )}
      {courseEdit && (
        <div className="modal-backdrop">
          <div className="modal course-editor">
            <div className="section-heading">
              <h2>Edit course</h2>
              <button
                className="icon-button"
                aria-label="Close course editor"
                onClick={() => setCourseEdit(null)}
              >
                <X />
              </button>
            </div>
            <label>
              Course name
              <input
                value={courseEdit.name}
                maxLength={60}
                onChange={(e) =>
                  setCourseEdit({ ...courseEdit, name: e.target.value })
                }
              />
            </label>
            <div className="file-actions">
              {courseEdit.tees.map((t, i) => (
                <button
                  key={t.id}
                  className={`secondary ${teeIndex === i ? "selected" : ""}`}
                  onClick={() => setTeeIndex(i)}
                >
                  {t.name}
                </button>
              ))}
              <button
                className="secondary"
                onClick={() => {
                  setCourseEdit({
                    ...courseEdit,
                    tees: [
                      ...courseEdit.tees,
                      {
                        ...structuredClone(courseEdit.tees[teeIndex]),
                        id: uid(),
                        name: "New tee",
                        rating: null,
                        slope: null,
                        verified: false,
                      },
                    ],
                  });
                  setTeeIndex(courseEdit.tees.length);
                }}
              >
                <Plus size={17} />
                Tee
              </button>
            </div>
            <div className="form-pair">
              <label>
                Tee name
                <input
                  value={courseEdit.tees[teeIndex].name}
                  onChange={(e) => teeUpdate({ name: e.target.value })}
                />
              </label>
            </div>
            <div className="form-pair">
              <label>
                Course rating
                <input
                  type="number"
                  step="0.1"
                  min="41"
                  max="89"
                  placeholder="Unverified"
                  value={courseEdit.tees[teeIndex].rating ?? ""}
                  onChange={(e) =>
                    teeUpdate({
                      rating:
                        e.target.value === "" ? null : Number(e.target.value),
                      verified: false,
                    })
                  }
                />
              </label>
              <label>
                Slope
                <input
                  type="number"
                  min="55"
                  max="155"
                  placeholder="Unverified"
                  value={courseEdit.tees[teeIndex].slope ?? ""}
                  onChange={(e) =>
                    teeUpdate({
                      slope:
                        e.target.value === "" ? null : Number(e.target.value),
                      verified: false,
                    })
                  }
                />
              </label>
            </div>
            <label>
              Source / notes
              <textarea
                value={teeSource(courseEdit.tees[teeIndex])}
                onChange={(e) => teeUpdate({ source: e.target.value })}
              />
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={courseEdit.tees[teeIndex].verified}
                disabled={
                  courseEdit.tees[teeIndex].rating === null ||
                  courseEdit.tees[teeIndex].slope === null
                }
                onChange={(e) => teeUpdate({ verified: e.target.checked })}
              />
              I verified these ratings apply to these tees and this exact
              layout.
            </label>
            <div className="table-scroll">
              <table className="holes-editor">
                <thead>
                  <tr>
                    <th>Hole</th>
                    <th>Par</th>
                    <th>SI</th>
                    <th>Yards</th>
                  </tr>
                </thead>
                <tbody>
                  {courseEdit.tees[teeIndex].holes.map((h, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      {(["par", "si", "yards"] as const).map((k) => (
                        <td key={k}>
                          <input
                            aria-label={`Hole ${i + 1} ${k}`}
                            type="number"
                            min={k === "par" ? 3 : 1}
                            max={k === "par" ? 6 : k === "si" ? 18 : 800}
                            value={h[k]}
                            onChange={(e) =>
                              teeUpdate({
                                holes: courseEdit.tees[teeIndex].holes.map(
                                  (x, j) =>
                                    i === j
                                      ? { ...x, [k]: Number(e.target.value) }
                                      : x,
                                ),
                                verified: false,
                              })
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="field-help">
              All 18 stroke indexes must be unique. Changing hole data clears
              rating verification.
            </p>
            <button
              className="primary"
              disabled={
                !courseEdit.name.trim() ||
                courseEdit.tees.some(
                  (t) =>
                    !validTee(t) ||
                    !t.name.trim() ||
                    !t.category.trim() ||
                    (t.verified &&
                      (!t.source.trim() ||
                        t.rating === null ||
                        t.slope === null)),
                )
              }
              onClick={() => {
                save({
                  ...data,
                  courses: data.courses.some((c) => c.id === courseEdit.id)
                    ? data.courses.map((c) =>
                        c.id === courseEdit.id ? courseEdit : c,
                      )
                    : [...data.courses, courseEdit],
                });
                setCourseEdit(null);
                notify(
                  "Course saved on this device. Export courses to share your edits.",
                );
              }}
            >
              Save course <Check size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function UsePowerUpDialog({
  round,
  award,
  close,
  apply,
}: {
  round: Round;
  award: Award;
  close: () => void;
  apply: (target?: string, options?: PowerUseOptions) => void;
}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const prize = prizeForAward(award),
    owner = round.players.find((p) => p.id === award.player)!;
  const [target, setTarget] = useState("");
  const [selectedAward, setSelectedAward] = useState("");
  const [selectedPrize, setSelectedPrize] = useState("");
  const [club, setClub] = useState("");
  const [blocking, setBlocking] = useState(false);
  const defence = round.awards.find(
    (a) =>
      a.player === target &&
      usableAward(a) &&
      prizeForAward(a).id === "no-thanks",
  );
  const available = stealableAwards(round, award).filter(
    (a) => a.player === target,
  );
  const chosen = eligiblePowerUps(award.player, round.awards).find(
    (p) => p.id === selectedPrize,
  );
  React.useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const eligible = round.players.filter(
    (p) => prize.target === "tee-shot" || p.id !== award.player,
  );
  return (
    <dialog
      ref={dialog}
      className="modal use-power-up-dialog"
      aria-labelledby="use-prize-title"
      aria-describedby="use-prize-rule"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="section-heading">
        <span className={`tier-pill ${prize.tier}`}>
          ✦ {prize.tier} · {prize.duration}
        </span>
        <button
          className="icon-button"
          aria-label="Close power-up"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="use-prize-title">{prize.name}</h2>
      <p className="power-up-owner">
        {owner.name} · Hole {round.hole + 1}
      </p>
      <p id="use-prize-rule">{prize.rule}</p>
      {prize.target && (
        <label>
          {prize.target === "tee-shot"
            ? "Whose tee-shot position?"
            : "Choose another player"}
          <select
            autoFocus
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setSelectedAward("");
              setBlocking(false);
            }}
          >
            <option value="" disabled>
              Choose a player
            </option>
            {eligible.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {prize.target === "tee-shot" ? "’s tee shot" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      {prize.id === "ill-take-that" && target && (
        <label>
          Power-up to steal
          <select
            value={selectedAward}
            onChange={(e) => setSelectedAward(e.target.value)}
          >
            <option value="">Choose a power-up</option>
            {available.map((a) => (
              <option value={a.id} key={a.id}>
                {prizeForAward(a).name} · {prizeForAward(a).tier}
              </option>
            ))}
          </select>
          {!available.length && (
            <small>No eligible power-ups held by this player.</small>
          )}
        </label>
      )}
      {prize.id === "you-decide" && (
        <>
          <label>
            Choose your power-up
            <select
              value={selectedPrize}
              onChange={(e) => setSelectedPrize(e.target.value)}
            >
              <option value="">Choose a power-up</option>
              {eligiblePowerUps(award.player, round.awards).map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.tier}
                </option>
              ))}
            </select>
          </label>
          {chosen && (
            <div className={`chosen-power ${chosen.tier}`}>
              <PowerUpImage prize={chosen} />
              <p>
                <strong>{chosen.name}</strong>
                <br />
                {chosen.rule}
              </p>
            </div>
          )}
        </>
      )}
      {prize.id === "im-the-caddy" && (
        <label>
          Club for their next shot
          <select value={club} onChange={(e) => setClub(e.target.value)}>
            <option value="">Choose a club</option>
            {clubs.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      {defence && prize.target === "opponent" && (
        <label className="check-label block-option">
          <input
            type="checkbox"
            checked={blocking}
            onChange={(e) => setBlocking(e.target.checked)}
          />
          {round.players.find((p) => p.id === target)?.name} uses No thanks to
          block this power-up
        </label>
      )}
      {blocking && (
        <p className="field-help">
          Both one-use powers will be spent. The targeted effect will not
          happen.
        </p>
      )}
      <p className="field-help">
        Mark this power-up as used when you play it. Enter your resulting gross
        score as usual.
      </p>
      <button
        className="primary"
        disabled={
          (!!prize.target && !target) ||
          (!blocking &&
            ((prize.id === "ill-take-that" && !selectedAward) ||
              (prize.id === "you-decide" && !selectedPrize) ||
              (prize.id === "im-the-caddy" && !club)))
        }
        onClick={() =>
          apply(target || undefined, {
            selectedAward,
            selectedPrize,
            club,
            ...(blocking ? { blockAward: defence!.id } : {}),
          })
        }
      >
        Use power-up <Check size={18} />
      </button>
      <button className="quiet" onClick={close}>
        Keep in the bag
      </button>
    </dialog>
  );
}
function Reveal({
  award,
  close,
  round,
}: {
  award: Award;
  close: (replaceId?: string) => void;
  round?: Round;
}) {
  const [spinning, setSpinning] = useState(true);
  const [choosing, setChoosing] = useState(false);
  React.useEffect(() => {
    const timer = setTimeout(
      () => setSpinning(false),
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 100
        : WHEEL_SPIN_MS,
    );
    return () => clearTimeout(timer);
  }, []);
  const p = prizeForAward(award);
  return (
    <div className="modal-backdrop reveal-backdrop">
      <div
        className="modal reveal-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Battle Golf prize reveal"
      >
        <span className="eyebrow">A LITTLE HELP. A LITTLE HAVOC.</span>
        <h2>
          {choosing
            ? "Make room for a lucky break."
            : spinning
              ? "Round and round…"
              : "Your lucky break."}
        </h2>
        {choosing ? (
          <div className={`chosen-power ${p.tier}`}>
            <PowerUpImage prize={p} />
            <strong>{p.name}</strong>
          </div>
        ) : (
          <PrizeWheel award={award} spinning={spinning} />
        )}
        <div className="prize-result" aria-live="polite">
          {spinning ? (
            <>
              <p>Watch the pointer. A little luck is on its way.</p>
            </>
          ) : (
            <>
              <p className="sr-only">
                {p.name} · {p.tier} · {p.duration}
              </p>
              <p>{p.rule}</p>
            </>
          )}
        </div>
        {choosing && round ? (
          <section className="replace-power-panel">
            <p>
              Your bag holds {POWER_UP_LIMIT} power-ups. Replace one below, or
              throw away the new prize.
            </p>
            {inventoryGroups(
              round.awards.filter((a) => a.player === award.player && !a.used),
            ).map((group) => {
              const held = group[0],
                power = prizeForAward(held);
              return (
                <button
                  className="replace-power secondary"
                  aria-label={`Replace ${power.name}${group.length > 1 ? ` (one of ${group.length})` : ""}`}
                  key={held.id}
                  onClick={() => close(held.id)}
                >
                  <span className={`prize-symbol ${power.tier}`}>
                    <PowerUpImage prize={power} />
                    {group.length > 1 && (
                      <b className="power-count">×{group.length}</b>
                    )}
                  </span>
                  <span>
                    Replace {power.name}
                    {group.length > 1 ? ` (one of ${group.length})` : ""}
                  </span>
                </button>
              );
            })}
            <button className="primary" onClick={() => close()}>
              Throw away new power-up
            </button>
          </section>
        ) : (
          <button
            className="primary"
            onClick={
              spinning
                ? () => setSpinning(false)
                : award.pendingChoice
                  ? () => setChoosing(true)
                  : () => close()
            }
          >
            {spinning
              ? "Reveal now"
              : award.pendingChoice
                ? "Choose what to keep"
                : p.duration === "Rest of round"
                  ? "Active for the round"
                  : "Lovely. In the bag."}
            <Sparkles size={18} />
          </button>
        )}
        <small>
          {award.pendingChoice
            ? "Saved prize. Keep or discard before starting the hole."
            : p.duration === "Rest of round"
              ? "Activates on award. Base scoring handicap stays fixed."
              : "A saved award. Refreshing never rerolls this prize."}
        </small>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
