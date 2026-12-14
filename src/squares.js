import { slim } from './device.js';
// Map squares: the unit the city is built, removed and built again in.
// Every building, road and tree belongs to exactly one square (by one fixed point of it), so a square can be made alone and always comes out the same.
export const SQSIZE = 800;
export const sqKey = (x, z) => Math.floor(x / SQSIZE) + ',' + Math.floor(z / SQSIZE);
export const sqBox = key => { const [i, j] = key.split(',').map(Number); return { x0: i * SQSIZE, z0: j * SQSIZE, x1: (i + 1) * SQSIZE, z1: (j + 1) * SQSIZE }; };
// While one square is being built again, SQ.only holds its key and the builders skip everything else.
export const SQ = { only: null, later: null };
// The squares along the lines to Shorncliffe and Petrie, north of Nundah. They are not built at the start: their houses and trees are made when the view comes near, and taken out again when it goes away.
// Their ground, roads and railway are always there.
export const laterSquare = key => { const [i, j] = key.split(',').map(Number); return j <= -10 && i <= 13; };
export const mine = (x, z) => !SQ.only || SQ.only === sqKey(x, z);

// The builders that can make one square alone, and the late steps that change a square's meshes after they are made (station roofs, room for trains).
const makers = [], fixers = [], goners = [];
export const squareMaker = fn => { makers.push(fn); };          // fn(scene) adds the meshes of the square in SQ.only
export const squareFixer = fn => { fixers.push(fn); };          // fn(mesh) is run on every square mesh, at the start and after each rebuild
export const fixSquareMesh = m => { for (const f of fixers) f(m); };
export const squareGone = fn => { goners.push(fn); };          // fn(key) is told when a square is taken out

export function squaresOf(scene) { const by = new Map(); for (const o of scene.children) { const k = o.userData.sq; if (!k) continue; let l = by.get(k); if (!l) by.set(k, l = []); l.push(o); } return by; }
// Take a square out of the scene and give its memory back. Shared materials and pictures stay.
export function removeSquare(scene, key) { let n = 0; for (const o of [...scene.children]) if (o.userData.sq === key) { scene.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose();      // an instanced mesh shares its shape with every other square: only its own list of places goes
    if (o.userData.ownMap) { o.material.map?.dispose(); o.material.dispose(); } n++; } for (const f of goners) f(key); return n; }
// Build one square again from the map data.
// part: build with only one of the builders (0, 1, 2 ...), to spread the work over several frames.
export function buildSquare(scene, key, part = -1) { SQ.only = key; try { const before = new Set(scene.children); makers.forEach((f, i) => { if (part < 0 || part === i) f(scene); }); const made = scene.children.filter(o => !before.has(o)); for (const m of made) { m.userData.sq = key; fixSquareMesh(m); if (m.isMesh && !m.isInstancedMesh) { m.matrixAutoUpdate = false; m.updateMatrix(); slim(m.geometry); } } return made; } finally { SQ.only = null; } }
export const squareParts = () => makers.length;
export function lazySquares(scene, camera, controls, S, radius) {
  const all = new Map(); for (const b of S.buildings) { const k = sqKey(b.p[0][0], b.p[0][1]); if (SQ.later?.(k) && !all.has(k)) { const q = sqBox(k); all.set(k, { on: false, x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 }); } }
  const st = { radius, total: all.size, loaded: 0, builds: 0, removes: 0, worst: 0, near: 0 }; let tick = 0, cur = null; const C = camera.position, T = controls.target;
  const dist = q => Math.min(Math.hypot(q.x - T.x, q.z - T.z), Math.hypot(q.x - C.x, q.z - C.z)) - SQSIZE * 0.71;
  const part = () => { const t = performance.now(); buildSquare(scene, cur.k, cur.part++); st.worst = Math.max(st.worst, performance.now() - t); if (cur.part >= makers.length) { st.builds++; st.loaded++; cur = null; } };
  const pickNext = () => { let b = null, bd = st.radius + Math.max(0, C.y) * 1.5; for (const [k, q] of all) { if (q.on) continue; const d = dist(q); if (d < bd) { bd = d; b = k; } } if (b) { all.get(b).on = true; cur = { k: b, part: 1 }; } st.near = bd; return b; };      // part 0 is the roads, which stay
  st.update = () => {
    if (!cur && (tick++ % 6 || !pickNext())) { if (tick % 60 === 1) for (const [k, q] of all) if (q.on && dist(q) > st.radius + Math.max(0, C.y) * 1.5 + 1200) { for (const o of [...scene.children]) if (o.userData.sq === k && o.userData.kind) { o.userData.sq = null; o.userData.keep = k; } removeSquare(scene, k); for (const o of scene.children) if (o.userData.keep === k) { o.userData.sq = k; delete o.userData.keep; } q.on = false; st.removes++; st.loaded--; break; } return; }
    const t = performance.now(); do { part(); if (!cur && !pickNext()) break; } while (st.near < 700 && performance.now() - t < 60);      // right beside the view: hurry
  };
  st.busy = () => !!cur && st.near < 900; return st;
}

// TRIAL, off unless the address has ?squares=<metres>: keeps only the squares within that distance of the place looked at, takes the others out and builds them again when the view comes near.
// There is no light version of a far square yet, so beyond the distance the buildings, roads and trees are simply gone.
export function manageSquares(scene, camera, controls, radius) {
  const all = new Map(), cen = k => { const b = sqBox(k); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; }; for (const k of squaresOf(scene).keys()) all.set(k, { on: true, c: cen(k) });
  const todo = [], st = { radius, loaded: all.size, total: all.size, builds: 0, removes: 0, worst: 0, last: 0 }; let tick = 0, cur = null;
  const dist = c => Math.min(Math.hypot(c[0] - controls.target.x, c[1] - controls.target.z), Math.hypot(c[0] - camera.position.x, c[1] - camera.position.z)) - SQSIZE * 0.71;
  st.update = () => {
    if (cur) { const t = performance.now(); buildSquare(scene, cur.k, cur.part++); const ms = performance.now() - t; st.last = ms; st.worst = Math.max(st.worst, ms); if (cur.part >= makers.length) { st.builds++; st.loaded++; cur = null; } return; }      // one builder a frame
    if (++tick % 10) return; todo.length = 0;
    for (const [k, q] of all) { const d = dist(q.c); if (q.on && d > st.radius + SQSIZE) { removeSquare(scene, k); q.on = false; st.removes++; st.loaded--; } else if (!q.on && d < st.radius) todo.push([d, k]); }
    if (todo.length) { todo.sort((a, b) => a[0] - b[0]); const k = todo[0][1]; all.get(k).on = true; cur = { k, part: 0 }; }
  };
  return st;
}
