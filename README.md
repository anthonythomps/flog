# FLOG golf scoring

FLOG is a mobile-first React and TypeScript app for one person to score the whole group. It uses Vite and local browser storage, with no accounts or backend. Its ivory, sage and softly illustrated design follows the local `design/soft-cartoon-reference.png`. That reference contains personal player details and is intentionally not tracked in Git.

## Run locally

Requires Node 20.11 or later.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173. For the production preview:

```sh
npm run build
npm run preview
```

The preview normally uses http://localhost:4173. An iPhone on the same Wi-Fi can use the Network URL printed by Vite. Offline installation and service workers require HTTPS or localhost; a plain LAN HTTP preview does not provide installation or offline caching on iPhone.

## Working journeys

- Home, setup, score entry, live standings, full scorecard, results and saved history.
- Individual Stableford (default), net strokeplay and two-player net matchplay, including per-player Stableford pickups and matchplay hole concessions.
- Four-player combined and best-ball team scoring for Stableford or strokeplay. Scramble supports two teams of two or one team of four, with a shared score per team.
- Player editing with stable IDs; course and tee editing; course JSON import/export; complete backup export/restore.
- Every score, choice, club draw, award and inventory change is saved immediately. Exit pauses; refresh returns Home with Resume. Finishing requires all 18 holes; abandoning preserves the incomplete round separately.
- One Club saves a random club for every player/hole. The fixed bag includes a putter, and the selected club is used for the entire hole without a putter exception.
- Wayneball supports random/manual player order, rotating leaders, constrained solo/partner choices, normal Stableford totals and Wayneball totals. A solo leader doubles their score while the other two share their combined points. With a partner, both partners share their combined points and the lone player doubles their points. Overall ties are shared.
- Sixes is for exactly three players: each completed hole shares six points, 4–2–0 for lowest/middle/highest net strokes. Ties pool occupied places: 3–3–0, 4–1–1 or 2–2–2. Points wait for all scores and recalculate when edited. Use Scratch for gross-score play. Highest points win.
- Battle Golf supports individual, combined, best-ball and two-team scramble scoring, optional bonus spins on holes 1/7/13 (enabled by default in setup), spins only for the player finishing last (including tied last; none if everyone ties), locked scored holes, durable prize awards, pre-hole spins, tappable player inventories and an original animated prize reveal. Lost-hole spins are collected before the next hole, and starting a hole is saved across refreshes. Battle Golf setup includes a standalone wheel preview.

New draws use 65% Common, 25% Rare and 10% Legendary. Prizes within a tier share its chance equally. Once a player wins a round-long prize, it is removed from that player’s pool for the rest of the round; other players can still win it. One-use prizes can repeat. Round-long effects activate on award, one-use effects are marked used manually, and unused powers never expire; a one-hole power is consumed only when played. Gross scores are edited explicitly. “That’s Good” is a one-use power: mark it used after playing it, then enter the resulting gross score. Used copies disappear from the bag and are recorded in Activity. Tee Up retains the scoring tee and handicap. Team Battle shares one six-slot bag between two teammates. Scheduled and lost-hole spins are awarded once per team; ties give no lost-hole spin. Choose the teammate using a card. No thanks, stealing, Pick 2 and round-long ownership all follow shared team ownership. Team matchplay is not offered. Next hole locks Battle scores and records loss spins in one action, so later score edits cannot invalidate awarded spins. Finishing the round also locks the final scores. Final house rules for timing, restrictions and forward-tee ratings remain open.

Pick 2 is offered before a player’s spin; using it consumes the card and saves both draws together. Both prizes are revealed in sequence, with keep-or-discard choices at capacity. I’ll take that transfers an unused or active round-long power without granting another scheduled spin to its former owner. A player with No thanks can block an opponent-targeted power in the use dialog; both one-use cards are spent and the effect is cancelled. Return to sender is a Rare, one-use alternative: reflect that effect onto the actual player who used it, consuming both cards. Choose either defence, never both. Reflections resolve once without another reaction. Reflected theft lets the defender choose from the attacker’s eligible bag; if none can be stolen, the original theft is still cancelled. Reflected caddy lets the defender choose the attacker’s club. Team reactions use the shared bag. You decide grants the selected power immediately, respecting round-long ownership limits. I’m the caddy records the chosen club for the opponent’s next shot. Chuck it is marked used when played on the course. Existing saved rounds and backup imports migrate Basic/Enhanced tiers to Common/Rare while preserving their saved draw odds.

