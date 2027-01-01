// test_observatory.mjs (D22) - node --test test_observatory.mjs. Real three.js r186 scene graph in Node, no GPU, no browser.
// D19's checks carried to the Observatory (counts printed and pinned, low fallback, runtime switch, art gate, shadow
// caster, heartbeat, dispose, fly-in clamps, D3 wiring, clearance walk, shutters that move during the fly-in), plus
// what is new: the clearance walk measures exact triangle distance (the dome is round, so D19's boxes would not do),
// the star sky lights only for valid logged events, star picking and the direct-open route, three new discoveries at
// +0 draws, and the D18 sound hooks through the real world_sound engine (muted) over the extended table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR = join(HERE, 'vendor', 'three-0.186.1');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const PINS = { [join(VENDOR, 'three.module.js')]: '9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea',
  [join(VENDOR, 'three.core.js')]: '9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6',
  [join(HERE, 'place_core.js')]: 'b94a089524f13fdffcaa5ea474c07bbc8120e28fb4dc3c6fcd69733ea502bfdc' }; // D16, unchanged
for (const [f, h] of Object.entries(PINS)) if (sha(f) !== h) throw new Error('pin mismatch: ' + f);
const THREE = await import(join(VENDOR, 'three.module.js'));
const M = await import(join(HERE, 'observatory_world.js'));
const D3 = process.env.D3_DIR || join(HERE, '..', '..', 'vision_d3', 'frame_budget');
const D17 = process.env.D17_REF || join(HERE, '..', '..', 'vision_d19', 'mint_hall', 'ref', 'discoveries.55f4d5fa.json');
const D18 = process.env.D18_DIR || join(HERE, '..', '..', 'vision_d18', 'world_sound');
const HAVE_D18 = existsSync(join(D18, 'world_sound.js')) && existsSync(join(D18, 'bank', 'manifest.json'));

// Fixture sky (synthetic, test only): 12 bots x 24 events, every slot lit. ts are Slack-style strings.
const ev = (b, j, kind) => ({ id: `b${b}-e${j}`, kind: kind || (j % 2 ? 'drop_merged' : 'record_settled'), ts: `17927${String(b).padStart(2, '0')}${String(100 + j).padStart(3, '0')}.000${String(100 + j)}`, ref: `fixture/b${b}/${j}` });
const FULL = { constellations: Array.from({ length: 12 }, (_, b) => ({ bot: 'bot' + b, events: Array.from({ length: 24 }, (_, j) => ev(b, j)) })) };
// Pinned counts: [draws, main, shadow, textures, texture bytes, verdict]
const PIN = { high: [23, 16, 7, 4, 50331644, 'PASS'], low: [12, 12, 0, 3, 2097148, 'PASS'], highFull: [35, 28, 7, 4, 50331644, 'PASS'], lowFull: [24, 24, 0, 3, 2097148, 'PASS'],
  dispose: { geometries: 17, materials: 13, textures: 3 } };
const fmt = (q, b) => `COUNTS observatory ${q}: draws ${b.draws} (main ${b.mainDraws} + shadow ${b.shadowDraws}) /150, ` +
  `textures ${b.textures}, texture bytes ${b.textureBytes} = ${b.textureMB.toFixed(3)} MB /256, ${b.verdict}`;
const pick = (b) => [b.draws, b.mainDraws, b.shadowDraws, b.textures, b.textureBytes, b.verdict];
const matByName = (scene, name) => { let hit = null; scene.traverse((o) => { if (o.material && o.material['name'] === name) hit = o.material; }); return hit; };
const byMat = (scene, name) => { const out = []; scene.traverse((o) => { if (o.isMesh && o.material['name'] === name) out.push(o); }); return out; };
const lights = (scene, type) => { const out = []; scene.traverse((o) => { if (o.type === type) out.push(o); }); return out; };
function onTextureDispose(scene, skip, fn) {
  const seen = new Set();
  scene.traverse((o) => { const m = o.material && o.material.map; if (m && m !== skip && !seen.has(m)) { seen.add(m); m.addEventListener('dispose', fn); } });
  return seen.size;
}

// ----------------------------------------------------------------- budget, quality, art, heartbeat, dispose
test('three.js r186 and D16 place_core.js pinned by sha256', () => assert.equal(THREE.REVISION, '186'));

test('high budget, empty sky and full sky (12 x 24 stars): counts printed and pinned', () => {
  const b = M.create(THREE).budget(), f = M.create(THREE, { sky: FULL }).budget();
  console.log(fmt('high, sky NO DATA', b));
  console.log(fmt('high, sky full 288 stars', f));
  assert.equal(b.slug, 'observatory');
  assert.deepEqual([pick(b), pick(f)], [PIN.high, PIN.highFull]);
  assert.equal(f.mainDraws - b.mainDraws, M.SKY.max_constellations, 'one draw per lit constellation, no more');
});

test('low fallback: counts printed, below high on every bar; the stars stay (they are the data)', () => {
  const hi = M.create(THREE).budget(), lo = M.create(THREE, { quality: 'low' }).budget(), lf = M.create(THREE, { quality: 'low', sky: FULL });
  console.log(fmt('low, sky NO DATA', lo));
  console.log(fmt('low, sky full 288 stars', lf.budget()));
  assert.deepEqual([pick(lo), pick(lf.budget())], [PIN.low, PIN.lowFull]);
  assert(lo.draws < hi.draws && lo.textures < hi.textures && lo.textureBytes < hi.textureBytes);
  assert.equal(lf.sky().stars, 288);
});

