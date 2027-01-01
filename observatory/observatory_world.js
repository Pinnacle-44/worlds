// observatory_world.js (D22) - Real 3D World place: the Observatory, a dome on the roof of the Tower (Vision's D22 slot).
// Standalone ES module over D16's place_core.js (byte-identical copy); three.js is passed in: createObservatory(THREE, opts).
// No network, no file reads, no storage, no timers. The plan (Vision, 1792783068): each bot is a constellation, and a
// star lights only for a real logged event (a merged drop or a settled record) handed in by the caller with its record
// ref. No events means no stars and the sky reads NO DATA; this module never invents a star.
// Layout (metres, Tower roof at y = 0): a drum of radius 8 and 3.5 m high, a hemispherical dome on it (centre y 3.5)
// with a 40 degree slit facing +z, closed by two steel shutter halves that slide sideways over the dome. Telescope on a
// pier at the centre, parked low toward -z. Inside the dome a sky sphere (radius 7.4) carries up to 12 constellations
// of up to 24 stars each, one instanced draw per constellation.
// Fly-in (5 s): from high over the Tower roof, down to the slit; the shutters part in the first 1.6 s, the camera
// passes the slit, drops inside and stops by the pier. Reduced motion or skip(): shutters open, end pose.
// Heartbeat: the red night lamps light only for an exact 'ok' (HEARTBEAT STALE else), as on every place.
// Discoveries (new here, not in D17; see DISCOVERIES): meridian-transit (night, midnight hour), eyepiece-vantage
// (action), crew-lines (sequence). All +0 draws, +0 textures. Sound hooks: D18 world_sound through attachSound(engine),
// with the Observatory rows added by extendSoundTable(table) since D18's table has no observatory row.
// Art slots (Phantom): plaque (atlas), floor, drum. Budget: no observatory row in D3 tab_budgets.json; the dome sits
// on the Tower, so it runs under row 6 'tower' (draws < 150, MB < 256).
import * as core from './place_core.js';

export const SLUG = 'observatory';
export const BUDGET_ROW = 'tower';
export const BUDGET = { slug: SLUG, draws_max_exclusive: 150, texture_mb_max_exclusive: 256 };
export const FLY_IN_SECONDS = 5;
export const DOME = { r: 8, drum_h: 3.5 }; // dome centre (0, drum_h, 0)
export const SLIT = { width_deg: 40, open_s: [0.2, 1.6], slide_deg: 22 }; // slit centred on +z; each half slides 22 deg
export const SKY = { r: 7.4, max_constellations: 12, max_stars: 24, spread_deg: 12, star_r: 0.08, pick_tol_m: 0.25 };
export const EVENT_KINDS = ['drop_merged', 'record_settled'];
export const SCOPE = { pivot: [0, 2.6, 0], park_deg: 25, back_m: 1.2, front_m: 3.2, tube_r: 0.45 };
export const SLIT_POS = [0, 5.2, 7.8]; // where the camera passes the slit: the D18 door pass and the shutter cue
export const ART_SLOTS = ['plaque', 'floor', 'drum'];
export const QUALITY = {
  high: { ...core.BASE_QUALITY.high, tex: 1024, atlas: 2048, shadow: 2048, decor: true },
  low: { ...core.BASE_QUALITY.low, tex: 256, atlas: 512, shadow: 0, decor: false },
};
// High over the roof -> down to slit height (points bunch at the slit to slow the camera) -> inside -> by the pier.
export const PATH = [[0, 24, 52], [0, 14, 32], [0, 8.2, 19], [0, 6.1, 12.5], [0, 5.55, 10.2], [0, 5.35, 9.1], [0, 5.25, 8.3],
  [0, 5.2, 7.8], [0, 5.12, 7.1], [0, 4.95, 6.2], [0, 4.5, 5.0], [0, 3.4, 4.0], [0, 2.3, 3.5], [0, 1.9, 3.3]];