Each player can hold six power-ups, counting duplicate copies individually. Used powers disappear from the player’s inventory and free a slot; active round-long powers occupy a slot. Duplicate consumables, including one-hole powers, are grouped with a count. At capacity, players can still spin, then discard the new prize or replace one held copy. The pending choice is saved across refreshes. Pick 2 saves both prizes and offers the same keep-or-discard choice if either would exceed six. Previously expired, unused awards are restored when loading saved rounds.

## Battle Golf activity

The Activity tab records new round starts, spins, revealed prizes, uses, blocks, reflections, thefts, Pick 2, selected prizes, bag replacements/discards, hole locks and loss-spin reasons. Entries include the hole and time, appear newest first, and can be filtered by hole. Actual players and their teams are named where relevant. Unrevealed prizes are never exposed in activity.

The log is saved in each round and included in full backups, refresh recovery and History. Text and power-up details are snapshots, so later changes cannot rewrite earlier entries. Rounds created before this feature start logging with their next change and clearly identify that earlier actions were not recorded. Score taps and navigation do not create duplicate entries.

## Adding courses

Shared default courses live in [`src/data/courses.json`](src/data/courses.json), an array of course objects. Each course has a stable unique `id`, a name, and one or more tees. Each tee includes 18 holes (`par`, unique stroke indexes 1–18 in `si`, and `yards`), plus `rating`, `slope`, `verified`, `category` metadata and `source` notes. Set unknown ratings/slopes to `null` and `verified` to `false`.

The easiest workflow is Settings → Courses → Add, fill in the tees and all 18 holes, and save. These edits are stored in that browser. Export courses downloads `flog-courses.json`; Import courses adds courses and replaces a local course with the same ID. Course exports contain no players or round history.

To share a new course with every installation, add its object to `src/data/courses.json` (or copy in your exported course catalogue), then commit and push. Missing course IDs are added when an existing browser loads the updated app. Existing local copies take precedence, so editing a shared course does not overwrite someone’s local customisations. Import an updated course JSON to explicitly replace a local copy. Saved rounds always keep their original course snapshots.

## Adding Battle Golf power-ups

Edit [`src/data/power-ups.json`](src/data/power-ups.json). Duplicate an entry, assign a new unique `id`, then update its name, symbol, tier, duration and rule. Commit the file to `main`; the existing GitHub Actions workflow validates, builds and publishes it. You can edit the JSON directly on GitHub.

```json
{
  "id": "reverse-mulligan",
  "name": "Reverse Mulligan",
  "symbol": "↺",
  "image": "power-ups/reverse-mulligan.svg",
  "tier": "Rare",
  "duration": "One use",
  "rule": "Choose another player and make them replay one shot.",
  "target": "opponent"
}
```

- `id`: unique lowercase words separated by hyphens. Keep existing IDs unchanged.
- `tier`: `Common`, `Rare` or `Legendary`.
- `duration`: `One use`, `One hole` or `Rest of round`. Round-long awards activate automatically; other awards can be marked used.
- `target` is optional: `opponent` prompts for another player; `tee-shot` offers every player's tee-shot position. Omit it for a power-up without a target.
- `rule`: the on-course instruction, displayed in the reveal and inventory.
- `image` is optional: place SVG, PNG, WebP or JPEG artwork in `public/power-ups/` and reference it as `power-ups/your-image.svg` (without `public/` or a leading slash). A generic illustration is used when omitted. Keep artwork used by saved awards available.

The catalogue includes Reverse Mulligan, Bigger Holes, Pick me! and That's My Ball. Bigger Holes counts a ball finishing within a putter length as holed for the rest of the round. Reverse Mulligan and Pick me! record the chosen other player; That's My Ball records the chosen tee-shot position after everyone has driven.

New entries automatically join the prize pool, rotating wheel, reveal and inventory. Each of the current 18 prizes has its own original SVG illustration. The wheel displays artwork and names on tier-coloured segments: Common grey, Rare green and Legendary gold, with text labels as well as colour. It rotates for 4.6 seconds, decelerates and lands the pre-saved award beneath the pointer. Skipping or refreshing cannot reroll it; reduced-motion preferences produce a quick reveal. All artwork is bundled for offline use.

