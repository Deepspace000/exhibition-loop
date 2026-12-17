# Copies the island of Mirko's Moreton Island Simulator (folder ../MORETON-ISLAND, repo Deepspace000/moreton-island-living-map) into moreton/ for this game, and makes the few changes it needs to stand in another world.
# Its windows, sound, sky and clouds stay behind: the game has its own. Run again after the island game has changed:  python tools/make_moreton.py
import os, re, shutil
S, D = '../MORETON-ISLAND/', 'moreton/'
def rd(f): return open(f, encoding='utf8', newline='').read().replace('\r\n', '\n')
def wr(f, s): os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w', encoding='utf8', newline='\n').write(s)
need, todo = {}, ['terrain', 'water', 'sky', 'weather', 'features', 'boats', 'life', 'folk', 'plane', 'traveller', 'seabed', 'detail', 'drive', 'avatar', 'walk', 'common']
while todo:
    m = todo.pop()
    if m in need: continue
    need[m] = rd(f'{S}src/{m}.js'); todo += re.findall(r"from '\./(\w+)\.js'", need[m])
def ed(m, a, b, n=1):
    assert need[m].count(a) == n, (m, a[:70], need[m].count(a)); need[m] = need[m].replace(a, b)
ed('common', "export const Q = new URLSearchParams(location.search);", "export const Q = new URLSearchParams('');\nexport const BASE = 'moreton/';      // where its files are in this game")
ed('common', 'const r = await fetch(url);', 'const r = await fetch(BASE + url);')
ed('common', "try { k = of(localStorage.getItem('detail')); } catch (e) { /* storage can be blocked */ }", 'k = -1;')
ed('detail', 'fetch(`tiles/15/', 'fetch(`moreton/tiles/15/')
# every material: its light is turned into exactly the screen colour it has in the island game (that game and this one do this differently), and towards the edge its sea sinks under the map of the region, which fades in over it (region.js)
ed('common', 'export function makeMat({ vs, fs, uniforms = {}, ...rest }) {', '''export const EX = { uExpo: { value: 1 }, uTone: { value: 1 }, uHazeC: { value: new THREE.Color() }, uHazeD: { value: 0 } };
const TONE = /* glsl */`
uniform float uExpo, uTone, uHazeD; uniform vec3 uHazeC;
float haze(){ float d = uHazeD / gl_FragCoord.w; return 1.0 - exp(-d * d); }      // the haze of this game
vec3 screenOf(vec3 c){      // the Neutral curve of the island game, then this game's film curve backwards
  c = max(c, 0.0) * uExpo; float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b));
  if(p > 0.76){ float n = 1.0 - 0.0576 / (p + 0.24 - 0.76); c *= n / p; float g = 1.0 - 1.0 / (0.15 * (p - n) + 1.0); c = mix(c, vec3(n), g); }
  vec3 y = clamp(mat3(0.64304, 0.05927, 0.00596, 0.31119, 0.93144, 0.06393, 0.04578, 0.00929, 0.93012) * c, 0.0, 0.97), a = 0.0245786 - y * 0.4329510, q = 1.0 - y * 0.983729;
  vec3 v = (sqrt(a * a + 4.0 * q * (0.000090537 + y * 0.238081)) - a) / (2.0 * q) - 0.0033;
  return max(mat3(1.76474, -0.14703, -0.03634, -0.67578, 1.16025, -0.16244, -0.08896, -0.01322, 1.19877) * v, 0.0) * 0.6 / uTone;
}`;
const SINK = d => ' { vec2 eq = uWorld.zw * 0.5 - abs(wp.xz); wp.y -= min(' + d + ', 6.0 + 0.006 * distance(cameraPosition, wp.xyz)) * (1.0 - smoothstep(0.82, 1.0, smoothstep(200.0, 2000.0, min(eq.x, eq.y)))); }\\n';
export function makeMat({ vs, fs, uniforms = {}, edge = 0, ...rest }) {
  uniforms = { ...uniforms, ...EX }; if (edge) vs = vs.replace(edge === 1 ? 'vW = wp.xyz; gl_Position' : 'vW = wp.xyz;\\n        gl_Position', m => SINK(edge === 1 ? '190.0' : '60.0')      /* (the land nearest to an edge is 2,300 m from it: nothing of it may sink) */  + m);
  { const i = fs.lastIndexOf('void main()'), glow = rest.blending === THREE.AdditiveBlending, pre = rest.blending === THREE.CustomBlending; fs = fs.slice(0, i) + fs.slice(i).replace('void main()', 'void islandMain()') + `\\n${TONE}\\nvoid main(){ ${edge ? 'if (abs(vW.x) > uWorld.z * 0.5 - 60.0 || abs(vW.z) > uWorld.w * 0.5 - 60.0) discard;' : ''} islandMain(); ${glow ? 'gl_FragColor.rgb *= uExpo * 0.9 / uTone * (1.0 - haze());' : pre ? 'float ka = max(gl_FragColor.a, 0.35); gl_FragColor.rgb = screenOf(gl_FragColor.rgb / ka) * ka; gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeC * gl_FragColor.a, haze());' : 'gl_FragColor.rgb = mix(screenOf(gl_FragColor.rgb), uHazeC, haze());'} }`; }''')