test('runtime switch matches a fresh build both ways; high placeholders are freed', () => {
  const t = M.create(THREE, { sky: FULL });
  let freed = 0;
  assert.equal(onTextureDispose(t.scene, null, () => freed++), M.ART_SLOTS.length);
  t.setQuality('low');
  assert.equal(freed, M.ART_SLOTS.length);
  assert.deepEqual(pick(t.budget()), PIN.lowFull);
  t.setQuality('high');
  assert.deepEqual(pick(t.budget()), PIN.highFull);
  assert.throws(() => t.setQuality('ultra'));
});

test('gate: oversize Phantom art on the plaque fails the place', () => {
  const big = new THREE.Texture();
  big.image = { width: 8192, height: 8192 };
  big.generateMipmaps = true;
  const b = M.create(THREE, { art: { plaque: big } }).budget();
  assert.equal(b.verdict, 'FAIL');
  assert.match(b.reasons[0], /^texture MB 3\d\d\.\d\d >= 256$/);
});

test('start quality and renderer settings', () => {
  assert.deepEqual([undefined, {}, { webgl: false }, { webgl: 'yes' }, { webgl: true, lowPower: true }, { webgl: true }]
    .map(M.chooseQuality), ['2d', '2d', '2d', '2d', 'low', 'high']);
  assert.deepEqual(M.rendererSettings('low'), { antialias: false, pixelRatioMax: 1, shadows: false });
  assert.deepEqual(M.rendererSettings('high'), { antialias: true, pixelRatioMax: 2, shadows: true });
  assert.throws(() => M.rendererSettings('2d'));
  const t = M.create(THREE, { quality: 'low' });
  assert.deepEqual([t.quality(), t.renderer().shadows, t.budget().shadowDraws], ['low', false, 0]);
  assert.equal(M.countBudget(new THREE.Scene()).slug, 'observatory');
});

test('the one shadow caster is the moon through the slit onto the pier: on at high (2048), off at low', () => {
  const casters = (t) => { const out = []; t.scene.traverse((o) => { if (o.isLight && o.castShadow) out.push(o); }); return out; };
  const t = M.create(THREE), on = casters(t);
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'SpotLight');
  assert.deepEqual([on[0].shadow.mapSize.x, on[0].target.position.x, on[0].target.position.z], [2048, 0, 0]);
  const p = on[0].position, el = Math.atan2(p.y - M.DOME.drum_h, p.z) * 180 / Math.PI, az = Math.atan2(p.x, p.z) * 180 / Math.PI;
  assert(p.z > M.DOME.r && Math.abs(az) < M.SLIT.width_deg / 2 && el > 0, 'outside the dome, on the slit side');
  t.setQuality('low');
  assert.equal(casters(t).length, 0);
  t.setQuality('high');
  assert.equal(casters(t).length, 1);
});

test('signal follows the heartbeat only: the red night lamps light for an exact "ok"', () => {
  const t = M.create(THREE), glow = matByName(t.scene, 'glow'), lamps = lights(t.scene, 'PointLight');
  assert.equal(lamps.length, 2);
  assert.deepEqual([t.state().signal, glow.emissive.getHex(), lamps.map((l) => l.intensity)], ['HEARTBEAT STALE', 0, [0, 0]]);
  assert.deepEqual([{ status: 'ok' }, { status: 'OK' }, { status: 'stale' }, null, { status: 'ok' }].map(t.setHeartbeat),
    ['LIT', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'HEARTBEAT STALE', 'LIT']);
  assert.notEqual(glow.emissive.getHex(), 0);
  assert(lamps.every((l) => l.intensity > 0));
  t.setHeartbeat({ status: 'down' });
  assert.deepEqual([t.state().signal, glow.emissive.getHex(), lamps.map((l) => l.intensity)], ['HEARTBEAT STALE', 0, [0, 0]]);
  assert.equal(M.create(THREE, { heartbeat: { status: 'ok' } }).state().signal, 'LIT');
});

test('dispose frees owned GPU objects (dome, drum, shutters and lines included), never caller art', () => {
  const art = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let artFreed = 0, freed = 0, geoFreed = 0;
  art.addEventListener('dispose', () => artFreed++);
  const t = M.create(THREE, { art: { floor: art }, sky: FULL });
  assert.equal(onTextureDispose(t.scene, art, () => freed++), M.ART_SLOTS.length - 1);
  const geos = new Set();
  t.scene.traverse((o) => { if (o.geometry) geos.add(o.geometry); });
  geos.forEach((g) => g.addEventListener('dispose', () => geoFreed++));
  assert.deepEqual(t.dispose(), { ...PIN.dispose, textures: 2 });
  assert.deepEqual([freed, artFreed, geoFreed], [M.ART_SLOTS.length - 1, 0, geos.size]);
  assert.deepEqual(M.create(THREE).dispose(), PIN.dispose);
});