These are physical on-course effects; the scorer still enters the resulting gross strokes. An effect that changes automatic scoring needs corresponding scoring code. Saved awards contain a stable ID and a snapshot of the rule, so reordering or editing the catalogue does not alter them. Older numeric awards are upgraded using a fixed ID mapping. `npm test` catches invalid catalogue fields and duplicate IDs before deployment.

## Battle Golf odds and wheel sizing

Tier probabilities live in [`src/data/battle-odds.json`](src/data/battle-odds.json): Common 65%, Rare 25%, Legendary 10%. Keep all three percentages positive and totalling 100. The actual draw and wheel segment angles use the same probability calculation, with equal chances among currently eligible prizes within each tier. Each prize appears once; common prizes get larger segments. Rare, narrow segments use radial names and compact artwork, with a full-size preview below the pointer.

Round-long prizes are limited to one of each per player per round. An award removes that prize from that player's future pool immediately, even before its reveal. The remaining prizes in the same tier split the tier’s unchanged share. If a custom catalogue has no eligible prizes left in a tier, its chance is redistributed proportionally across the remaining tiers and the wheel shows those actual percentages. A fully exhausted pool disables further spins. Consumable prizes remain eligible.

Each award snapshots its eligible prize pool, tier odds and chosen prize before animation. Refreshes and later catalogue changes do not alter a saved spin. Older awards without an odds snapshot use a labelled equal-segment legacy wheel and keep their saved prize. The standalone demo tracks its own saved collection; Reset demo clears only that collection.

## Hennerton and handicaps

