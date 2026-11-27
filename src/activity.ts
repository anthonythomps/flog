import {
  type Round,
  type BattleEvent,
  type PowerUp,
  battleName,
  battleRoster,
  battleOwner,
  battleSides,
  teamBattle,
  prizeForAward,
  spinKeys,
  uid,
} from "./model";

/** Append only committed changes; reading the log never reconstructs or reveals prizes. */
export function recordBattleActivity(
  previous: Round | undefined,
  next: Round,
  at = new Date().toISOString(),
): Round {
  if (next.game !== "Battle Golf") return next;
  const events = [...(previous?.activity ?? [])];
  const add = (
    kind: BattleEvent["kind"],
    description: string,
    detail?: string,
    powerUp?: PowerUp,
    hole = next.hole,
  ) => {
    events.push({
      id: uid(),
      at,
      hole,
      kind,
      description,
      ...(detail ? { detail } : {}),
      ...(powerUp ? { powerUp: structuredClone(powerUp) } : {}),
    });
  };
  const name = (id: string) => {
    const person = battleRoster(next).find((p) => p.id === id);
    return person
      ? `${person.name}${teamBattle(next) ? ` (${battleName(next, id)})` : ""}`
      : battleName(next, id);
  };
  if (!previous) {
    add(
      "round",
      teamBattle(next) ? "Team Battle Golf started" : "Battle Golf started",
      battleSides(next)
        .map((p) => p.name)
        .join(" · "),
    );
  } else if (previous.activity === undefined) {
    add(
      "round",
      "Activity tracking started",
      "Earlier actions in this round weren’t recorded.",
    );
  }
  const before = new Map(previous?.awards.map((a) => [a.id, a]) ?? []);
  const reactions = new Set(
    next.awards.flatMap((a) => [a.blockedBy, a.reflectedBy]).filter(Boolean),
  );
  const kept = next.awards.find(
    (a) => before.get(a.id)?.pendingChoice && !a.pendingChoice && !a.discarded,
  );
  const replaced = kept
    ? next.awards.find(
        (a) =>
          a.discarded &&
          before.has(a.id) &&
          !before.get(a.id)!.discarded &&
          a.id !== kept.id,
      )
    : undefined;
  for (const award of next.awards) {
    const old = before.get(award.id);
    const power = prizeForAward(award);
    const owner = battleName(next, award.earnedBy ?? award.player);
    if (!old && !award.key.startsWith("choice-")) {
      const reason = award.key.startsWith("loss-")
        ? `Loss spin from hole ${Number(award.key.slice(5)) + 1}.`
        : award.key.startsWith("scheduled-")
          ? "Bonus spin."
          : award.key.startsWith("bonus-")
            ? "Extra spin from Pick 2."
            : "Power-up spin.";
      add("spin", `${owner} took a spin`, reason);
    }
    if (award.revealed && !old?.revealed) {
      add(
        "award",
        `${owner} ${award.key.startsWith("choice-") ? "chose" : "won"} ${power.name}`,
        `${power.tier} · ${power.duration}${power.duration === "Rest of round" ? " · Active for the round" : ""}`,
        power,
      );
    }
    if (old && !old.used && award.used && !reactions.has(award.id)) {
      const actor = name(award.usedBy ?? award.player);
      if (award.blockedBy || award.reflectedBy) {
        const reaction = next.awards.find(
          (a) => a.id === (award.reflectedBy ?? award.blockedBy),
        );
        const defender = reaction
          ? name(reaction.usedBy ?? reaction.player)
          : name(old.targetPlayer ?? award.player);
        const attacker = name(
          reaction?.targetPlayer ?? old.usedBy ?? old.player,
        );
        add(
          award.reflectedBy ? "reflect" : "block",
          `${defender} ${award.reflectedBy ? "reflected" : "blocked"} ${attacker}’s ${power.name}`,
          award.reflectedBy
            ? `Return to sender · Both cards spent. ${power.name} applies to ${attacker}.${award.selectedClub ? ` Club: ${award.selectedClub}.` : ""}`
            : "No thanks · Both cards spent. The effect was cancelled.",
          power,
        );
      } else {
        const target = award.targetPlayer
          ? ` on ${name(award.targetPlayer)}`
          : "";
        add(
          "use",
          `${actor} used ${power.name}${target}`,
          award.selectedClub
            ? `Club chosen: ${award.selectedClub}.`
            : power.duration === "One hole"
              ? "In play for this hole."
              : undefined,
          power,
        );
      }
    }
    if (old && old.player !== award.player) {
      const theft = next.awards.find(
        (a) =>
          !before.get(a.id)?.used &&
          a.used &&
          prizeForAward(a).id === "ill-take-that" &&
          (a.reflectedBy ? battleOwner(next, a.usedBy ?? "") : a.player) ===
            award.player,
      );
      add(
        "steal",
        `${name(theft?.usedBy ?? award.player)} stole ${power.name} from ${battleName(next, old.player)}`,
        "I’ll take that · Moved to the new owner’s bag.",
        power,
      );
    }
    if (old && !old.discarded && award.discarded && award.id !== replaced?.id) {
      add(
        "bag",
        `${battleName(next, award.player)} discarded ${power.name}`,
        "Not added to the bag.",
        power,
      );
    }
    if (old?.pendingChoice && !award.pendingChoice && !award.discarded) {
      add(
        "bag",
        `${battleName(next, award.player)} kept ${power.name}`,
        replaced
          ? `Replaced ${prizeForAward(replaced).name} to stay within the six-power limit.`
          : "Added to the bag.",
        power,
      );
    }
  }
  for (const hole of next.settled.filter(
    (h) => !previous?.settled.includes(h),
  )) {
    const losing =
      next.status !== "complete" && hole < 17
        ? battleSides(next)
            .filter((p) => spinKeys(next, p).includes(`loss-${hole}`))
            .map((p) => p.name)
        : [];
    add(
      "hole",
      `Hole ${hole + 1} locked`,
      next.status === "complete" || hole === 17
        ? "Final scores recorded."
        : losing.length
          ? `${losing.join(" and ")} earned ${losing.length === 1 ? "a loss spin" : "loss spins"} before the next hole.`
          : "No loss spins awarded.",
      undefined,
      hole,
    );
  }
  if (previous?.status !== "complete" && next.status === "complete")
    add("round", "Round finished", "Final results are ready.");
  return { ...next, activity: events };
}