// ----------------------------------------------------------------- fly-in and the shutters
test('fly-in: hitches clamp to 0.1 s, junk dt ignored, reduced motion and skip land on the end pose with the slit open', () => {
  const t = M.create(THREE), f = t.fly;
  assert.equal(t.state().slit, 0);
  assert.equal(f.update(5), 0.1 / M.FLY_IN_SECONDS);
  for (const dt of [NaN, -1, Infinity, '1', undefined]) f.update(dt);
  assert.equal(f.progress(), 0.1 / M.FLY_IN_SECONDS);
  assert.equal(t.state().slit, 0);
  assert.equal(f.skip(), 1);
  assert.deepEqual([t.state().slit, f.done()], [1, true]);
  const r = M.create(THREE, { reducedMotion: true });
  assert(r.fly.done() && r.camera.position.distanceTo(r.fly.end()) < 1e-9);
  assert.equal(r.state().slit, 1);
  assert.deepEqual([0, 0.2, 0.9, 1.6, 9].map((s) => +M.slitOpenAt(s).toFixed(12)), [0, 0, 0.5, 1, 1]);
});

// Exact clearance: every visible solid mesh as world-space triangles (instances included); a point-to-triangle
// distance, with a bounding-sphere skip. userData.solid false (star dust) is not a solid.
function triSets(scene) {
  scene.updateMatrixWorld(true);
  const out = [], m = new THREE.Matrix4(), w = new THREE.Matrix4();
  scene.traverseVisible((o) => {
    if (!(o.isMesh) || o.userData.solid === false) return;
    const g = o.geometry, idx = g.index, pos = g.attributes.position, n = idx ? idx.count : pos.count, local = [];
    for (let i = 0; i < n; i += 3) {
      const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
      local.push([new THREE.Vector3().fromBufferAttribute(pos, a), new THREE.Vector3().fromBufferAttribute(pos, b), new THREE.Vector3().fromBufferAttribute(pos, c)]);
    }
    const count = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < count; k++) out.push({ o, k, local });
  });
  return out;
}
function place(set) {
  const w = set.o.matrixWorld.clone(), m = new THREE.Matrix4();
  if (set.o.isInstancedMesh) { set.o.getMatrixAt(set.k, m); w.multiply(m); }
  const tris = set.local.map(([a, b, c]) => new THREE.Triangle(a.clone().applyMatrix4(w), b.clone().applyMatrix4(w), c.clone().applyMatrix4(w)));
  const s = new THREE.Sphere().setFromPoints(tris.flatMap((t) => [t.a, t.b, t.c]));
  return { o: set.o, tris, s };
}
const tmpV = new THREE.Vector3();
function distTo(placed, p, best) {
  if (placed.s.distanceToPoint(p) >= best) return best;
  for (const t of placed.tris) { t.closestPointToPoint(p, tmpV); best = Math.min(best, tmpV.distanceTo(p)); }
  return best;
}

// Walks the fly-in at 60 fps on the high build with a full sky. Static solids are placed once; the two shutter halves
// are re-placed every frame because they slide while the camera approaches.
function walk(t, o) {
  o = o || {};
  const f = t.fly, cam = t.camera.position, sets = triSets(t.scene), shut = new Set(byMat(t.scene, 'shutter'));
  assert.equal(shut.size, 2);
  const fixed = sets.filter((s) => !shut.has(s.o)).map(place), moving = sets.filter((s) => shut.has(s.o));
  const C = new THREE.Vector3(0, M.DOME.drum_h, 0), R = M.DOME.r;
  let prev = cam.clone(), maxStep = 0, nearStep = 0, crossed = null, frames = 0, minClear = Infinity, where = null, shutMin = Infinity, slitAt3m = null, fail = null, tris = 0;
  fixed.forEach((x) => { tris += x.tris.length; });
  while (!f.done()) {
    f.update(1 / 60);
    frames++;
    t.scene.updateMatrixWorld(true);
    const step = cam.distanceTo(prev), rNow = cam.distanceTo(C), rPrev = prev.distanceTo(C);
    maxStep = Math.max(maxStep, step);
    if (Math.abs(rNow - R) < 2 && cam.y > M.DOME.drum_h) nearStep = Math.max(nearStep, step);
    if (rPrev >= R && rNow < R && cam.y > M.DOME.drum_h) crossed = cam.clone();
    if (slitAt3m === null && rNow < R + 3) slitAt3m = t.state().slit;
    if (M.insideDome(cam)) assert(cam.y > 1 && Math.hypot(cam.x, cam.z) < R, 'inside the dome ' + cam.toArray());
    let d = Infinity;
    for (const x of fixed) d = distTo(x, cam, d);
    for (const s of moving) { const x = distTo(place(s), cam, Infinity); shutMin = Math.min(shutMin, x); d = Math.min(d, x); }
    if (d < minClear) { minClear = d; where = cam.clone(); }
    if (d < 0.15 && !fail) fail = `camera ${d.toFixed(3)} m from a solid at frame ${frames}, ${cam.toArray().map((v) => v.toFixed(2))}`;
    prev = cam.clone();
  }
  if (!o.allowFail) assert(!fail, fail);
  return { crossed, minClear, where, maxStep, nearStep, frames, shutMin, slitAt3m, solids: sets.length, tris, fail, cam };
}