export const LOOK_END = [0, 3.6, -3];
export const DISCOVERIES = [
  { n: 1, id: 'meridian-transit', name: 'Meridian Transit', place: SLUG,
    trigger: { kind: 'time', gate: ['night'], how: 'night, within the midnight hour, inside the dome.', hour_from: 0, hour_to: 1 },
    see: 'the telescope swings up through the open slit to the zenith and every lit star brightens.',
    hear: 'one low bell, then the cosmetic sting.',
    reward: { kind: 'cosmetic', money: false, access: false },
    cost: { draw_calls_added: 0, new_textures: 0, transient: false, text: '+0 draw calls; the swing is a transform on the existing tube and the brightening is a colour on the existing star material.' } },
  { n: 2, id: 'eyepiece-vantage', name: 'The Eyepiece', place: SLUG,
    trigger: { kind: 'action', gate: [], how: 'action; click the eyepiece, or focus it and press Enter.' },
    see: 'the view drops into the eyepiece and looks along the tube to wherever it points.',
    hear: 'a soft tone, then the vantage sting.',
    reward: { kind: 'vantage', money: false, access: false },
    cost: { draw_calls_added: 0, new_textures: 0, transient: false, text: '+0 draw calls; a camera pose only.' } },
  { n: 3, id: 'crew-lines', name: 'Crew Lines', place: SLUG,
    trigger: { kind: 'sequence', gate: [], how: 'sequence; open records from three different constellations in one visit.' },
    see: "lines draw between each bot's lit stars, so the points read as constellations.",
    hear: 'three rising chimes, then the cosmetic sting.',
    reward: { kind: 'cosmetic', money: false, access: false },
    cost: { draw_calls_added: 0, new_textures: 0, transient: false, text: '+0 draw calls; the line mesh is always in the scene at opacity 0.' } },
];
// D18 sound rows for this place (D18's table has none): the shutter is the steel family, the three discoveries reuse
// bank cues only. Added to a copy of the table by extendSoundTable; D18's file is not edited.
export const SOUND = {
  door: { row: null, slug: SLUG, title: 'Observatory (Tower dome)', family: 'steel' },
  discoveries: [
    { n: 'O1', id: 'meridian-transit', place: SLUG, reward_kind: 'cosmetic', hear: DISCOVERIES[0].hear, spatial: 'at',
      steps: [{ cue: 'bell_low', at_s: 0.0, gain: 1.0, rate: 1.0 }, { cue: 'disc_cosmetic', at_s: 1.6, gain: 0.5, rate: 1.0 }] },
    { n: 'O2', id: 'eyepiece-vantage', place: SLUG, reward_kind: 'vantage', hear: DISCOVERIES[1].hear, spatial: 'listener',
      steps: [{ cue: 'soft_tone', at_s: 0.0, gain: 0.8, rate: 1.0 }, { cue: 'disc_vantage', at_s: 0.4, gain: 0.5, rate: 1.0 }] },
    { n: 'O3', id: 'crew-lines', place: SLUG, reward_kind: 'cosmetic', hear: DISCOVERIES[2].hear, spatial: 'listener',
      steps: [{ cue: 'chime_hour', at_s: 0.0, gain: 0.8, rate: 1.0, repeat: { count: 3, every_s: 0.25 } }, { cue: 'disc_cosmetic', at_s: 0.9, gain: 0.5, rate: 1.0 }] },
  ],
};
export const chooseQuality = core.chooseQuality;
export const rendererSettings = (q) => core.rendererSettings(q, QUALITY);
export const countBudget = (scene, opts) => core.countBudget(scene, { budget: BUDGET, ...(opts || {}) });
const RAD = Math.PI / 180;

// Copy of a D18 sound table with the Observatory door row and discovery rows added. Refuses a table that already has
// any of them (no silent override).
export function extendSoundTable(table) {
  const t = JSON.parse(JSON.stringify(table));
  if ((t.doors || []).some((d) => d.slug === SLUG)) throw new Error('sound table already has a door row for ' + SLUG);
  for (const r of SOUND.discoveries) if ((t.discoveries || []).some((x) => x['id'] === r['id'])) throw new Error('sound table already has ' + r['id']);
  t.doors = (t.doors || []).concat([{ ...SOUND.door }]);
  t.discoveries = (t.discoveries || []).concat(JSON.parse(JSON.stringify(SOUND.discoveries)));
  return t;
}