Hole rows were checked on 27 November 2026 against the [club scorecard](https://www.hennertongolfclub.co.uk/course/scorecard/). The group’s correction makes hole 18 par 5 on Yellow and White, total par 66. The app sums row yardages instead of copying potentially inconsistent published totals.

The group confirmed the corrected-layout ratings on 27 November 2026: **Yellow 62.3 / 104**, **White 63.2 / 106**, and **Red 64.1 / 109**. All are marked verified in course settings. Rating-category metadata is retained internally; the interface displays tee colours only. Existing browsers receive these course updates once, including the Red scorecard, without modifying saved round snapshots or overriding later course edits. Published source tables remain available from the [club](https://www.hennertongolfclub.co.uk/course/course-handicap-tables/).

Choose tees beside each player during setup. Each entrant snapshots their tee, rating category, par, stroke indexes and yardages; handicap calculations, shots and Stableford points use that snapshot. Every player initially has Yellow selected (or the first available tee if a course has no Yellow). There is no separate default option or group tee selector. Scramble retains an explicitly labelled shared scoring tee because it records one score per team. Older rounds without individual tee snapshots continue to use their original shared tee.

The engine uses `HI × slope / 113 + (course rating − par)`, applying the format allowance before rounding. GB&I singles strokeplay and Stableford use **95%**, including small fields; four-ball best ball uses **85%**. Singles matchplay uses **100%** and strokes relative to the lowest playing handicap. For calculated strokeplay and matchplay, differences in total tee par are added after the allowance; Stableford needs no additional par adjustment. Manual playing handicaps are final group-agreed values and must already include any mixed-tee adjustment. Strokeplay standings compare net scores to one reference par across the group.

Scramble uses weighted unrounded course handicaps: 35%/15% for two players; 25%/20%/15%/10% for four, in ascending handicap order. When manually entering scramble handicaps, enter group-agreed **course handicaps** before team weights. Individual driving tees are saved with team participants; shared team scores use the explicitly chosen scoring tees. Scrambles with different driving and scoring tees are labelled house games and require scratch or group-agreed handicaps.

See [England Golf GB&I guidance](https://static.whsplatform.englandgolf.org/clubs/1000-1/uploads/downloads/whs/2024-update/handicapping-guidance-2024-update-version-26.pdf) and [R&A Appendix C](https://www.randa.org/en/roh/appendices/appendix-c).

This app does not register or submit handicap rounds. Course, player and rule snapshots prevent Settings edits from changing past results.

## Data and offline use

Storage key: `flog.local.v1`. Data stays on this browser and device. Browser edits do not modify source files or sync to friends. Export a backup in Settings before clearing browser data or changing phones. A malformed save triggers recovery guidance without silently overwriting the original data.

Production builds precache HTML, scripts, styles, fonts, icon and manifest. After a successful online load and service-worker activation, the app can reload offline. Local fonts and original SVG/CSS artwork have no runtime external dependency. Add to Home Screen through Safari on HTTPS for app-style use. Offline caching is disabled in Vite development mode.

## Verify

```sh
npm test
npm run build
npm run test:browser
npm run test:journeys
npm run test:tees
npm run test:battle
npm run test:wheel
npm run test:tidy
npm run test:activity
npm run test:reflection
npm run test:inventory
npm run test:odds
node tests/offline.mjs
```

The browser and journey tests expect `npm run dev` on port 5173. They use local Google Chrome on macOS; set `CHROME_PATH` to another Chromium executable. The offline test serves `dist` itself under `/Flog/` to verify a GitHub Pages-style subpath. Screenshots are written to `artifacts/` for inspection.

Scoring tests cover handicap rounding and allocation (including plus handicaps and multiple shots), pickups, net scoring, matchplay, team aggregation, scramble weighting, live Wayneball points (including doubled solo scores), Battle loss spins and saved pre-hole state recovery. Browser tests cover a complete 18-hole round, results/history, edits that preserve snapshots, distinctive modes, refresh recovery, prize persistence and narrow layouts.

## Static hosting

The GitHub repository is [anthonythomps/flog](https://github.com/anthonythomps/flog). The workflow in `.github/workflows/pages.yml` installs dependencies, runs scoring/recovery tests, builds the production site and publishes only `dist/` to GitHub Pages on every push to `main`. The build and upload finish in a separate job before deployment starts, following [GitHub’s deployment guidance](https://github.com/actions/deploy-pages#usage). It can also be run manually.

To enable publishing:

1. Open [Settings → Pages](https://github.com/anthonythomps/flog/settings/pages).
2. Under **Build and deployment → Source**, select **GitHub Actions**. The deployment workflow is already included, so no template needs to be created.
3. Open [Actions](https://github.com/anthonythomps/flog/actions), select **Deploy FLOG to GitHub Pages**, then choose **Run workflow → main → Run workflow**. If the first automatic run failed because Pages was not enabled yet, rerun it after enabling Pages.
4. Once deployment succeeds, open [FLOG](https://anthonythomps.github.io/flog/). On iPhone, open this HTTPS URL in Safari and use **Share → Add to Home Screen** for app-style use.

Future pushes to `main` publish automatically after the tests and build pass. Vite uses relative asset URLs, and navigation is client state rather than server routes, so the `/flog/` project subpath needs no rewrite rules. The offline cache version is derived from the generated content.

Browser data belongs to each site address. Rounds on localhost or a LAN address do not automatically transfer to GitHub Pages: export a backup in Settings, then restore it on the hosted site if needed.

For another static host, run `npm run build` and publish the contents of `dist/`.

## Source layout

- `src/model.ts`: types, seed data, handicap/scoring functions, game rules and storage validation.
- `src/main.tsx`: app, setup, scoring, management, history and prize interactions.
- `src/activity.ts` and `src/BattleActivity.tsx`: saved Battle Golf events and the round activity timeline.
- `src/Art.tsx`: original scalable golf-course illustration and results artwork.
- `src/PrizeWheel.tsx` and `src/wheel.ts`: single-wheel animation, artwork display and deterministic landing maths.
- `src/data/courses.json`: shared default course catalogue.
- `src/data/power-ups.json` and `public/power-ups/`: editable prize catalogue and original SVG illustrations.
- `src/style.css`: responsive design and prize-machine illustration/animation.
- `src/model.test.ts` and `tests/`: scoring and browser checks.
- `scripts/offline.mjs` and `public/sw.js`: production offline shell.

Fonts are locally bundled Nunito and DM Sans via Fontsource, under the SIL Open Font License. Icons use Lucide. The supplied concept image is a reference only and is not displayed as a page background.

Player profiles and saved rounds live only in browser local storage. New installs start with an empty player list. The repository and deployed app contain no default personal player records; automated tests use fictional fixtures. Do not commit exported personal backups.

Optional player photos are cropped locally to 192×192 JPEG thumbnails and stored once in the local photo library; profiles and round snapshots store image IDs. Photos are included in full backup exports and restore. Team setup, scoring, standings and scorecards label Team A/Team B and use sage/blue backgrounds. The Play view keeps standings in the dedicated tab. Browser storage is suitable for the current local-only app but has limited capacity and can be cleared; exported backups remain important. For a larger app, move persistence behind a storage layer using IndexedDB or native storage, with optional backup/sync.

Home contains Start new round and Continue round. Starting a new round pauses the current round without deleting it; History can resume older rounds while keeping only one active round. Team contributors keep their own team colour when leading the individual standings.