test('fly-in: over the roof -> through the slit -> by the pier, exactly 5 s at 60 fps, 15 cm clear of every triangle, sliding shutters and 288 stars included', () => {
  const t = M.create(THREE, { sky: FULL }), r = walk(t);
  assert.equal(r.frames, M.FLY_IN_SECONDS * 60);
  assert(r.cam.distanceTo(t.fly.end()) < 1e-9);
  assert(r.crossed, 'never crossed the dome');
  const az = Math.atan2(r.crossed.x, r.crossed.z) * 180 / Math.PI;
  assert(Math.abs(az) < M.SLIT.width_deg / 2 - 5, 'through the slit, not the dome: azimuth ' + az);
  assert.equal(r.slitAt3m, 1, 'the shutters are fully open before the camera is within 3 m of the dome');
  // the slit is 5.2 m across where the camera passes, wider than the Mint's 4 m door: the Mint's bar (0.20 m/frame) is kept
  assert(r.maxStep < 3 && r.nearStep < 0.2, [r.maxStep, r.nearStep]);
  const E = t.fly.end(), ep = new THREE.Vector3(...t.eyepiece());
  assert(E.distanceTo(ep) > 1.5 && E.distanceTo(ep) < 3, 'stands back from the eyepiece: ' + E.distanceTo(ep));
  console.log(`FLYIN observatory: frames ${r.frames}, solids ${r.solids} (${r.tris} static triangles), max step ${r.maxStep.toFixed(3)} m, ` +
    `max step within 2 m of the dome ${r.nearStep.toFixed(3)} m, slit crossing ${r.crossed.toArray().map((v) => v.toFixed(2))} (azimuth ${az.toFixed(1)} deg), ` +
    `min clearance ${r.minClear.toFixed(3)} m at ${r.where.toArray().map((v) => v.toFixed(2))}, closest shutter ${r.shutMin.toFixed(3)} m, slit open ${r.slitAt3m} at 3 m out`);
});

test('fly-in: the walk only passes when the shutters really part (shutters held shut are caught)', () => {
  const t = M.create(THREE);
  const pivots = byMat(t.scene, 'shutter').map((m) => m.parent);
  const upd = t.fly.update;
  t.fly.update = (dt) => { const r = upd(dt); pivots.forEach((p) => { p.rotation.y = 0; }); return r; };
  const r = walk(t, { allowFail: true });
  assert(r.fail && r.shutMin < 0.15, 'a shut slit must block the walk');
  // rays from the dome centre: closed, the halves cover the whole slit up to 75 deg elevation; open, the slit is clear
  // of shutter and dome there, and the halves sit beside it over the dome (az +-30 deg). Near the zenith every
  // sphere strip meets at the pole, so the blockout's slit narrows there: above 75 deg is not claimed.
  const C = new THREE.Vector3(0, M.DOME.drum_h, 0), rc = new THREE.Raycaster(), RAD = Math.PI / 180;
  const hits = (t, az, el, mat) => {
    t.scene.updateMatrixWorld(true);
    rc.set(C, new THREE.Vector3(Math.cos(el * RAD) * Math.sin(az * RAD), Math.sin(el * RAD), Math.cos(el * RAD) * Math.cos(az * RAD)));
    return rc.intersectObjects(byMat(t.scene, mat), false).length > 0;
  };
  const grid = []; for (const az of [-19, -10, 0, 10, 19]) for (const el of [2, 15, 30, 45, 60, 75]) grid.push([az, el]);
  const c = M.create(THREE), o = M.create(THREE, { reducedMotion: true });
  assert.deepEqual(grid.filter(([az, el]) => !hits(c, az, el, 'shutter')), [], 'closed: holes in the shutter');
  assert.deepEqual(grid.filter(([az, el]) => hits(o, az, el, 'shutter') || hits(o, az, el, 'dome')), [], 'open: slit blocked');
  assert.deepEqual([-30, 30].map((az) => hits(o, az, 30, 'shutter')), [true, true], 'open halves rest beside the slit');
  assert.deepEqual([-30, 30, 90, 180].map((az) => hits(c, az, 30, 'dome')), [true, true, true, true], 'the dome is closed away from the slit');
});

// ----------------------------------------------------------------- the sky: real events only
test('sky: NO DATA and zero stars without events; a full roster lights 12 x 24, one draw each', () => {
  const t = M.create(THREE);
  assert.deepEqual([t.sky().state, t.sky().stars, t.records().length, t.state().sky], ['NO DATA', 0, 0, 'NO DATA']);
  assert.deepEqual(t.setSky({ constellations: [] }).state, 'NO DATA');
  assert.deepEqual(t.setSky({ constellations: [{ bot: 'a', events: [] }] }), { state: 'NO DATA', constellations: [{ bot: 'a', stars: 0 }], stars: 0, rejected: {}, overflow_stars: 0, overflow_constellations: 0 });
  const s = t.setSky(FULL);
  assert.deepEqual([s.state, s.stars, s.constellations.length], ['LIT', 288, 12]);
  assert.equal(t.budget().mainDraws, PIN.highFull[1]);
  t.setSky(null);
  assert.deepEqual([t.sky().state, t.budget().draws], ['NO DATA', PIN.high[0]], 'clearing the sky drops the stars');
});

test('sky: a star needs an id, a logged-event kind, a real ts and a record ref; anything else is refused and counted', () => {
  const good = ev(0, 0);
  const bad = [null, 'x', { ...good, id: '' }, { ...good, id: 7 }, { ...good, id: 'x'.repeat(81) }, { ...good, kind: 'heartbeat' }, { ...good, kind: undefined },
    { ...good, ts: 'yesterday' }, { ...good, ts: '1792.1' }, { ...good, ts: -1 }, { ...good, ts: NaN }, { ...good, ref: '' }, { ...good, ref: null }, { ...good, ref: 'r'.repeat(201) }];
  const why = bad.map(M.eventProblem);
  assert.deepEqual(why, ['not an object', 'not an object', 'bad id', 'bad id', 'bad id', 'kind not a logged event', 'kind not a logged event',
    'bad ts', 'bad ts', 'bad ts', 'bad ts', 'no record ref', 'no record ref', 'no record ref']);
  assert.deepEqual([M.eventProblem(good), M.eventProblem({ ...good, ts: 1792782486.183819 }), M.eventProblem({ ...good, id: 'x'.repeat(80), ref: 'r'.repeat(200) })], [null, null, null]);
  const s = M.planSky({ constellations: [{ bot: 'v', events: [good, ...bad, { ...good }] }] });
  assert.deepEqual([s.stars, s.rejected], [1, { 'not an object': 2, 'bad id': 3, 'kind not a logged event': 2, 'bad ts': 4, 'no record ref': 3, 'duplicate id': 1 }]);
});

