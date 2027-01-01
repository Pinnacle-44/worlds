// place_core.js (D16) - shared core for the Real 3D World places (Bunker and Lab here; D9's Tower keeps its own copy).
// Imports nothing: three.js is passed in. No network, no file reads, no storage, no timers.
// A place module hands in a definition (slug, budget row, quality table, art slots, fly-in path, build) and gets
// back the same handle as D9's createTower: {scene, camera, fly, setQuality, setHeartbeat, quality, state,
// renderer, budget, dispose}. Geometry is blockout. Art comes from Phantom only, through named slots; an empty
// slot gets a flat grey placeholder sized to the quality level, never drawn art.
// countBudget() is an upper bound from the scene graph (no frustum culling, shadow pass included); not renderer info.
export const MB = 1048576;
export const DEFAULT_BUDGET = { slug: 'place', draws_max_exclusive: 150, texture_mb_max_exclusive: 256 };
// Per-quality renderer settings shared by every place; each place adds tex/atlas/shadow/decor on top.
export const BASE_QUALITY = {
  high: { dprMax: 2, antialias: true, shadows: true },
  low: { dprMax: 1, antialias: false, shadows: false },
};

// Start mode from device caps: no WebGL -> '2d' (the shell shows the static tab card), low power -> 'low'.
export function chooseQuality(caps) {
  if (!caps || caps.webgl !== true) return '2d';
  return caps.lowPower === true ? 'low' : 'high';
}

export function rendererSettings(q, table) {
  const c = (table || BASE_QUALITY)[q];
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
// opts.shadows: count the shadow pass. opts.budget: the tab's row (defaults to 150 draws / 256 MB).
export function countBudget(scene, opts) {
  const shadowsOn = !!(opts && opts.shadows), B = (opts && opts.budget) || DEFAULT_BUDGET;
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
  const r = { slug: B.slug, draws: main + shadow, mainDraws: main, shadowDraws: shadow, textures: texs.size + shadowMaps,
    textureBytes: bytes, textureMB: bytes / MB, reasons: [] };
  if (!(r.draws < B.draws_max_exclusive)) r.reasons.push('draws ' + r.draws + ' >= ' + B.draws_max_exclusive);
  if (!(r.textureMB < B.texture_mb_max_exclusive)) r.reasons.push('texture MB ' + r.textureMB.toFixed(2) + ' >= ' + B.texture_mb_max_exclusive);
  r.verdict = r.reasons.length ? 'FAIL' : 'PASS';
  return r;
}

export function placeholder(THREE, size, slot) {
  const t = new THREE.DataTexture(new Uint8Array(size * size * 4).fill(128), size, size);
  t.name = 'PLACEHOLDER:' + slot;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// spots: [x, y, z] or [x, y, z, [sx, sy, sz]]; one InstancedMesh, one draw.
export function instanced(THREE, geo, mat, spots, scale) {
  const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]);
    o.scale.set(...(p[3] || scale || [1, 1, 1]));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  return m;
}

// Fly-in along a Catmull-Rom path with a cubic ease, o.seconds long; look target fixed the whole way.
// Reduced motion (or skip()) cuts straight to the end pose. One dt is capped at 0.1 s, so a hitch can't jump the camera.
export function createFlyIn(THREE, camera, o) {
  const S = o.seconds, curve = new THREE.CatmullRomCurve3(o.path.map((p) => new THREE.Vector3(...p)));
  const look = new THREE.Vector3(...o.look);
  let t = 0;
  const pose = () => {
    curve.getPoint(ease(t / S), camera.position);
    camera.lookAt(look);
    return t / S;
  };
  if (o.reducedMotion) t = S;
  pose();
  return {
    update(dt) {
      if (typeof dt === 'number' && isFinite(dt) && dt > 0) t = Math.min(S, t + Math.min(dt, 0.1));
      if (S - t < 1e-9) t = S; // float sums of 1/60 must not cost an extra frame
      return pose();
    },
    skip() { t = S; return pose(); },
    progress: () => t / S,
    done: () => t >= S,
    seconds: () => S,
    start: () => new THREE.Vector3(...o.path[0]),
    end: () => new THREE.Vector3(...o.path[o.path.length - 1]),
  };
}

// def: {slug, budget, quality: {high, low}, slots: {artSlot: materialKey}, atlasSlots: [...], path, look, flySeconds,
//       background, build(kit) -> {light (the one shadow-casting light, or null), lit(on: boolean)}}
export function createPlace(THREE, def, opts) {
  opts = opts || {};
  const Q = def.quality, art = opts.art || {}, owned = new Map(), mats = {}, geos = [];
  let q = opts.quality === 'low' ? 'low' : 'high';
  const scene = new THREE.Scene(), decor = new THREE.Group();
  decor.name = 'decor';
  scene.background = new THREE.Color(def.background);
  const camera = new THREE.PerspectiveCamera(def.fov || 60, opts.aspect || 16 / 9, 0.1, def.far || 2000);
  const geo = (g) => { geos.push(g); return g; };
  const kit = {
    THREE, scene, decor, mats,
    box: (w, h, d) => geo(new THREE.BoxGeometry(w, h, d)),
    cyl: (rt, rb, h, n) => geo(new THREE.CylinderGeometry(rt, rb, h, n || 12)),
    sphere: (r) => geo(new THREE.SphereGeometry(r, 12, 8)),
    std: (k, p) => (mats[k] = new THREE.MeshStandardMaterial(p)),
    add: (parent, mesh, cast) => { mesh.castShadow = !!cast; mesh.receiveShadow = true; parent.add(mesh); return mesh; },
    instanced: (g, mat, spots, scale) => instanced(THREE, g, mat, spots, scale),
  };
  const built = def.build(kit) || {};
  scene.add(decor);
  const light = built.light || null;

  function setQuality(next) {
    const c = Q[next];
    if (!c) throw new Error('quality must be high or low');
    q = next;
    for (const slot of Object.keys(def.slots)) {
      if (owned.has(slot)) owned.get(slot).dispose();
      const t = art[slot] || placeholder(THREE, def.atlasSlots.indexOf(slot) >= 0 ? c.atlas : c.tex, slot);
      if (art[slot]) owned.delete(slot); else owned.set(slot, t);
      mats[def.slots[slot]].map = t;
      mats[def.slots[slot]].needsUpdate = true;
    }
    decor.visible = c.decor;
    if (light) {
      light.castShadow = c.shadows;
      if (c.shadows) light.shadow.mapSize.set(c.shadow, c.shadow);
    }
    return q;
  }
  setQuality(q);

  let signal = 'HEARTBEAT STALE';
  function setHeartbeat(hb) {
    signal = hb && hb.status === 'ok' ? 'LIT' : 'HEARTBEAT STALE';
    if (built.lit) built.lit(signal === 'LIT');
    return signal;
  }
  setHeartbeat(opts.heartbeat);

  const fly = createFlyIn(THREE, camera, { path: def.path, look: def.look, seconds: def.flySeconds, reducedMotion: !!opts.reducedMotion });
  return {
    slug: def.slug, scene, camera, fly, setQuality, setHeartbeat,
    quality: () => q,
    state: () => ({ slug: def.slug, quality: q, signal, flyIn: fly.progress() }),
    renderer: () => rendererSettings(q, Q),
    budget: () => countBudget(scene, { shadows: Q[q].shadows, budget: def.budget }),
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
