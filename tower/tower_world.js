// tower_world.js (D9) - Real 3D World place #1: the Tower interior (war room, floor 899). Standalone ES module.
// three.js is passed in (createTower(THREE, opts)); this file imports nothing, opens no network, reads no files.
// Geometry is a blockout. Art comes from Phantom only: opts.art = {screens, floor, table} Textures go in named
// slots; an empty slot gets a flat grey placeholder sized to the quality level, never drawn art.
// Budget: Tower row 6 of tab_budgets.json (D3): draws < 150, live texture MB < 256. countBudget() is an upper
// bound from the scene graph (no frustum culling, shadow pass included); it is not renderer info.
export const TOWER_BUDGET = { slug: 'tower', draws_max_exclusive: 150, texture_mb_max_exclusive: 256 };
export const FLY_IN_SECONDS = 4;
export const ROOM = { x: 12, z: 10, h: 4 }; // half-width, half-depth, height (m); window wall at z = +ROOM.z
const MB = 1048576;
const Q = {
  high: { tex: 1024, atlas: 2048, shadow: 2048, shadows: true, skyline: 400, decor: true, dprMax: 2, antialias: true },
  low: { tex: 256, atlas: 512, shadow: 0, shadows: false, skyline: 0, decor: false, dprMax: 1, antialias: false },
};
const PATH = [[40, 30, 160], [18, 12, 70], [0, 3, 30], [0, 2.4, 16], [0, 2.1, 11], [0, 1.7, 6]];
const LOOK_END = [0, 1.1, 0];

// Start mode from device caps: no WebGL -> '2d' (shell shows the static Tower card), low power -> 'low'.
export function chooseQuality(caps) {
  if (!caps || caps.webgl !== true) return '2d';
  return caps.lowPower === true ? 'low' : 'high';
}

export function rendererSettings(q) {
  const c = Q[q];
  if (!c) throw new Error('quality must be high or low');
  return { antialias: c.antialias, pixelRatioMax: c.dprMax, shadows: c.shadows };
}

export function ease(u) {
  u = Math.min(1, Math.max(0, u));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

// Bytes for one texture: w*h*4 (RGBA8) per level, full mip chain when mipmaps are generated.
export function textureBytes(tex) {
  const im = tex && tex.image;
  if (!im || !(im.width > 0) || !(im.height > 0)) return 0;
  let w = im.width, h = im.height, n = w * h;
  if (tex.generateMipmaps) while (w > 1 || h > 1) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); n += w * h; }
  return n * 4;
}

const SHADOW_DRAWS = { DirectionalLight: 1, SpotLight: 1, PointLight: 6 };

// -> {draws, mainDraws, shadowDraws, textures, textureBytes, textureMB, verdict PASS|FAIL, reasons}
export function countBudget(scene, opts) {
  const shadowsOn = !!(opts && opts.shadows);
  const casters = [], lights = [], texs = new Set();
  let main = 0, shadowBytes = 0, shadowMaps = 0;
  scene.traverseVisible((o) => {
    if (o.isLight && o.castShadow && shadowsOn && SHADOW_DRAWS[o.type]) lights.push(o);
    if (!(o.isMesh || o.isLine || o.isPoints)) return;
    if (o.isInstancedMesh && o.count === 0) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    main += Array.isArray(o.material) ? Math.max(1, o.geometry.groups.length) : 1;
    if (o.castShadow) casters.push(o);
    for (const m of mats) for (const k in m) if (m[k] && m[k].isTexture) texs.add(m[k]);
  });
  let shadow = 0;
  for (const l of lights) {
    shadow += casters.length * SHADOW_DRAWS[l.type];
    shadowBytes += l.shadow.mapSize.x * l.shadow.mapSize.y * 4;
    shadowMaps += 1;
  }
  let bytes = shadowBytes;
  for (const t of texs) bytes += textureBytes(t);
  const r = { draws: main + shadow, mainDraws: main, shadowDraws: shadow, textures: texs.size + shadowMaps,
    textureBytes: bytes, textureMB: bytes / MB, reasons: [] };
  if (!(r.draws < TOWER_BUDGET.draws_max_exclusive)) r.reasons.push('draws ' + r.draws + ' >= 150');
  if (!(r.textureMB < TOWER_BUDGET.texture_mb_max_exclusive)) r.reasons.push('texture MB ' + r.textureMB.toFixed(2) + ' >= 256');
  r.verdict = r.reasons.length ? 'FAIL' : 'PASS';
  return r;
}

