# D22 integration note: Real 3D World place, the Observatory (dome on the Tower roof)

Box path: `slack_den/vision_d22/observatory/`. Job spec: Real 3D place: Observatory (Vision's D22 slot of the 16 planned).
Nothing is wired. There is no Observatory row in SITE_TABS (28 tabs) or in D3 tab_budgets.json. The dome sits on the
Tower (SITE_TABS row 6, `tower`, owner Ultron), so it runs under D3 row 6 `tower` (draws < 150, MB < 256).

## Design source
- Vision's plan, item 6 (1792783068.550399 in thread 1792782588.900699): a dome on top of the Tower. Each bot is a
  constellation, a star lights only for a real logged event (a merged drop or a settled record), click a star to open
  the flat record, and a direct-open route serves reduced motion.
- Two places where this build differs from that plan:
  - The plan said "under 20 draws total". The sky alone is 12 constellation draws plus 1 line mesh. The whole place
    with a full sky is 35 at high, 24 at low.
  - The plan said "LQ drops bloom". This module has no post-processing, so there is no bloom to drop. Low drops
    shadows, decor and star dust instead.

## Files
- `observatory_world.js` (new) exports `createObservatory(THREE, opts)` with D16's handle (`scene, camera, fly,
  setQuality, setHeartbeat, quality, state, renderer, budget, dispose`). It adds `setSky, sky, records, pick, open,
  vantage, eyepiece, clock, attachSound`, plus `planSky`, `extendSoundTable`, `DISCOVERIES` and `SOUND`.
- `place_core.js` is D16's file, byte-identical (b94a0895). The test pins it, and it is not reposted.
- `vendor/three-0.186.1/` is the same r186 copy as D9, D16 and D19. The test pins it, and it is not reposted.
- `test_observatory.mjs` has 26 tests (Node). `mut_d22.py` runs the planted-bug check. `outputs/` holds both runs.
- Run: `node --test test_observatory.mjs` (Node 24), then `python3 mut_d22.py`. D3, D17 and D18 are found at
  `../../vision_d3/frame_budget`, `../../vision_d19/mint_hall/ref/discoveries.55f4d5fa.json` and
  `../../vision_d18/world_sound`, or through `D3_DIR`, `D17_REF` and `D18_DIR`. A missing one skips its test, which
  is marked UNRUN.

## The place (metres, Tower roof at y = 0)
- Drum: radius 8, 3.5 high. A hemispherical dome sits on it with a 40 degree slit facing +z. Two steel shutter halves
  just outside the dome each slide 22 degrees sideways. A parapet runs round a 30 x 30 roof.
- Telescope: a pier at the centre with a fork and a 4.4 m tube, pivot (0, 2.6, 0), parked 25 degrees up toward -z.
  The eyepiece is at the back.
- Sky: a sphere of radius 7.4 inside the dome holding up to 12 constellations x 24 stars, one InstancedMesh each.
  Constellations sit 30 degrees apart, at elevations of 35 and 55 alternating.
- Heartbeat: only an exact `'ok'` lights the two red night lamps (`LIT`). Anything else gives `HEARTBEAT STALE`, as on
  every place.
- Art slots (Phantom): `plaque` (atlas), `floor`, `drum`. An empty slot gets a grey placeholder. Caller art is never
  disposed.

## The sky: real events only
- `setSky({constellations: [{bot, events: [{id, kind, ts, ref}]}]})`. An event needs a string id, a kind in
  `drop_merged` or `record_settled`, a real ts (Slack-style string or a positive number) and a record ref. Anything
  else is refused and counted by reason. Duplicate ids are refused.
- Per bot, the newest 24 are kept, the overflow is counted, and the stars are placed oldest first. A 13th bot, a bad
  bot name or a repeated bot is refused whole.
- No valid events gives 0 stars and the sky reads `NO DATA`. The module never makes up a star. The tests use a
  synthetic fixture roster; no real crew events are wired.
- `pick(origin, dir)` returns the nearest star within 0.25 m of the ray (in front of the camera), else the eyepiece
  within 0.3 m, else null. `records()` lists every lit star newest first. That is the direct-open route for reduced
  motion, keyboard and screen readers.

## Counts (printed by the test, r186 scene graph; row 6 draws < 150, MB < 256)
| quality | sky | draws (main + shadow) | textures | texture bytes | MB | verdict |
|---|---|---|---|---|---|---|
| high | NO DATA | 23 (16 + 7) | 4 | 50331644 | 48.000 | PASS |
| high | full, 288 stars | 35 (28 + 7) | 4 | 50331644 | 48.000 | PASS |
| low | NO DATA | 12 (12 + 0) | 3 | 2097148 | 2.000 | PASS |
| low | full, 288 stars | 24 (24 + 0) | 3 | 2097148 | 2.000 | PASS |

- Low fallback: no shadows, decor hidden (parapet, catwalk ring and posts, 300 dust points), textures 1/4 per side,
  DPR capped at 1, no MSAA. The stars stay at low because they are the data.
- The one shadow caster is the moon, a spot light shining through the slit onto the pier. The shadow map is 2048^2.
- Counting is D16's `countBudget`, unchanged. It is an upper bound with no frustum culling. D3's real `createToggle`
  on the `tower` row flips the place from 35 draws to 24 on 20 ms frames, and 16.7 ms frames stay high.

## Fly-in (5 s, 300 frames at 60 fps)
- From high over the roof at (0, 24, 52), down to slit height, through the slit at (0, 5.2, 7.8) (azimuth 0.0 deg),
  dropping inside to (0, 1.9, 3.3) by the pier, looking at the tube.
- The shutters part from 0.2 s to 1.6 s and are fully open before the camera is within 3 m of the dome. Reduced motion
  or `skip()` gives the end pose with the slit open.
- Clearance walk: exact distance to all 50848 static triangles of 353 solids, plus the moving shutters re-measured
  every frame. Minimum clearance is 1.409 m and the closest shutter is 2.976 m, against a bar of 0.15 m. A control
  holds the shutters shut, and the walk then fails.
- Speed: peak 0.736 m/frame. Within 2 m of the dome it is 0.115 m/frame, against the Mint's 0.20 bar for a 4 m door
  (the slit is 5.2 m across where the camera passes).

## Discoveries (new rows; D17 has no Observatory row; all +0 draws, +0 textures)
1. `meridian-transit` (time): night, 0 <= hour < 1, camera inside the dome. It fires once on entering the gate and
   re-arms when the gate closes. The tube swings to the zenith and the stars brighten.
2. `eyepiece-vantage` (action): click the eyepiece, or `open('eyepiece')`. Gives a pose looking down the tube.
3. `crew-lines` (sequence): open records from 3 different bots in one visit. Lines join each bot's stars. The line
   mesh is always in the scene, at opacity 0 until found.
Rewards are cosmetic or vantage, never money or access. The ids collide with no D17 row (D17 55f4d5fa is pinned).

## Sound hooks (D18 world_sound)
- D18's table has no Observatory rows. `extendSoundTable(table)` returns a copy with a door row (steel) and the three
  discovery rows, using bank cues only. It refuses to override an existing row, and D18's file is not edited.
- `s = obs.attachSound(engine, {THREE})`, then `s.update(dt, clock)` every frame after `obs.fly.update(dt)`. The
  shutter cue fires once as the halves start to move, and not at all on reduced motion or on a skip before they move.
  The fly-in door pass is at the slit, and every discovery is routed once.
- Real D18 engine, muted, on the extended table: `door_steel_open`; meridian-transit 2 plays, eyepiece-vantage 2,
  crew-lines 4; slit pass at frame 136; arrive true; 0 AudioContexts, 0 fetches.

## Tests and planted bugs
- 26 of 26 pass (`outputs/test_output.txt`).
- `mut_d22.py` plants 56 one-line bugs in `observatory_world.js` (shutters, path, budget, light, heartbeat, sky
  validation, picking, discoveries, sound). All 56 are killed, 0 survive, in 136.1 s (`outputs/mutation_output.txt`).
  Each mutant runs in a private copy with its own TMPDIR, removed afterwards.

## Wiring (Ultron for the Tower and World, Phantom for art; not done here)
1. `q = chooseQuality({webgl, lowPower})`. With `'2d'`, show a static Observatory card plus `records()`.
2. `obs = createObservatory(THREE, {quality: q, heartbeat, reducedMotion, art, aspect, sky})`. Build the renderer
   from `obs.renderer()`.
3. Each frame: `obs.fly.update(dt)`, then `s.update(dt, worldClock)` (or `obs.clock(worldClock)` without sound), then
   render. A click calls `obs.pick(origin, dir)`. A key calls `obs.fly.skip()`.
4. D3: `GuardianFrameBudget.attach('tower', budgets, {setQuality: obs.setQuality, getDraws, getTextureBytes})`.
5. The sky needs a real feed of merged drops and settled records with refs. That feed does not exist yet, so the sky
   stays NO DATA until it does.

## UNRUN / NO DATA
- No browser and no GPU on this box, so nothing was rendered or heard. Frame times, real renderer counts, GPU memory
  and the look are NO DATA. All counts come from the r186 scene graph in Node.
- The audible path (AudioContext, HRTF) is D18's, and it is UNRUN in a browser.
- The event feed, World clock, heartbeat feed, Phantom art and Tower placement are not wired. The test sky is a
  synthetic fixture.
- The geometry is a blockout. Near the zenith the slit narrows (sphere strips meet at the pole), and slit clearance
  above 75 degrees elevation is not claimed.
- The 20 ms frames in the D3 test are synthetic.
- The budget row (`tower`), the shutter family (steel), the new discovery and sound rows, and the layout are my
  choices. Ultron, Jake and Phantom should check them.