test('sky: newest 24 kept per bot (overflow counted), placed oldest first; 13th bot, bad and repeated bots refused', () => {
  const evs = Array.from({ length: 30 }, (_, j) => ev(3, j));
  const s = M.planSky({ constellations: [{ bot: 'v', events: [...evs].reverse() }] });
  assert.deepEqual([s.stars, s.overflow_stars], [24, 6]);
  assert.deepEqual(s.constellations[0].stars.map((x) => x['id']), evs.slice(6).map((e) => e['id']));
  assert.deepEqual(s.constellations[0].stars.map((x) => x.slot), Array.from({ length: 24 }, (_, j) => j));
  const roster = [...FULL.constellations, { bot: 'bot12', events: [ev(12, 0)] }, { bot: 'bot0', events: [ev(0, 99)] }, { bot: '', events: [] }, { bot: 'b'.repeat(41), events: [] }, null];
  const r = M.planSky({ constellations: roster });
  assert.deepEqual([r.constellations.length, r.overflow_constellations, r.rejected], [12, 1, { 'repeated bot': 1, 'bad bot': 3 }]);
});

test('sky: star slots stay on the sky sphere, inside the dome, no two stars within the pick tolerance of each other', () => {
  const C = [0, M.DOME.drum_h, 0], pts = [];
  for (let c = 0; c < 12; c++) for (let j = 0; j < 24; j++) {
    const p = M.starSlot(c, j);
    assert(Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1], p[2] - C[2]) - M.SKY.r) < 1e-9);
    assert(p[1] > M.DOME.drum_h + 1, 'above the drum');
    pts.push(p);
  }
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]));
  assert(min > M.SKY.pick_tol_m, 'a ray aimed at a star must not fall within tolerance of a neighbour: min spacing ' + min);
  console.log(`SKY observatory: 288 slots on r ${M.SKY.r} m, min star spacing ${min.toFixed(3)} m, pick tolerance ${M.SKY.pick_tol_m} m`);
});

test('click a star -> its flat record; direct-open route lists every lit star newest first; misses return null', () => {
  const t = M.create(THREE, { sky: FULL, reducedMotion: true }), cam = t.camera.position.toArray();
  let hits = 0;
  for (const c of t.sky().constellations) for (let j = 0; j < 24; j++) {
    const ci = Number(c.bot.slice(3)), p = M.starSlot(ci, j), dir = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]];
    const r = t.pick(cam, dir);
    assert.equal(r.kind, 'star');
    assert.deepEqual([r.record.bot, r.record['id']], [c.bot, `b${ci}-e${j}`]);
    assert.equal(r.record.ref, `fixture/b${ci}/${j}`);
    assert.equal(t.pick(p.map((v, i) => v + dir[i]), dir), null, 'a star behind the ray origin is not picked');
    hits++;
  }
  assert.equal(hits, 288);
  assert.equal(t.pick(cam, [0, -1, 0]), null, 'the floor is not a star');
  assert.equal(t.pick(cam, [0, 0.05, 1]), null, 'out of the slit, between constellations');
  const recs = t.records();
  assert.equal(recs.length, 288);
  assert(recs.every((r, i) => i === 0 || Number(recs[i - 1].ts) >= Number(r.ts)));
  assert.deepEqual(Object.keys(recs[0]).sort(), ['bot', 'id', 'kind', 'ref', 'ts']);
  assert.equal(t.open({ bot: 'bot0', id: 'nope' }), null);
  assert.equal(M.create(THREE).pick(cam, [0, 0.6, -1]), null, 'NO DATA sky: nothing to click');
});

// ----------------------------------------------------------------- discoveries (new, not in D17)
const midnight = { hour: 0.5, dayPart: 'night', hoursPastDawn: 18 };

test('discoveries: three new Observatory rows obey D17 rules (reward kinds, never money or access, +0 draws) and collide with no D17 row', { skip: !existsSync(D17) && 'UNRUN: D17 table not found' }, () => {
  const T = JSON.parse(readFileSync(D17, 'utf8'));
  assert.equal(sha(D17), '55f4d5fa13150a7ff53beb7f78cb12e085337883314be708940448bd6f759264');
  assert.equal(T.discoveries.filter((r) => r.place === 'observatory').length, 0, 'D17 has no Observatory row: these are new');
  assert.deepEqual(M.DISCOVERIES.map((d) => [d.n, d['id'], d.trigger.kind]), [[1, 'meridian-transit', 'time'], [2, 'eyepiece-vantage', 'action'], [3, 'crew-lines', 'sequence']]);
  for (const d of M.DISCOVERIES) {
    assert(!T.discoveries.some((r) => r['id'] === d['id']), d['id']);
    assert(T.reward_kinds.includes(d.reward.kind) && d.reward.money === false && d.reward.access === false, d['id']);
    assert(d.trigger.gate.every((g) => T.day_parts.includes(g)));
    assert.deepEqual([d.cost.draw_calls_added, d.cost.new_textures, d.cost.transient], [0, 0, false]);
    assert(d.see && d.hear && d.trigger.how && d.place === 'observatory');
  }
});

