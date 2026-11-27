# FLOG golf scoring prototype

FLOG is a mobile-first React and TypeScript app for one person to score the whole group. It uses Vite and local browser storage, with no accounts or backend. Its ivory, sage and softly illustrated design follows `design/soft-cartoon-reference.png`.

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
- One Club saves a random club for every player/hole. The explicitly agreed prototype bag includes a putter, and the selected club is used for the entire hole without a putter exception.
- Wayneball supports random/manual player order, rotating leaders, constrained solo/partner choices, normal Stableford totals and Wayneball totals. A solo leader doubles their score while the other two share their combined points. With a partner, both partners share their combined points and the lone player doubles their points. Overall ties are shared.
- Battle Golf has individual underlying scoring, scheduled spins on holes 1/7/13, spins for every beaten player, locked scored holes, durable prize awards, inventory and an original animated prize reveal. The standalone Home demo allows repeated demonstration spins.

The interface labels Battle Golf as a house-rule demo. Each of the seven prizes has equal probability; duplicate round-long effects do not stack. Round-long effects activate on award, one-use effects are marked used manually, and one-hole effects expire when leaving that hole. Gross scores are edited explicitly. “That's Good” is reveal-only pending agreement on timing. Tee Up retains the scoring tee and handicap. Battle teams and multi-player matchplay are not offered. Battle holes lock after scoring so score edits cannot invalidate previously awarded spins. Final house rules for timing, restrictions, duplicate draws, prize probabilities and forward-tee ratings remain open.

## Hennerton and handicaps

Hole rows were checked on 27 November 2026 against the [club scorecard](https://www.hennertongolfclub.co.uk/course/scorecard/). Anthony's correction makes hole 18 par 5 on Yellow and White, total par 66. The app sums row yardages instead of copying potentially inconsistent published totals.

The [club handicap tables](https://www.hennertongolfclub.co.uk/course/course-handicap-tables/) link to a [Yellow table](https://www.hennertongolfclub.co.uk/files/671/_downloads/New_handicaps_-_Yellow_Tees.pdf) specifying Men's Yellow, par 65, course rating 62.3, slope 104, effective 4 April 2024. Applicability to the corrected par-66 layout is unverified; the White table could not be fetched during verification. Neither tee is seeded with a verified rating, and no Handicap Index is simply rounded into an allowance.

For Hennerton, choose scratch (zero shots) or enter explicitly group-agreed playing handicaps. These house games remain distinct from comparable player records. A course editor can enter ratings, category and source, then explicitly verify that they apply to the exact layout. Only then does calculated-handicap setup become available.

The engine uses `HI × slope / 113 + (course rating − par)`, applying the format allowance before rounding. Small-group singles offer 100% or the usual 95% competition allowance; best ball uses 85%. Singles matchplay uses 100% and strokes relative to the lowest playing handicap. Scramble uses weighted unrounded course handicaps: 35%/15% for two players; 25%/20%/15%/10% for four, in ascending handicap order. When manually entering scramble handicaps, enter group-agreed **course handicaps** before team weights. See [R&A Appendix C](https://www.randa.org/en/roh/appendices/appendix-c), [England Golf guidance](https://static.whsplatform.englandgolf.org/clubs/1000-1/uploads/downloads/whs/2024-update/handicapping-guidance-2024-update-version-26.pdf) and the [USGA allowance table](https://www.usga.org/content/dam/usga/pdf/Handicap-Allowances-detailed.pdf).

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
node tests/offline.mjs
```

The browser and journey tests expect `npm run dev` on port 5173. They use local Google Chrome on macOS; set `CHROME_PATH` to another Chromium executable. The offline test serves `dist` itself under `/Flog/` to verify a GitHub Pages-style subpath. Screenshots are written to `artifacts/` for inspection.

Scoring tests cover handicap rounding and allocation (including plus handicaps and multiple shots), pickups, net scoring, matchplay, team aggregation, scramble weighting, Wayneball, Battle loss spins and saved state recovery. Browser tests cover a complete 18-hole round, results/history, edits that preserve snapshots, distinctive modes, refresh recovery, prize persistence and narrow layouts.

## Static hosting

The GitHub repository is [anthonythomps/flog](https://github.com/anthonythomps/flog). The workflow in `.github/workflows/pages.yml` installs dependencies, runs scoring/recovery tests, builds the production site and publishes only `dist/` to GitHub Pages on every push to `main`. It can also be run manually.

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
- `src/Art.tsx`: original scalable golf-course illustration and results artwork.
- `src/style.css`: responsive design and prize-machine illustration/animation.
- `src/model.test.ts` and `tests/`: scoring and browser checks.
- `scripts/offline.mjs` and `public/sw.js`: production offline shell.

Fonts are locally bundled Nunito and DM Sans via Fontsource, under the SIL Open Font License. Icons use Lucide. The supplied concept image is a reference only and is not displayed as a page background.
