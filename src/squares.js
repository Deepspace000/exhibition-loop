// Map squares: the unit the city is built, removed and built again in.
// Every building, road and tree belongs to exactly one square (by one fixed point of it), so a square can be made alone and always comes out the same.
export const SQSIZE = 800;
export const sqKey = (x, z) => Math.floor(x / SQSIZE) + ',' + Math.floor(z / SQSIZE);
export const sqBox = key => { const [i, j] = key.split(',').map(Number); return { x0: i * SQSIZE, z0: j * SQSIZE, x1: (i + 1) * SQSIZE, z1: (j + 1) * SQSIZE }; };
// While one square is being built again, SQ.only holds its key and the builders skip everything else.
export const SQ = { only: null };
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
export function buildSquare(scene, key) { SQ.only = key; try { const before = new Set(scene.children); for (const f of makers) f(scene); const made = scene.children.filter(o => !before.has(o)); for (const m of made) { m.userData.sq = key; fixSquareMesh(m); } return made; } finally { SQ.only = null; } }