export const MULLION_X = Array.from({ length: 12 }, (_, i) => -11 + 2 * i); // gap at x=0 is the fly-in door
export const ART_SLOTS = ['screens', 'floor', 'table'];

function placeholder(THREE, size, slot) {
  const t = new THREE.DataTexture(new Uint8Array(size * size * 4).fill(128), size, size);
  t.name = 'PLACEHOLDER:' + slot;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function instanced(THREE, geo, mat, spots, scale) {
  const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]);
    o.scale.set(...(p[3] || scale || [1, 1, 1]));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  return m;
}

export function createTower(THREE, opts) {
  opts = opts || {};
  let q = opts.quality === 'low' ? 'low' : 'high';
  const art = opts.art || {}, owned = new Map(), mats = {}, geos = [];
  const scene = new THREE.Scene(), decor = new THREE.Group();
  scene.background = new THREE.Color(0x0b0f17);
  const camera = new THREE.PerspectiveCamera(60, opts.aspect || 16 / 9, 0.1, 2000);
  const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); geos.push(g); return g; };
  const std = (k, p) => (mats[k] = new THREE.MeshStandardMaterial(p));
  const add = (parent, mesh, cast) => { mesh.castShadow = !!cast; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
  const { x: X, z: Z, h: H } = ROOM;

  std('floor', { color: 0x2a2f38 }); std('wall', { color: 0x3a404c }); std('table', { color: 0x1c2027 });
  std('screens', { color: 0xffffff, emissive: 0x223344 }); std('frame', { color: 0x14171c });
  std('glass', { color: 0x88aacc, transparent: true, opacity: 0.18 }); std('panel', { color: 0xffffff, emissive: 0xfff2d0 });
  std('chair', { color: 0x30343c }); std('tower', { color: 0x161a22 }); std('city', { color: 0x202633 });
  std('strip', { color: 0x000000, emissive: 0x000000 });
  add(scene, new THREE.Mesh(box(2 * X, 0.1, 2 * Z), mats.floor)).position.set(0, -0.05, 0);
  add(scene, new THREE.Mesh(box(2 * X, 0.1, 2 * Z), mats.wall)).position.set(0, H + 0.05, 0);
  add(scene, new THREE.Mesh(box(2 * X, H, 0.2), mats.wall)).position.set(0, H / 2, -Z - 0.1);
  add(scene, new THREE.Mesh(box(0.2, H, 2 * Z), mats.wall)).position.set(-X - 0.1, H / 2, 0);
  add(scene, new THREE.Mesh(box(0.2, H, 2 * Z), mats.wall)).position.set(X + 0.1, H / 2, 0);
  add(scene, instanced(THREE, box(0.3, H, 0.3), mats.frame, MULLION_X.map((x) => [x, H / 2, Z])), true);
  add(scene, new THREE.Mesh(box(2 * X, H, 0.02), mats.glass)).position.set(0, H / 2, Z);
  add(scene, new THREE.Mesh(box(8, 0.12, 3.6), mats.table), true).position.set(0, 0.95, 0);
  const seats = [];
  for (let i = 0; i < 6; i++) seats.push([-3.75 + 1.5 * i, 0.5, 2.4], [-3.75 + 1.5 * i, 0.5, -2.4]);
  add(scene, instanced(THREE, box(0.6, 1, 0.6), mats.chair, seats), true);
  add(scene, instanced(THREE, box(3.2, 1.8, 0.05), mats.screens, [-8, -4, 0, 4, 8].map((x) => [x, 2.3, -Z + 0.05])));
  add(scene, instanced(THREE, box(2, 0.04, 1), mats.panel, [-6, 0, 6].flatMap((x) => [[x, H - 0.02, -4], [x, H - 0.02, 4]])));
  add(scene, new THREE.Mesh(box(2 * X, 0.25, 0.05), mats.strip)).position.set(0, H + 0.4, Z + 0.15);
  add(scene, new THREE.Mesh(box(2 * X + 1, 40, 2 * Z + 1), mats.tower)).position.set(0, -20.2, 0); // shaft below floor 899
  const city = [];
  for (let i = 0; i < 400; i++) {
    const a = (i * 2.399963) % (2 * Math.PI), r = 120 + (i * 37) % 600, h = 20 + (i * 53) % 140;
    city.push([Math.cos(a) * r, h / 2 - 140, Math.sin(a) * r, [14, h, 14]]);
  }
  add(decor, instanced(THREE, box(1, 1, 1), mats.city, city));
  scene.add(decor);
  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x101015, 0.7));
  const sun = new THREE.DirectionalLight(0xfff0dd, 1.6);
  sun.position.set(30, 40, 60);
  scene.add(sun);

  const slotMat = { screens: 'screens', floor: 'floor', table: 'table' };
  function setQuality(next) {
    const c = Q[next];
    if (!c) throw new Error('quality must be high or low');
    q = next;
    for (const slot of ART_SLOTS) {
      if (owned.has(slot)) owned.get(slot).dispose();
      const t = art[slot] || placeholder(THREE, slot === 'screens' ? c.atlas : c.tex, slot);
      if (art[slot]) owned.delete(slot); else owned.set(slot, t);
      mats[slotMat[slot]].map = t;
      mats[slotMat[slot]].needsUpdate = true;
    }
    decor.visible = c.decor;
    sun.castShadow = c.shadows;
    if (c.shadows) sun.shadow.mapSize.set(c.shadow, c.shadow);
    return q;
  }
  setQuality(q);

  let windows = 'HEARTBEAT STALE';
  function setHeartbeat(hb) {
    windows = hb && hb.status === 'ok' ? 'LIT' : 'HEARTBEAT STALE';
    mats.strip.emissive.setHex(windows === 'LIT' ? 0xffc870 : 0x000000);
    return windows;
  }
  setHeartbeat(opts.heartbeat);

  const fly = createFlyIn(THREE, camera, { reducedMotion: !!opts.reducedMotion });
  return {
    scene, camera, fly, setQuality, setHeartbeat,
    quality: () => q,
    state: () => ({ quality: q, windows, flyIn: fly.progress() }),
    renderer: () => rendererSettings(q),
    budget: () => countBudget(scene, { shadows: Q[q].shadows }),
    dispose() {
      geos.forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      owned.forEach((t) => t.dispose());
      const n = { geometries: geos.length, materials: Object.keys(mats).length, textures: owned.size };
      owned.clear();
      return n;
    },
  };
}