// 0 closed .. 1 open at fly-in time t seconds.
export function slitOpenAt(t) { return core.ease((t - SLIT.open_s[0]) / (SLIT.open_s[1] - SLIT.open_s[0])); }

export function insideDome(p) {
  if (!p) return false;
  const dy = p.y - DOME.drum_h, hr = Math.hypot(p.x, p.z);
  return p.y > 0 && (p.y <= DOME.drum_h ? hr < DOME.r : Math.hypot(hr, dy) < DOME.r);
}

// The midnight gate: day part 'night', 0 <= hour < 1, camera inside the dome.
export function midnightGate(clock, cam) {
  const h = clock && Number(clock.hour), T = DISCOVERIES[0].trigger;
  return !!clock && clock.dayPart === 'night' && isFinite(h) && h >= T.hour_from && h < T.hour_to && insideDome(cam);
}

// Star slot j of constellation c on the sky sphere (centre (0, drum_h, 0)): constellations 30 deg apart in azimuth at
// elevations 35 / 55 alternating; stars on a golden-angle spiral within spread_deg of the constellation centre.
export function starSlot(c, j) {
  const az = (c * 30 + 15) * RAD, el = (c % 2 ? 55 : 35) * RAD;
  const rr = SKY.spread_deg * Math.sqrt((j + 0.5) / SKY.max_stars) * RAD, a = j * 2.399963;
  const sAz = az + rr * Math.cos(a) / Math.cos(el), sEl = el + rr * Math.sin(a);
  return [SKY.r * Math.cos(sEl) * Math.sin(sAz), DOME.drum_h + SKY.r * Math.sin(sEl), SKY.r * Math.cos(sEl) * Math.cos(sAz)];
}

const SLACK_TS = /^\d{10}\.\d{6}$/;
// null when the event can light a star, else the reason it can't.
export function eventProblem(e) {
  if (!e || typeof e !== 'object') return 'not an object';
  if (typeof e['id'] !== 'string' || !e['id'] || e['id'].length > 80) return 'bad id';
  if (EVENT_KINDS.indexOf(e.kind) < 0) return 'kind not a logged event';
  const ts = typeof e.ts === 'string' && SLACK_TS.test(e.ts) ? Number(e.ts) : (typeof e.ts === 'number' ? e.ts : NaN);
  if (!(isFinite(ts) && ts > 0)) return 'bad ts';
  if (typeof e.ref !== 'string' || !e.ref || e.ref.length > 200) return 'no record ref';
  return null;
}

// sky: {constellations: [{bot, events: [{id, kind, ts, ref}]}]} -> the stars to light, plus what was refused.
// Per bot: bad events and duplicate ids are refused; the newest max_stars are kept (overflow counted), placed oldest
// first in slot order. Bots past max_constellations, bad names and repeats are refused whole.
export function planSky(sky) {
  const out = { constellations: [], stars: 0, rejected: {}, overflow_stars: 0, overflow_constellations: 0, state: 'NO DATA' };
  const reject = (why) => { out.rejected[why] = (out.rejected[why] || 0) + 1; };
  const list = sky && Array.isArray(sky.constellations) ? sky.constellations : [];
  const seenBots = new Set();
  for (const c of list) {
    const bot = c && c.bot;
    if (typeof bot !== 'string' || !bot || bot.length > 40) { reject('bad bot'); continue; }
    if (seenBots.has(bot)) { reject('repeated bot'); continue; }
    if (out.constellations.length >= SKY.max_constellations) { out.overflow_constellations++; continue; }
    seenBots.add(bot);
    const ids = new Set(), ok = [];
    for (const e of (c && Array.isArray(c.events) ? c.events : [])) {
      const why = eventProblem(e);
      if (why) { reject(why); continue; }
      if (ids.has(e['id'])) { reject('duplicate id'); continue; }
      ids.add(e['id']);
      ok.push({ bot, id: e['id'], kind: e.kind, ts: e.ts, ref: e.ref, t: Number(e.ts) });
    }
    ok.sort((a, b) => b.t - a.t);
    out.overflow_stars += Math.max(0, ok.length - SKY.max_stars);
    const kept = ok.slice(0, SKY.max_stars).reverse();
    const ci = out.constellations.length;
    out.constellations.push({ bot, index: ci, stars: kept.map((s, j) => ({ ...s, slot: j, pos: starSlot(ci, j) })) });
    out.stars += kept.length;
  }
  if (out.stars > 0) out.state = 'LIT';
  return out;
}

