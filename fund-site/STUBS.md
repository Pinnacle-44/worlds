# STUBS — Pinnacle 44 redo (built 2026-11-14/15)

The honest record of what is live, what is designed-but-empty, and what was
verified — per the research adopt-list (frozen tokens, styleguide baseline,
screenshot review, budgets measured once, no certifications claimed).

## Live (real data, bound at runtime)
- **World / Oceania** — Colony season record `season-2026-1` (1,000 citizens,
  49 boroughs, Bourse sparklines, economy, sportsbook, city wire). Client JS
  tries the served `/api/colony/sim/*.json` first, falls back to the bundled
  snapshot in `data/` (generated 2026-11-15T01:22Z, ledger chain 8b0fcc11…).
  SIM + Solari labels throughout; no `$` on SIM data.
- **James** — tries the live `/james/status.json` first (on the deployed site
  this is his real training service), falls back to the bundled snapshot
  (step 117,480 · nursery · corpus sha 8c036abd…). Sample text and diet
  excerpts are his own published record.
- **Front door tape + Today Q2** — bound from the same Colony payloads.

## Designed but empty (NO DATA by design, fails closed)
- Header strip figures (Total value / Day P&L / Total P&L / As of) — no
  real-money producer exists; the strip says NO DATA and "Feed not connected".
- Portfolio: summary, positions (9-column research layout, total row reads
  "Total (0 positions)"), allocation, performance, risk, scenarios, trust
  block — full layout, honest empty states with source + as-of + Retry.