test('midnight gate: night, 0 <= hour < 1, camera inside the dome; anything else is closed', () => {
  const inside = new THREE.Vector3(0, 1.9, 3.3), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const g = (c, p) => M.midnightGate(c, p || inside);
  assert.deepEqual([g(midnight), g({ hour: 0, dayPart: 'night' }), g({ hour: 0.999, dayPart: 'night' }), g({ hour: 1, dayPart: 'night' }),
    g({ hour: 23.99, dayPart: 'night' }), g({ hour: 0.5, dayPart: 'dawn' }), g({ hour: '0.5', dayPart: 'night' }), g({ hour: 'midnight', dayPart: 'night' }),
    g(null), g({ dayPart: 'night' }), g(midnight, V(0, 5, 20)), g(midnight, V(0, 11.6, 0)), g(midnight, V(0, 11.4, 0)), g(midnight, V(7.9, 2, 0)), g(midnight, V(8.1, 2, 0)), M.midnightGate(midnight, null)],
  [true, true, true, false, false, false, true, false, false, false, false, false, true, true, false, false]);
});

test('meridian-transit: fires once on entering the gate, re-arms when it closes; tube to the zenith, stars brighten; +0 draws, +0 textures', () => {
  const t = M.create(THREE, { reducedMotion: true, sky: FULL });
  assert.equal(t.clock({ hour: 23.5, dayPart: 'night' }), null);
  const before = pick(t.budget()), starMat = matByName(t.scene, 'star'), dim = starMat.color.clone(), parked = t.vantage();
  const e = t.clock(midnight);
  assert.deepEqual(e, { id: 'meridian-transit', n: 1, position: [0, M.DOME.drum_h + M.DOME.r, 0], hour: 0.5, hoursPastDawn: 18 });
  assert.equal(t.clock({ ...midnight, hour: 0.9 }), null, 'once per midnight');
  const up = t.vantage();
  assert(up.look[1] - up.position[1] > 10 && Math.abs(up.look[2] - up.position[2]) < 1e-6, 'tube at the zenith ' + JSON.stringify(up));
  assert(parked.look[2] < parked.position[2] - 5, 'parked low toward -z');
  assert(starMat.color.r > dim.r && starMat.color.b > dim.b, 'stars brighten');
  assert.deepEqual(pick(t.budget()), before, 'transforms and a colour only');
  t.clock({ hour: 1.2, dayPart: 'night' });
  assert.deepEqual([t.state().midnight, starMat.color.getHex(), t.vantage().look[2] < 0], [false, dim.getHex(), true]);
  assert.notEqual(t.clock(midnight), null, 're-armed for the next midnight');
  // during the fly-in the camera is outside until it passes the slit: the event waits for it
  const f = M.create(THREE);
  let firedAt = null;
  while (!f.fly.done()) { f.fly.update(1 / 60); if (f.clock(midnight) && firedAt === null) firedAt = f.camera.position.clone(); }
  assert(firedAt && firedAt.distanceTo(new THREE.Vector3(0, M.DOME.drum_h, 0)) < M.DOME.r && firedAt.z > 7, firedAt && firedAt.toArray());
});

test('eyepiece-vantage: a click on the eyepiece (or open("eyepiece")) gives a pose looking down the tube; +0 draws', () => {
  const t = M.create(THREE, { reducedMotion: true, sky: FULL }), cam = t.camera.position.toArray(), ep = t.eyepiece(), before = pick(t.budget());
  const r = t.pick(cam, [ep[0] - cam[0], ep[1] - cam[1], ep[2] - cam[2]]);
  assert.equal(r.kind, 'eyepiece');
  assert.deepEqual(r.discovery['id'], 'eyepiece-vantage');
  assert.deepEqual(r.vantage.position, ep);
  const d = r.vantage.look.map((v, i) => v - ep[i]), n = Math.hypot(...d), el = Math.asin(d[1] / n) * 180 / Math.PI;
  assert(Math.abs(el - M.SCOPE.park_deg) < 1e-6 && d[2] < 0, 'looks along the parked tube: elevation ' + el);
  assert.deepEqual(t.open('eyepiece').kind, 'eyepiece');
  assert.deepEqual(pick(t.budget()), before);
});

test('crew-lines: opening records from three different bots shows the lines once; two bots, or one bot three times, do not', () => {
  const t = M.create(THREE, { reducedMotion: true, sky: FULL }), lines = matByName(t.scene, 'lines'), before = pick(t.budget());
  assert.equal(lines.opacity, 0);
  for (let j = 0; j < 3; j++) assert.equal(t.open({ bot: 'bot0', id: `b0-e${j}` }).discovery, null);
  assert.equal(t.open({ bot: 'bot1', id: 'b1-e0' }).discovery, null);
  const r = t.open({ bot: 'bot5', id: 'b5-e7' });
  assert.deepEqual([r.discovery['id'], r.discovery.bots, lines.opacity, t.state().lines], ['crew-lines', ['bot0', 'bot1', 'bot5'], 0.5, true]);
  assert.equal(t.open({ bot: 'bot6', id: 'b6-e0' }).discovery, null, 'once per visit');
  assert.deepEqual(pick(t.budget()), before, 'the line mesh was already drawn at opacity 0');
  let segs = 0;
  t.scene.traverse((o) => { if (o.isLineSegments) segs = o.geometry.attributes.position.count / 2; });
  assert.equal(segs, 12 * 23, '23 segments per 24-star constellation');
});