let parts = null; // set by build, read by createObservatory (one build per createPlace call, synchronous)

function build(k) {
  const { THREE, scene, decor, std, add, box, cyl, sphere, instanced, mats } = k;
  const R = DOME.r, H = DOME.drum_h, W = SLIT.width_deg * RAD, extra = [];
  const own = (g) => { extra.push(g); return g; };
  std('floor', { color: 0x6e6a64 }); std('drum', { color: 0xd9d6cf, side: THREE.DoubleSide }); std('plaque', { color: 0xffffff, emissive: 0x0c0c10 });
  std('dome', { color: 0xe8e6e0, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide });
  std('shutter', { color: 0x9aa0a8, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide });
  std('pier', { color: 0x5b5e63 }); std('scope', { color: 0xf2f2f0, metalness: 0.4, roughness: 0.35 }); std('brass', { color: 0xb08d3c, metalness: 0.8, roughness: 0.35 });
  std('glow', { color: 0x200808, emissive: 0x000000 }); std('iron', { color: 0x2c2f33, metalness: 0.6, roughness: 0.6 });
  mats.star = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
  mats.dust = new THREE.MeshBasicMaterial({ color: 0x8890a0 });
  mats.lines = new THREE.LineBasicMaterial({ color: 0xc8d8ff, transparent: true, opacity: 0, depthWrite: false });
  Object.keys(mats).forEach((n) => { mats[n].name = n; });
  // the Tower roof (art slot floor) and the drum, an open cylinder seen from inside and out
  add(scene, new THREE.Mesh(box(30, 0.4, 30), mats.floor)).position.set(0, -0.2, 0);
  add(scene, new THREE.Mesh(own(new THREE.CylinderGeometry(R, R, H, 48, 1, true)), mats.drum), true).position.set(0, H / 2, 0);
  // the dome: a hemisphere with the slit (W wide, centred on +z, phi = 90 deg in three.js) left out
  add(scene, new THREE.Mesh(own(new THREE.SphereGeometry(R, 48, 16, Math.PI / 2 + W / 2, 2 * Math.PI - W, 0, Math.PI / 2)), mats.dome), true).position.set(0, H, 0);
  // the shutters: two strips W/2 wide just outside the dome; each turns about the dome axis to slide off the slit
  const halves = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, H, 0);
    scene.add(pivot);
    const g = own(new THREE.SphereGeometry(R + 0.15, 6, 16, s < 0 ? Math.PI / 2 - W / 2 : Math.PI / 2, W / 2, 0, Math.PI / 2));
    add(pivot, new THREE.Mesh(g, mats.shutter), true);
    return { pivot, s };
  });
  // telescope: pier, fork, tube on a tilt group at the pivot (local +y along the optical axis), eyepiece at the back
  add(scene, new THREE.Mesh(cyl(0.5, 0.6, 1.6, 16), mats.pier), true).position.set(0, 0.8, 0);
  add(scene, instanced(box(0.2, 1.2, 0.5), mats.iron, [[-0.75, 2.2, 0], [0.75, 2.2, 0]]), true);
  const tilt = new THREE.Group();
  tilt.position.set(...SCOPE.pivot);
  scene.add(tilt);
  const L = SCOPE.back_m + SCOPE.front_m;
  add(tilt, new THREE.Mesh(cyl(SCOPE.tube_r, SCOPE.tube_r * 0.9, L, 20), mats.scope), true).position.set(0, (SCOPE.front_m - SCOPE.back_m) / 2, 0);
  const eyepiece = add(tilt, new THREE.Mesh(cyl(0.08, 0.1, 0.3, 10), mats.brass));
  eyepiece.position.set(0, -SCOPE.back_m - 0.15, 0);
  // the key plaque on the drum wall (art slot, atlas) and the two red night lamps
  add(scene, new THREE.Mesh(box(1.6, 1.0, 0.05), mats.plaque)).position.set(0, 1.6, -R + 0.3);
  add(scene, instanced(box(0.3, 0.2, 0.2), mats.glow, [[-5.6, 2.6, -5.6], [5.6, 2.6, -5.6]]));
  // the sky: one InstancedMesh per constellation (count 0 until real events arrive), and one line mesh for crew-lines
  const starGeo = sphere(SKY.star_r);
  const skyMeshes = [];
  for (let c = 0; c < SKY.max_constellations; c++) {
    const m = new THREE.InstancedMesh(starGeo, mats.star, SKY.max_stars);
    m.count = 0;
    m['name'] = 'constellation-' + c;
    m.userData.solid = true;
    scene.add(m);
    skyMeshes.push(m);
  }
  const lines = new THREE.LineSegments(own(new THREE.BufferGeometry()), mats.lines);
  lines['name'] = 'crew-lines';
  scene.add(lines);
  // decor (hidden on low): parapet round the roof, catwalk ring and its posts inside the drum, faint star dust
  add(decor, instanced(box(1, 1, 1), mats.pier, [[0, 0.5, -15, [30, 1, 0.3]], [0, 0.5, 15, [30, 1, 0.3]], [-15, 0.5, 0, [0.3, 1, 30]], [15, 0.5, 0, [0.3, 1, 30]]]));
  const ring = [], posts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) * 15 * RAD;
    ring.push([7.5 * Math.sin(a), 3.0, 7.5 * Math.cos(a), [0.8, 0.08, 1.9]]);
    posts.push([7.05 * Math.sin(a), 3.5, 7.05 * Math.cos(a)]);
  }
  add(decor, instanced(box(1, 1, 1), mats.iron, ring));
  add(decor, instanced(box(0.05, 1.0, 0.05), mats.iron, posts));
  const dust = [];
  for (let i = 0; i < 300; i++) {
    const az = i * 137.508 * RAD, el = (12 + ((i * 53) % 70)) * RAD;
    dust.push([SKY.r * 1.02 * Math.cos(el) * Math.sin(az), H + SKY.r * 1.02 * Math.sin(el), SKY.r * 1.02 * Math.cos(el) * Math.cos(az)]);
  }
  const dm = add(decor, instanced(sphere(0.03), mats.dust, dust));
  dm.userData.solid = false;
  // lights: fill, two red night lamps (no shadow), the moon through the slit onto the pier (the shadow caster)
  scene.add(new THREE.HemisphereLight(0x8090c0, 0x202024, 0.35));
  const lamps = [-5.6, 5.6].map((x) => { const l = new THREE.PointLight(0xff3020, 0, 14); l.position.set(x, 2.4, -5.2); scene.add(l); return l; });
  const moon = new THREE.SpotLight(0xc8d4ff, 1.5, 40, Math.PI / 10, 0.3);
  moon.position.set(0, 16, 16);
  moon.target.position.set(0, 0, 0);
  scene.add(moon, moon.target);
  parts = { halves, tilt, eyepiece, skyMeshes, lines, mats, extra };
  return {
    light: moon,
    lit: (on) => { mats.glow.emissive.setHex(on ? 0xff2010 : 0x000000); lamps.forEach((l) => { l.intensity = on ? 0.9 : 0; }); },
  };
}

