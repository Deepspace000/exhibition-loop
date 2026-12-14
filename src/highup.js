// Leaves small things out of the picture when the camera is high above them, so that the game stays quick from a plane and over the map of the region.
// It uses the layers of the objects, because their visible flags belong to the parts that load and unload.
const FINE = /^(kerb-paint|kerb-dark|road-sign|street-name|clearance|buildings-signs|signal-|graffiti|hire|crossing|parking bays|road-barriers|bridge-tip-fine|green-(shrub|flower|bed|fence|roots|belly)|street-wires|wires|road-poles|people|birds|ibis|ballast|cut-side|platforms)/;
const SMALL = /^(people|parked|traffic|buses|uber|boat-|road-marks|power-poles|street|ferry|flower bed|ballast|platforms|cut-side|mall|tip-|parkland|river-lamp|buildings-fronts|birds|ibis|bridge-tip|green-|gore|island trees|stations|railway equipment)/;
const KEEP = /^(terrain|ground|far-ground|buildings-main|buildings-over|road-edge|water|region|clouds|planes|airport|rain|stars|sky)/;
export function buildHighUp(APP) {
  const { scene, camera } = APP, off = new Set(); let level = 0, t = 0;
  const gone = (o, l) => { const n = o.name || ''; if (o.isLight || o.isPoints && !n) return false; return l > 0 && FINE.test(n) || l > 1 && SMALL.test(n) || l > 2 && !KEEP.test(n) && n !== '' || l > 2 && n === '' && (o.isMesh || o.isGroup) && !o.userData.sky && o.children.length + (o.isMesh ? 1 : 0) > 0 && !big(o); };
  const big = o => { const r = o.geometry?.boundingSphere?.radius; return o.isMesh && (o.material?.side === 1 || r > 30000); };
  const set = (o, on) => o.traverse(q => { if (on) q.layers.enable(0); else q.layers.disable(0); });
  const apply = () => { for (const o of scene.children) { const g = gone(o, level); if (g && !off.has(o)) { off.add(o); set(o, false); } else if (!g && off.has(o)) { off.delete(o); set(o, true); } } };
  const H = APP.highUp = { get level() { return level; } };
  APP.hooks.tick.push((_, dt) => {
    const y = camera.position.y, w = k => k * (level ? 0.9 : 1), l = y > w(11000) ? 3 : y > w(3500) ? 2 : y > w(330) ? 1 : 0; t -= dt; if (l === level && (t > 0 || !level)) return; level = l; t = 0.5; apply();
  }); return H;
}
