import React, { useEffect, useState } from "react";
import { type Award, type PowerUp, prizes, prizeForAward } from "./model";
import { tierShares, percent, oddsLabel, tiers } from "./battleOdds";
import {
  WHEEL_SPIN_MS,
  wheelPrizes,
  wheelLanding,
  wheelIndex,
  wheelSegments,
  wheelOdds,
  type WheelSegment,
} from "./wheel";
function artUrl(p: PowerUp) {
  return `${import.meta.env.BASE_URL}${p.image ?? prizes.find((x) => x.id === p.id)?.image ?? "power-ups/mystery.svg"}`;
}
export function PowerUpImage({
  prize,
  className = "",
}: {
  prize: PowerUp;
  className?: string;
}) {
  return (
    <img
      className={`power-up-image ${className}`}
      src={artUrl(prize)}
      alt=""
      width="96"
      height="96"
      draggable={false}
    />
  );
}
function labelLines(name: string) {
  const lines: string[] = [];
  let line = "";
  for (const word of name.split(" ")) {
    if (line && (line + " " + word).length > 12) {
      lines.push(line);
      line = word;
    } else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines;
}
function sector(segment: WheelSegment) {
  const a = (segment.start * Math.PI) / 180,
    b = (segment.end * Math.PI) / 180,
    r = 165;
  return `M180 180 L${180 + r * Math.sin(a)} ${180 - r * Math.cos(a)} A${r} ${r} 0 ${segment.end - segment.start > 180 ? 1 : 0} 1 ${180 + r * Math.sin(b)} ${180 - r * Math.cos(b)} Z`;
}
export function PrizeWheel({
  award,
  spinning,
  pool = prizes,
}: {
  award: Award | null;
  spinning: boolean;
  pool?: readonly PowerUp[];
}) {
  const items = wheelPrizes(award, pool);
  const odds = wheelOdds(award),
    segments = wheelSegments(items, odds),
    shares = tierShares(items, odds);
  const winner = award
    ? items.findIndex((p) => p.id === prizeForAward(award).id)
    : 0;
  const landing = wheelLanding(winner, segments);
  const [rotation, setRotation] = useState(spinning ? 0 : landing);
  useEffect(() => {
    if (!spinning || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRotation(landing);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / WHEEL_SPIN_MS);
      setRotation(landing * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    setRotation(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [spinning, landing, award?.id]);
  // A skipped reveal must render the saved landing immediately, before effects run.
  const displayRotation = spinning ? rotation : landing;
  const current = items[wheelIndex(displayRotation, segments)];
  const tierClass = current.tier.toLowerCase();
  return (
    <div
      className={`prize-wheel ${spinning ? "is-spinning" : "is-settled"}`}
      data-spinning={spinning}
      data-current-prize={current.id}
      data-rotation={displayRotation}
    >
      <div className="wheel-stage">
        <span className="wheel-spark left" aria-hidden="true">
          ✦
        </span>
        <span className="wheel-spark right" aria-hidden="true">
          ✧
        </span>
        <div className="wheel-pointer" aria-hidden="true">
          <svg viewBox="0 0 32 40">
            <path
              d="M3 5Q16-2 29 5L19 34Q16 42 13 34Z"
              fill="#34543c"
              stroke="#faf5df"
              strokeWidth="3"
            />
            <circle cx="16" cy="10" r="4" fill="#e8d397" />
          </svg>
        </div>
        <div className="wheel-rim">
          <svg
            className="wheel-disc"
            viewBox="0 0 360 360"
            role="img"
            aria-label={`Prize wheel with ${items.length} illustrated power-ups. ${oddsLabel(shares)}. Segment size matches chance. Basic is sage, Enhanced is blue and Legendary is gold.`}
          >
            <g
              className="wheel-rotor"
              style={{ transform: `rotate(${displayRotation}deg)` }}
            >
              {items.map((p, i) => {
                const segment = segments[i],
                  narrow = segment.end - segment.start < 20;
                const size = narrow
                  ? 18
                  : Math.min(
                      48,
                      (((segment.end - segment.start) * Math.PI) / 180) *
                        95 *
                        0.8,
                    );
                return (
                  <g
                    key={p.id}
                    className={`wheel-slice ${p.tier.toLowerCase()} ${!spinning && award && p.id === prizeForAward(award).id ? "is-winner" : ""}`}
                    data-prize-id={p.id}
                    data-chance={segment.chance}
                    data-tier={p.tier}
                    data-start={segment.start}
                    data-end={segment.end}
                  >
                    {items.length === 1 ? (
                      <circle cx="180" cy="180" r="165" />
                    ) : (
                      <path d={sector(segment)} />
                    )}
                    <g transform={`rotate(${segment.center} 180 180)`}>
                      <image
                        href={artUrl(p)}
                        x={180 - size / 2}
                        y={narrow ? 103 : 85 - size / 2}
                        width={size}
                        height={size}
                      />
                      {narrow ? (
                        <text
                          transform="translate(180 26) rotate(90)"
                          textAnchor="start"
                          textLength={Math.min(p.name.length * 5, 65)}
                          lengthAdjust="spacingAndGlyphs"
                        >
                          <tspan>{p.name}</tspan>
                        </text>
                      ) : (
                        <text
                          x="180"
                          y={37 - (labelLines(p.name).length - 1) * 5}
                          textAnchor="middle"
                        >
                          {labelLines(p.name).map((line, n) => (
                            <tspan key={n} x="180" dy={n === 0 ? 0 : 11}>
                              {line}
                            </tspan>
                          ))}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
            </g>
            <circle className="wheel-hub-ring" cx="180" cy="180" r="56" />
            <circle className="wheel-hub" cx="180" cy="180" r="50" />
          </svg>
          <div className="wheel-hub-art" aria-hidden="true">
            <PowerUpImage
              prize={
                award ? current : { ...current, image: "power-ups/mystery.svg" }
              }
            />
            <span>THE LUCKY LIE</span>
          </div>
        </div>
      </div>
      <div className="wheel-featured" aria-hidden="true">
        {!award ? (
          <>
            <span className="wheel-eyebrow">
              {items.length} POWER-UPS. A LITTLE LUCK.
            </span>
            <h3>One lucky spin.</h3>
          </>
        ) : (
          <>
            <span className={`wheel-tier ${tierClass}`}>
              ✦ {current.tier}
              {!spinning && award ? ` · ${current.duration}` : ""}
            </span>
            <h3>{current.name}</h3>
          </>
        )}
      </div>
      <ul className="sr-only">
        {items.map((p) => (
          <li key={p.id}>
            {p.name} · {p.tier}
          </li>
        ))}
      </ul>
      <div className="wheel-legend" aria-label="Tier odds">
        {tiers.map((t) => (
          <span className={t.toLowerCase()} key={t}>
            {t === "Basic" ? "●" : t === "Enhanced" ? "✦" : "✹"} {t}{" "}
            <b>{percent(shares[t])}</b>
          </span>
        ))}
      </div>
      <p className="wheel-odds-note">
        {award && !award.draw?.tierOdds
          ? "Saved prize · legacy wheel"
          : "Bigger segments mean a better chance."}
      </p>
    </div>
  );
}