const DEF = {
  slug: SLUG, budget: BUDGET, quality: QUALITY, slots: { plaque: 'plaque', floor: 'floor', drum: 'drum' },
  atlasSlots: ['plaque'], path: PATH, look: LOOK_END, flySeconds: FLY_IN_SECONDS, background: 0x0b1020, far: 600, build,
};

export function createObservatory(THREE, opts) {
  opts = opts || {};
  parts = null;
  const p = core.createPlace(THREE, DEF, opts);
  const { halves, tilt, eyepiece, skyMeshes, lines, mats, extra } = parts;
  parts = null;
  const base = p.fly, o3 = new THREE.Object3D();
  let slit = -1, midnight = false, sky = planSky(null), opened = new Set(), linesOn = false;
  const pending = []; // discovery events waiting for the sound hook (only kept while one is attached)
  let listening = false;
  function setSlit(u) {
    slit = Math.min(1, Math.max(0, u));
    for (const { pivot, s } of halves) pivot.rotation.y = s * slit * SLIT.slide_deg * RAD;
    return slit;
  }
  function setScope(deg) { tilt.rotation.x = -(90 - deg) * RAD; tilt.updateMatrixWorld(true); }
  setScope(SCOPE.park_deg);
  setSlit(slitOpenAt(base.progress() * FLY_IN_SECONDS));
  const fly = {
    ...base,
    update(dt) { const r = base.update(dt); setSlit(slitOpenAt(base.progress() * FLY_IN_SECONDS)); return r; },
    skip() { const r = base.skip(); setSlit(1); return r; },
  };
  // Lights the stars for real events only. Returns the plan summary (no positions).
  function setSky(s) {
    sky = planSky(s);
    skyMeshes.forEach((m) => { m.count = 0; });
    const seg = [];
    for (const c of sky.constellations) {
      const m = skyMeshes[c.index];
      c.stars.forEach((st, j) => { o3.position.set(...st.pos); o3.updateMatrix(); m.setMatrixAt(j, o3.matrix); if (j) seg.push(...c.stars[j - 1].pos, ...st.pos); });
      m.count = c.stars.length;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
    lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    lines.geometry.computeBoundingSphere();
    return summary();
  }
  function summary() {
    return { state: sky.state, constellations: sky.constellations.map((c) => ({ bot: c.bot, stars: c.stars.length })), stars: sky.stars,
      rejected: { ...sky.rejected }, overflow_stars: sky.overflow_stars, overflow_constellations: sky.overflow_constellations };
  }
  // Every lit star's flat record, newest first: the direct-open route for reduced motion, keyboard and screen readers.
  function records() {
    const all = [];
    for (const c of sky.constellations) for (const s of c.stars) all.push({ bot: s.bot, id: s['id'], kind: s.kind, ts: s.ts, ref: s.ref });
    return all.sort((a, b) => Number(b.ts) - Number(a.ts));
  }
  function eyepiecePos() { p.scene.updateMatrixWorld(true); return eyepiece.getWorldPosition(new THREE.Vector3()); }
  function vantage() {
    const d = new THREE.Vector3(0, 1, 0).applyQuaternion(tilt.getWorldQuaternion(new THREE.Quaternion()));
    const at = eyepiecePos();
    return { position: at.toArray(), look: at.clone().addScaledVector(d, SCOPE.back_m + SCOPE.front_m + 10).toArray() };
  }
  function discover(i, extraFields) {
    const D = DISCOVERIES[i], ev = { id: D['id'], n: D.n, ...extraFields };
    if (listening) pending.push(ev);
    return ev;
  }
  // Opens a record (or the eyepiece). target: {bot, id} for a star, or 'eyepiece'. Returns what the shell shows.
  function open(target) {
    if (target === 'eyepiece') return { kind: 'eyepiece', vantage: vantage(), discovery: discover(1, { vantage: vantage() }) };
    const c = target && sky.constellations.find((x) => x.bot === target.bot);
    const s = c && c.stars.find((x) => x['id'] === target['id']);
    if (!s) return null;
    opened.add(c.bot);
    const out = { kind: 'star', record: { bot: s.bot, id: s['id'], kind: s.kind, ts: s.ts, ref: s.ref }, discovery: null };
    if (!linesOn && opened.size >= 3) { linesOn = true; mats.lines.opacity = 0.5; out.discovery = discover(2, { bots: [...opened] }); }
    return out;
  }
  // Click: origin and direction (world). Nearest star within pick_tol_m of the ray (in front), else the eyepiece if the
  // ray passes within 0.3 m of it, else null.
  function pick(origin, dir) {
    const O = new THREE.Vector3(...origin), Dn = new THREE.Vector3(...dir).normalize(), v = new THREE.Vector3();
    let best = null;
    for (const c of sky.constellations) for (const s of c.stars) {
      v.set(...s.pos).sub(O);
      const along = v.dot(Dn);
      if (along <= 0) continue;
      const off = Math.sqrt(Math.max(0, v.lengthSq() - along * along));
      if (off <= SKY.pick_tol_m && (!best || off < best.off - 1e-9 || (Math.abs(off - best.off) <= 1e-9 && along < best.along))) best = { off, along, bot: c.bot, id: s['id'] };
    }
    if (best) return open({ bot: best.bot, id: best['id'] });
    v.copy(eyepiecePos()).sub(O);
    const along = v.dot(Dn);
    if (along > 0 && Math.sqrt(Math.max(0, v.lengthSq() - along * along)) <= 0.3) return open('eyepiece');
    return null;
  }
  // World clock in, once a frame: {hour, dayPart, hoursPastDawn}. Returns the meridian-transit event once on entering
  // the midnight gate (re-arms when it closes), else null. The tube and the star colour follow the gate.
  function clock(c) {
    const now = midnightGate(c, p.camera.position), fired = now && !midnight;
    midnight = now;
    setScope(now ? 90 : SCOPE.park_deg);
    mats.star.color.setHex(now ? 0xffffff : 0xfff1c8);
    if (now) mats.star.color.multiplyScalar(1.6);
    return fired ? discover(0, { position: [0, DOME.drum_h + DOME.r, 0], hour: Number(c.hour), hoursPastDawn: c.hoursPastDawn }) : null;
  }
  // D18 world_sound hooks. engine: createWorldSound over extendSoundTable(table). Call update(dt, clock) once per frame
  // after fly.update. Shutter: door('observatory', 'open') once when the halves start to move (none on reduced motion
  // or a skip). Fly-in: attachFly with the door at the slit. Discoveries: every event raised since the last update.
  function attachSound(engine, o) {
    const a = engine.attachFly(fly, p.camera, { door: SLIT_POS, THREE: (o && o.THREE) || null });
    let started = slit > 0 || fly.done(), prev = slit;
    const log = [];
    pending.length = 0;
    listening = true;
    return {
      update(dt, c) {
        const out = { fly: a.update(dt), door: null, discoveries: [] };
        if (!started && slit > 0 && prev === 0 && !fly.done()) { out.door = engine.door(SLUG, 'open', SLIT_POS); log.push('shutter'); }
        if (slit > 0 || fly.done()) started = true;
        prev = slit;
        if (c) clock(c);
        while (pending.length) {
          const ev = pending.shift();
          out.discoveries.push(engine.discovery(ev['id'], ev.position || eyepiecePos().toArray(), { hour: ev.hour, hoursPastDawn: ev.hoursPastDawn }));
          log.push(ev['id']);
        }
        return out;
      },
      detach: () => { listening = false; pending.length = 0; return a.detach(); },
      log: () => log.slice(),
    };
  }
  setSky(opts.sky);
  return {
    ...p, fly, clock, attachSound, setSky, records, pick, open, vantage,
    sky: summary,
    eyepiece: () => eyepiecePos().toArray(),
    state: () => ({ ...p.state(), slit, midnight, sky: sky.state, stars: sky.stars, lines: linesOn, pending: pending.length }),
    dispose() { const n = p.dispose(); extra.forEach((g) => g.dispose()); return { ...n, geometries: n.geometries + extra.length }; },
  };
}
export const create = createObservatory;