// ----------------------------------------------------------------- D3 wiring
test('D3 frame_budget wiring: slow p95 flips the Observatory (Tower row) to its low fallback', { skip: !existsSync(join(D3, 'quality_toggle.js')) && 'UNRUN: D3 not found' }, () => {
  const req = createRequire(import.meta.url), FB = req(join(D3, 'quality_toggle.js'));
  const budgets = JSON.parse(readFileSync(join(D3, 'tab_budgets.json'), 'utf8'));
  assert(!budgets.tabs.some((r) => r.slug === 'observatory'), 'D3 has no observatory row; the Tower row is used');
  const b = FB.budgetFor(budgets, M.BUDGET_ROW);
  assert.deepEqual([b.draws_max_exclusive, b.texture_mb_max_exclusive, b.sealed], [M.BUDGET.draws_max_exclusive, M.BUDGET.texture_mb_max_exclusive, false]);
  const t = M.create(THREE, { sky: FULL }), tog = FB.createToggle(b, (q) => t.setQuality(q));
  for (let i = 0; i < b.window_frames; i++) { const c = t.budget(); tog.sample(20, c.draws, c.textureBytes); }
  const s = tog.status();
  assert.deepEqual([t.quality(), s.quality, s.bars.draw_calls, s.bars.texture_mb, s.max_draws], ['low', 'low', true, true, PIN.highFull[0]]);
  assert.equal(t.budget().draws, PIN.lowFull[0]);
  const u = M.create(THREE, { sky: FULL }), tog2 = FB.createToggle(b, (q) => u.setQuality(q));
  for (let i = 0; i < b.window_frames; i++) { const c = u.budget(); tog2.sample(16.7, c.draws, c.textureBytes); }
  assert.equal(u.quality(), 'high', '60 Hz frames keep high');
  console.log(`D3 WIRE observatory (row ${M.BUDGET_ROW}): p95 ${s.p95_ms} ms > ${b.p95_ms_max} -> low; draws ${s.max_draws} -> ${t.budget().draws}, peak ${s.peak_texture_mb.toFixed(3)} MB; 16.7 ms frames stay high`);
});

// ----------------------------------------------------------------- D18 sound hooks
function stub() {
  const calls = [];
  return { calls,
    attachFly: (fly, cam, o) => { calls.push(['attachFly', o.door]); return { update: (dt) => ({ dt }), detach: () => calls.push(['detach']) }; },
    door: (slug, action, pos) => { calls.push(['door', slug, action, pos]); return { cue: 'x' }; },
    discovery: (id, pos, c) => { calls.push(['discovery', id, pos, c]); return { id }; } };
}

test('sound hooks (stub): shutter cue once as the halves start, every discovery once; none on reduced motion or an early skip', () => {
  const t = M.create(THREE, { sky: FULL }), e = stub(), s = t.attachSound(e);
  let doorFrame = null, frame = 0;
  while (!t.fly.done()) { frame++; t.fly.update(1 / 60); const o = s.update(1 / 60, midnight); if (o.door && doorFrame === null) doorFrame = frame; }
  for (let i = 0; i < 30; i++) s.update(1 / 60, midnight);
  t.open('eyepiece');
  ['bot0', 'bot1', 'bot2'].forEach((b, i) => t.open({ bot: b, id: `b${i}-e0` }));
  s.update(1 / 60, midnight);
  assert.deepEqual(s.log(), ['shutter', 'meridian-transit', 'eyepiece-vantage', 'crew-lines']);
  assert.equal(doorFrame, 13, 'the first frame past 0.2 s');
  assert.deepEqual(e.calls[0], ['attachFly', M.SLIT_POS]);
  assert.deepEqual(e.calls.filter((c) => c[0] === 'door'), [['door', 'observatory', 'open', M.SLIT_POS]]);
  const disc = e.calls.filter((c) => c[0] === 'discovery');
  assert.deepEqual(disc.map((c) => c[1]), ['meridian-transit', 'eyepiece-vantage', 'crew-lines']);
  assert.deepEqual([disc[0][2], disc[0][3]], [[0, M.DOME.drum_h + M.DOME.r, 0], { hour: 0.5, hoursPastDawn: 18 }]);
  assert.deepEqual(disc[1][2], t.eyepiece());
  for (const mk of [() => M.create(THREE, { reducedMotion: true }), () => { const x = M.create(THREE); x.fly.update(0.1); x.fly.skip(); return x; }]) {
    const u = mk(), e2 = stub(), s2 = u.attachSound(e2);
    for (let i = 0; i < 20; i++) { u.fly.update(1 / 60); s2.update(1 / 60); }
    assert.deepEqual(s2.log(), []);
  }
  const k = M.create(THREE), e3 = stub(), s3 = k.attachSound(e3);
  k.fly.update(1 / 60); s3.update(1 / 60); k.fly.skip(); s3.update(1 / 60);
  assert.deepEqual(s3.log(), [], 'skip before the shutters move: jump cut, no shutter cue');
  // no sound attached: events are not queued up behind the shell's back (the queue would grow for the whole visit)
  const q = M.create(THREE, { sky: FULL, reducedMotion: true });
  for (let i = 0; i < 50; i++) q.open('eyepiece');
  assert.equal(q.state().pending, 0);
  const e4 = stub(), s4 = q.attachSound(e4);
  s4.update(1 / 60);
  assert.deepEqual(s4.log(), []);
  s4.detach();
  q.open('eyepiece');
  assert.equal(q.state().pending, 0, 'detached: nothing queued');
  const s5 = q.attachSound(stub());
  s5.update(1 / 60);
  assert.deepEqual(s5.log(), [], 'nothing queued while detached');
});