ed('terrain', "makeMat({\n    uniforms, defines,", "makeMat({\n    edge: 1, uniforms, defines,")
ed('terrain', 'skirt.frustumCulled = false; scene.add(skirt);', 'skirt.frustumCulled = false;      // (the region map is the sea floor beyond)')
ed('water', "  const mat = makeMat({\n    transparent: true,", "  const mat = makeMat({\n    edge: 2, transparent: true,")
ed('water', "makeMat({\n    transparent: true, depthWrite: true, colorWrite: false,", "makeMat({\n    edge: 2, transparent: true, depthWrite: true, colorWrite: false,")
ed('features', "const host = document.getElementById('labels'), L = [];", "const host = document.createElement('div'), L = [];      // (the names are written by this game)")
# all the houses in one go: the blur is worked out for the whole picture each time something is drawn, and once for every house kept the graphics card busy so long that Windows stopped it
ed('features', "  for (const b of F.buildings) { c.beginPath(); b.p.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.closePath(); c.fill(); c.stroke(); }",
   "  c.beginPath(); for (const b of F.buildings) { b.p.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.closePath(); } c.fill(); c.stroke();")
# more people in the towns and on the beaches
MORE = r'''  { // more people out walking: on the streets and paths of the towns (most at Tangalooma), at the water in front of them, and here and there along the long beaches
    const W = rng(2718), size = () => 1.25 + W() * 0.15;
    for (const [re, n, rad] of [[/^Tangalooma/, 80, 520], [/Bulwer/, 18, 480], [/Kooringal/, 20, 520], [/Cowan/, 12, 400]]) {
      const c = near(F, re); if (!c) continue; const legs = [];
      for (const r of F.roads) if (r.n !== 'Beach') for (let k = 1; k < r.p.length; k++) { const a = r.p[k - 1], b = r.p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 8 && Math.hypot(a[0] - c[0], a[1] - c[1]) < rad) legs.push([a, b, l]); }
      const all = legs.reduce((s, q) => s + q[2], 0);
      for (let i = 0; i < n * K && all; i++) {
        let d = W() * all, q = legs[0]; for (const e of legs) { q = e; if ((d -= e[2]) < 0) break; }
        const [a, b, l] = q, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, side = (W() < 0.5 ? -1 : 1) * (1.6 + W() * 1.4), ox = -uz * side, oz = ux * side; if (groundH(a[0] + ox, a[1] + oz) < 0.6 || groundH(b[0] + ox, b[1] + oz) < 0.6) continue;
        const from = W(), pace = 1.0 + W() * 0.5, e = Math.min(1, 90 / l), s = W() * (1 - e), p = [a[0] + ux * l * s + ox, a[1] + uz * l * s + oz, a[0] + ux * l * (s + e) + ox, a[1] + uz * l * (s + e) + oz]; people.push(...p, from, pace, 0, size(), ...shirt());
        if (W() < 0.35) people.push(p[0] - uz * 0.9, p[1] + ux * 0.9, p[2] - uz * 0.9, p[3] + ux * 0.9, from, pace, 0, size(), ...shirt());      // two together
      }
      for (let i = 0, m = 0; i < 200 && m < (n > 50 ? 26 : 6) * K; i++) {      // on the sand in front of the town: along the line where it meets the water
        const z = c[1] + (W() - 0.5) * rad * 1.7, l = 25 + W() * 45, edge = zz => { let x = c[0]; for (let t = 0; t < 260 && groundH(x, zz) > 0.95; t++) x -= 3; return groundH(x, zz) > 0.95 || groundH(x + 20, zz) < 0.9 ? null : x; }, x0 = edge(z - l), x1 = edge(z + l), xm = edge(z); if (x0 === null || x1 === null || xm === null || Math.abs((x0 + x1) / 2 - xm) > 5) continue;
        const o = 2 + W() * 9, from = W(), pace = 0.9 + W() * 0.5; m++; people.push(x0 + o, z - l, x1 + o, z + l, from, pace, 0, size(), ...shirt()); if (W() < 0.4) people.push(x0 + o + 1, z - l, x1 + o + 1, z + l, from, pace, 0, size(), ...shirt());
      }
    }
    const B = (F.beach || []).filter(r => r.p.length > 3); for (let i = 0; i < 46 * K && B.length; i++) { const r = B[(W() * B.length) | 0], k = (W() * (r.p.length - 2)) | 0, a = r.p[k]; let j = k + 1; while (j < r.p.length - 1 && Math.hypot(r.p[j][0] - a[0], r.p[j][1] - a[1]) < 60) j++; const b = r.p[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 260 || l < 20) continue; people.push(a[0] + 5, a[1], b[0] + 5, b[1], W(), 1.0 + W() * 0.4, 0, size(), ...shirt()); }
  }
'''
ed('folk', '  { // people at home in the townships: someone hanging out the washing', MORE + '  { // people at home in the townships: someone hanging out the washing')
shutil.rmtree(D + 'src', ignore_errors=True)
for m, t in need.items(): wr(f'{D}src/{m}.js', t)
for f in ('features.json', 'height.png', 'mask.png', 'albedo.jpg', 'noise.png', 'water.png'): os.makedirs(D + 'assets', exist_ok=True); shutil.copyfile(f'{S}assets/{f}', f'{D}assets/{f}')
# the island game lets its sea bed drop to 34 m towards the edges of its map. Here the bay goes on, so the surveyed depths are put back (S/raw/qdem.npy, made by its tools/fetch_qld.py)
def true_depths(f):
    import json, numpy as np
    from PIL import Image
    from scipy import ndimage as ndi
    F = json.load(open(D + 'assets/features.json', encoding='utf8')); a = np.asarray(Image.open(f).convert('RGB')).copy(); h = (a[..., 0] * 256. + a[..., 1]) / 65535 * F['hrange'] + F['hmin']; H, W = h.shape
    yy, xx = np.mgrid[0:H, 0:W]; e = np.clip(np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / 270., 0, 1); e = e * e * (3 - 2 * e)
    d = ndi.gaussian_filter(np.clip(-np.load(S + 'raw/qdem.npy'), 0.3, 60), 1.5); survey = -42 * (1 - np.exp(-d / 42)) * 1.12      # (the same curve as in its tools/build_data.py)
    back = (h + 34 * (1 - e)) / np.maximum(e, .05); back = np.where(back > -34, back, h); k = np.clip((e - .35) / .4, 0, 1)
    n = np.where((h < 0) & (e < .9999), back * k + survey * (1 - k), h); n = np.where(h < 0, np.minimum(n, -0.05), n); v = np.round((np.clip(n, F['hmin'] + .1, None) - F['hmin']) / F['hrange'] * 65535).astype(int); a[..., 0] = v >> 8; a[..., 1] = v & 255
    Image.fromarray(a).save(f, optimize=True); print('depths put back, most changed by', round(float(np.abs(n - h).max()), 1), 'm')
true_depths(D + 'assets/height.png')
shutil.copytree(S + 'tiles', D + 'tiles', dirs_exist_ok=True)
v = re.search(r'main\.js\?v=(\d+)', rd(S + 'index.html'))[1]; wr(D + 'FROM.txt', f'Moreton Island Simulator, release {v}, by Mirko (Bickering Goat Studios). Copied by tools/make_moreton.py; change the island there, not here.\n')
print('release', v, len(need), 'modules:', ' '.join(sorted(need)), round(sum(os.path.getsize(os.path.join(p, f)) for p, _, fs in os.walk(D) for f in fs) / 1e6, 1), 'MB')
