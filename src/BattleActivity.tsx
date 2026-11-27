import { useState } from "react";
import {
  History,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Flag,
  ArrowUpRight,
} from "lucide-react";
import { type Round, type BattleEvent } from "./model";
import { PowerUpImage } from "./PrizeWheel";
const icons = {
  round: Flag,
  spin: Sparkles,
  award: Sparkles,
  use: ArrowUpRight,
  block: ShieldCheck,
  reflect: RotateCcw,
  steal: ArrowUpRight,
  bag: History,
  hole: Flag,
};
function Moment({ event }: { event: BattleEvent }) {
  const Icon = icons[event.kind];
  return (
    <li className={`activity-moment activity-${event.kind}`}>
      <span className={`activity-art ${event.powerUp?.tier ?? ""}`}>
        {event.powerUp ? (
          <PowerUpImage prize={event.powerUp} />
        ) : (
          <Icon size={22} aria-hidden="true" />
        )}
      </span>
      <div className="activity-copy">
        <div className="activity-meta">
          <span>Hole {event.hole + 1}</span>
          <time dateTime={event.at} title={new Date(event.at).toLocaleString()}>
            {new Date(event.at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
        </div>
        <h3>{event.description}</h3>
        {event.detail && <p>{event.detail}</p>}
      </div>
    </li>
  );
}
export function BattleActivity({ round }: { round: Round }) {
  const [hole, setHole] = useState("all");
  const activity = round.activity ?? [];
  const holes = [...new Set(activity.map((e) => e.hole))].sort((a, b) => a - b);
  const visible = activity
    .filter((e) => hole === "all" || e.hole === Number(hole))
    .slice()
    .reverse();
  return (
    <section className="panel battle-activity" aria-labelledby="activity-title">
      <div className="activity-heading">
        <div>
          <span className="eyebrow">THE ROUND, AS IT HAPPENED</span>
          <h2 id="activity-title">Round activity</h2>
          <p>Big plays. Lucky spins. Settled debates.</p>
        </div>
        <span className="activity-heading-icon">
          <History size={27} aria-hidden="true" />
        </span>
      </div>
      {activity.length > 0 ? (
        <>
          <div className="activity-controls">
            <label>
              Show activity
              <select value={hole} onChange={(e) => setHole(e.target.value)}>
                <option value="all">All holes</option>
                {holes.map((h) => (
                  <option key={h} value={h}>
                    Hole {h + 1}
                  </option>
                ))}
              </select>
            </label>
            <span>
              {visible.length} {visible.length === 1 ? "moment" : "moments"}
              <small>Newest first</small>
            </span>
          </div>
          <ol className="activity-timeline" aria-label="Battle Golf activity">
            {visible.map((event) => (
              <Moment key={event.id} event={event} />
            ))}
          </ol>
        </>
      ) : (
        <div className="activity-empty">
          <Sparkles size={32} aria-hidden="true" />
          <h3>The story starts here.</h3>
          <p>
            Spins, power-ups and hole results will appear as you play. Earlier
            actions in this round weren’t recorded.
          </p>
        </div>
      )}
    </section>
  );
}