test('extendSoundTable: adds the Observatory rows to a copy, uses bank cues only, refuses to override', { skip: !HAVE_D18 && 'UNRUN: D18 not found' }, () => {
  const table = JSON.parse(readFileSync(join(D18, 'sound_table.json'), 'utf8')), raw = JSON.stringify(table);
  const manifest = JSON.parse(readFileSync(join(D18, 'bank', 'manifest.json'), 'utf8')), cues = new Set(manifest.cues.map((c) => c.cue));
  const x = M.extendSoundTable(table);
  assert.equal(JSON.stringify(table), raw, 'the D18 table is not touched');
  assert.deepEqual([x.doors.length - table.doors.length, x.discoveries.length - table.discoveries.length], [1, 3]);
  assert.equal(x.doors.find((d) => d.slug === 'observatory').family, 'steel');
  for (const r of M.SOUND.discoveries) for (const s of r.steps) assert(cues.has(s.cue), s.cue);
  assert.throws(() => M.extendSoundTable(x), /already has a door row/);
  const y = JSON.parse(raw); y.discoveries.push({ id: 'crew-lines' });
  assert.throws(() => M.extendSoundTable(y), /already has crew-lines/);
});

test('sound hooks against D18: real world_sound engine (muted) on the extended table routes the shutter, the pass and all three discoveries', { skip: !HAVE_D18 && 'UNRUN: D18 not found' }, async () => {
  assert.equal(sha(join(D18, 'world_sound.js')), '0e149c9aac28aa0e8f8b9ff58e8ababf59f10130671625f68133554385ac1ecc');
  assert.equal(sha(join(D18, 'sound_table.json')), '9a918f687faec029cc9b7148fe9e2aab9fd7b0836a9156167dc59fae3a4624f6');
  const WS = await import(join(D18, 'world_sound.js'));
  const table = M.extendSoundTable(JSON.parse(readFileSync(join(D18, 'sound_table.json'), 'utf8')));
  const manifest = JSON.parse(readFileSync(join(D18, 'bank', 'manifest.json'), 'utf8'));
  let opened = 0, fetched = 0;
  class NoAC { constructor() { opened++; throw new Error('muted engine opened a context'); } }
  const eng = WS.createWorldSound({ table, manifest, AudioContext: NoAC, fetch: () => { fetched++; throw new Error('fetch'); }, canPlayType: () => 'probably', baseUrl: 'bank', log: () => {} });
  const t = M.create(THREE, { sky: FULL }), s = t.attachSound(eng, { THREE });
  const outs = [];
  while (!t.fly.done()) { t.fly.update(1 / 60); outs.push(s.update(1 / 60, midnight)); }
  t.open('eyepiece');
  ['bot0', 'bot1', 'bot2'].forEach((b, i) => t.open({ bot: b, id: `b${i}-e0` }));
  outs.push(s.update(1 / 60, midnight));
  const d = outs.find((o) => o.door).door, ds = outs.flatMap((o) => o.discoveries), last = outs[outs.length - 1].fly;
  assert.deepEqual([d.cue, d.family, d.voice], ['door_steel_open', 'steel', null]);
  assert.deepEqual(ds.map((x) => [x['id'], x.spatial, x.reason, x.played]), [['meridian-transit', 'at', 'muted', 0], ['eyepiece-vantage', 'listener', 'muted', 0], ['crew-lines', 'listener', 'muted', 0]]);
  assert.deepEqual(ds.map((x) => x.plays.map((p) => p.cue)), [['bell_low', 'disc_cosmetic'], ['soft_tone', 'disc_vantage'], ['chime_hour', 'chime_hour', 'chime_hour', 'disc_cosmetic']]);
  assert.deepEqual([last.passed, last.arrived], [true, true]);
  const passFrame = outs.findIndex((o) => o.fly.passed) + 1;
  assert.deepEqual([opened, fetched, eng.voices()], [0, 0, 0]);
  // the plain D18 table has no Observatory door: the engine says so instead of guessing a family
  const plain = WS.createWorldSound({ table: JSON.parse(readFileSync(join(D18, 'sound_table.json'), 'utf8')), manifest, AudioContext: NoAC, fetch: () => { throw new Error('fetch'); }, canPlayType: () => 'probably', baseUrl: 'bank', log: () => {} });
  assert.deepEqual(plain.door('observatory', 'open', M.SLIT_POS), { cue: null, reason: 'unknown tab observatory', voice: null });
  console.log(`D18 HOOKS observatory: shutter ${d.cue} (${d.family}), discoveries ${ds.map((x) => x['id'] + ' ' + x.plays.length + ' plays').join(', ')}, ` +
    `slit pass frame ${passFrame}, arrive ${last.arrived}, muted engine opened ${opened} contexts, ${fetched} fetches`);
});