- Desk: watchlist + REAL trades ledger (empty; house-style cards carry the
  owner's stated doctrine), Today's card NO DATA.
- Vault: locked; register empty with the same designed state.
- Meridian: chartered, not yet published — NO DATA panel on the World page.
- No number, holding, return, or document was invented anywhere on the site.

## Budgets (measured on the local build, 2026-11-15)
- Front door total ≈ 300 KB incl. both skyline WebPs (55 KB + 34 KB);
  JS per page ≤ 60 KB uncompressed (site.js + one page module + rain);
  CSS 25 KB; fonts self-hosted woff2 subsets. LCP driver is the hero WebP.
- The World page renders the full 1,000-citizen census (DOM-heavy by design —
  "the whole city"); it is the one page over the 1 MB guidance once the
  citizens payload (~340 KB JSON) is counted.

## Verification performed
- Every page screenshotted at 1440×900 + full-page in headless Chromium
  (reduced-motion pass = the designed still), read by the builder, iterated:
  skyline grade ×3, empty-state wrap fix, NO DATA shout reduction, five-state
  anatomy (source/as-of/retry), footer legal block, door numbering.
- Screenshots: `screenshots/` in this directory.
- NOT done: live-motion (rain) screenshot pass, 768/375 passes (desktop-first
  per brief; mobile deferred by the owner), screen-reader pass, Lighthouse run.

## Deploy
- Target: box `/var/www/guardian-live/redo/` — static files only, no build
  step to view. Root index and `/overhaul/` untouched; the owner accepts
  before any root swap.

## Iteration 2 — engine components (LOCAL ONLY, 2026-11-15, NOT DEPLOYED)

Per Eric's hold (2026-11-15 ~02:1x ET): nothing redeploys to /redo/ tonight;
the next version is not shown until tomorrow, after the Jake+Lee
architecture project re-cuts page structure. Iteration 2 was therefore
built as reusable engine components, not page patches:

- **Weather layer** — `assets/js/rain.js`: a canvas rain engine that mounts
  on any `canvas[data-rain]` surface. DPR-aware, density-adaptive (thins
  itself if frames run slow), pauses off-screen and when the tab hides,
  reduced-motion = off. i2: ~14% of streaks are "lit" — ice-cyan streaks
  with a bright droplet head, so the rain reads as light passing through
  water, not grey CSS lines. Any future surface gets weather by adding
  one canvas element.
- **Neon style layer** — the "ITERATION 2" section of `assets/css/site.css`:
  pure style, scoped by surface register classes (`.page-front`,
  `.page-world`, `.page-james`). Tron-lit transit rail with a traveling
  pulse, emissive wordmark edge + signal-red 4, lit tape band, glowing
  door numerals, World card-edge/sparkline/badge glows, James badge
  whisper. The calm register (`.page-firm` — Portfolio/Desk/Vault) is
  structurally unreachable by these rules: no neon, no motion beyond
  state changes. Re-skinning a re-cut page = applying the register class.
- **Parallax stack** — `assets/js/hero.js` + Droid hero plates
  (`assets/img/plates/`, SHA256SUMS verified 16/16): far/mid/foreground
  planes, autonomous drift + pointer lean, lerp-eased; stands down
  automatically when the 3D layer takes over. Any hero can host it.
- **Live diorama** — `assets/js/hero3d.js`: three.js scene from the
  decimated Batch-001 GLBs (`assets/models/`, 0.83–2.18 MB each), the
  verified still render's composition and grade, rain as scene points,
  slow orbital drift. Contract: DOM stays the face; WebGL absent/refused/
  reduced-motion/`?flat=1` leaves the plates complete; DPR ≤ 1.75;
  renders only while visible; a frame watchdog retires it to the plates
  if the machine cannot hold a smooth frame.
- **Travel veil** — in `assets/js/site.js`: a 190 ms navy veil on internal
  navigation so moving between rooms feels like a door, not a reload.
  Reduced motion travels plainly.

Known plate note: the Droid hero plates as delivered are very dark/flat
as a still (the composed proof reads weaker than the GLB-rendered art);
the parallax stack grades them up in CSS (mid brightness 1.28). The 3D
diorama is the primary depth carrier; the plates are its fallback.

## Iteration 2 — verification (local, 2026-11-15)

Screenshots read by the builder (1440x900, motion ON, `screenshots/*-i2-*`):
- `index-i2-flat-1440x900` / `-b` — the fallback state: neon rail lit,
  tape emissive, rain falling, wordmark halo + red 4 glow. JUDGMENT: the
  Droid plates alone read flat as a still (black slabs, sparse windows),
  so the fallback stack is a hybrid — far/mid planes are the re-graded
  GLB renders (`city-back/front.webp`, the accepted i1 art) and the
  Droid foreground plate (transparent until its reflection band at ~75%
  height, alpha-verified) carries the wet street. Parallax over all three.
- `index-i2-3d-1440x900` — the diorama engaged: real Batch-001 geometry
  in perspective (megablock, ministry pyramid with lit windows, stepped
  blocks), scene rain + glass rain, DOM face intact.
- `world-i2-1440x900` + `world-i2-bourse` — SIM badge glow, glowing
  sparklines, amber Solari; data and layout unchanged.
- `portfolio-i2-1440x900` — calm check PASS: no neon, no glow, no motion
  register on the money surface; NO DATA states as designed.
- `james-i2-1440x900` — whisper confirmed: TRAINING badge glow only.

Bugs found by the harness and fixed:
- The importmap used bare relative values (`assets/js/...`), which
  Chrome ignores — module specifiers now `./assets/js/...`. Without
  this the diorama could never have loaded anywhere.
- The frame watchdog judged too slowly for a truly weak machine
  (400 frames at 5 fps = 80 s of jank). It now also retires if the
  scene cannot produce 45 frames within 6 s of reveal.

Perf environment caveat: this VM renders WebGL through SwiftShader
(software) on 1.5 shared CPUs — the diorama draws ~1.4 s/frame here,
which says nothing about a real GPU (scene cost: ~328k tris, 8 models,
DPR <= 1.75 — well inside the canon budget). What this machine CAN
verify is the contract: the scene engages, judges itself, and retires
to the plates unaided; and the 2D layers' true cost (see perf run).

## Iteration 2 — perf (local run, 2026-11-15, tools/perf-i2.mjs)

Same SwiftShader/contended-VM caveat as above; A/B deltas are the
signal, absolutes are the floor of a software renderer:
- A flat + parallax + glass rain: mean frame 65.0 ms (15.4 fps), p95 66.7
- B flat + parallax, rain blocked: mean frame 28.7 ms (34.9 fps), p95 66.7
- Rain layer cost on this machine: ~36 ms/frame mean (~150 strokes at
  1440x768 software-rasterized). On GPU-composited hardware this layer
  is a sub-ms-to-2ms canvas; in-product guard: density self-thins when
  frames run slow, and the layer pauses off-screen / tab-hidden.
- Diorama watchdog VERIFIED end-to-end on this machine: canvas engaged,
  14 frames rendered, judged slow under the 6 s / 45-frame rule, and
  retired to the plates unaided (canvas .on removed, frames frozen).
