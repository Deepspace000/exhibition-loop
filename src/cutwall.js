// The retaining wall of the railway cutting below Upper Roma Street (data/cutwall.json, from tools/fix_city_bank.py): a concrete wall beside
// the tracks with a flat top that reaches back to the level ground of the street.
import * as THREE from 'three';
export async function buildCutwall(scene) {
  const r = await fetch('data/cutwall.json?v=' + (window.BTEL_V || '')); if (!r.ok) return; const W = await r.json(), P = [], I = [], C = [], face = [0.2, 0.195, 0.185], cap = [0.17, 0.175, 0.16];
  W.forEach(([x, z, ix, iz, y0, y1], i) => { P.push(x, y0, z, x, y1, z, x, y1, z, ix, y1, iz); C.push(...face, ...face, ...cap, ...cap); if (i) { const o = i * 4, p = o - 4; I.push(p, o, p + 1, p + 1, o, o + 1, p + 2, o + 2, p + 3, p + 3, o + 2, o + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); m.name = 'cutting wall'; m.castShadow = m.receiveShadow = true; scene.add(m);
}