// Fly-in: outside the facade -> through the mullion gap at x=0 -> seated view of the war table, FLY_IN_SECONDS long.
// Reduced motion (or skip()) cuts straight to the end pose. Look target is fixed on the table the whole way.
export function createFlyIn(THREE, camera, opts) {
  const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)));
  const look = new THREE.Vector3(...LOOK_END);
  let t = 0;
  const pose = () => {
    curve.getPoint(ease(t / FLY_IN_SECONDS), camera.position);
    camera.lookAt(look);
    return t / FLY_IN_SECONDS;
  };
  if (opts && opts.reducedMotion) t = FLY_IN_SECONDS;
  pose();
  return {
    update(dt) {
      if (typeof dt === 'number' && isFinite(dt) && dt > 0) t = Math.min(FLY_IN_SECONDS, t + Math.min(dt, 0.1));
      if (FLY_IN_SECONDS - t < 1e-9) t = FLY_IN_SECONDS; // float sums of 1/60 must not cost an extra frame
      return pose();
    },
    skip() { t = FLY_IN_SECONDS; return pose(); },
    progress: () => t / FLY_IN_SECONDS,
    done: () => t >= FLY_IN_SECONDS,
    start: () => new THREE.Vector3(...PATH[0]),
    end: () => new THREE.Vector3(...PATH[PATH.length - 1]),
  };
}
