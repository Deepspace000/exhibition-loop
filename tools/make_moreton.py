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
const SINK = d => ' { vec2 eq = uWorld.zw * 0.5 - abs(wp.xz); wp.y -= ' + d + ' * (1.0 - smoothstep(0.82, 1.0, smoothstep(200.0, 3200.0, min(eq.x, eq.y)))); }\\n';
export function makeMat({ vs, fs, uniforms = {}, edge = 0, ...rest }) {
  uniforms = { ...uniforms, ...EX }; if (edge) vs = vs.replace(edge === 1 ? 'vW = wp.xyz; gl_Position' : 'vW = wp.xyz;\\n        gl_Position', m => SINK(edge === 1 ? '190.0' : '60.0') + m);
  { const i = fs.lastIndexOf('void main()'), glow = rest.blending === THREE.AdditiveBlending, pre = rest.blending === THREE.CustomBlending; fs = fs.slice(0, i) + fs.slice(i).replace('void main()', 'void islandMain()') + `\\n${TONE}\\nvoid main(){ ${edge ? 'if (abs(vW.x) > uWorld.z * 0.5 - 60.0 || abs(vW.z) > uWorld.w * 0.5 - 60.0) discard;' : ''} islandMain(); ${glow ? 'gl_FragColor.rgb *= uExpo * 0.9 / uTone * (1.0 - haze());' : pre ? 'float ka = max(gl_FragColor.a, 0.35); gl_FragColor.rgb = screenOf(gl_FragColor.rgb / ka) * ka; gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeC * gl_FragColor.a, haze());' : 'gl_FragColor.rgb = mix(screenOf(gl_FragColor.rgb), uHazeC, haze());'} }`; }''')
ed('terrain', "makeMat({\n    uniforms, defines,", "makeMat({\n    edge: 1, uniforms, defines,")
ed('terrain', 'skirt.frustumCulled = false; scene.add(skirt);', 'skirt.frustumCulled = false;      // (the region map is the sea floor beyond)')
ed('water', "  const mat = makeMat({\n    transparent: true,", "  const mat = makeMat({\n    edge: 2, transparent: true,")
ed('water', "makeMat({\n    transparent: true, depthWrite: true, colorWrite: false,", "makeMat({\n    edge: 2, transparent: true, depthWrite: true, colorWrite: false,")
ed('features', "const host = document.getElementById('labels'), L = [];", "const host = document.createElement('div'), L = [];      // (the names are written by this game)")
# all the houses in one go: the blur is worked out for the whole picture each time something is drawn, and once for every house kept the graphics card busy so long that Windows stopped it
ed('features', "  for (const b of F.buildings) { c.beginPath(); b.p.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.closePath(); c.fill(); c.stroke(); }",
   "  c.beginPath(); for (const b of F.buildings) { b.p.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.closePath(); } c.fill(); c.stroke();")
shutil.rmtree(D + 'src', ignore_errors=True)
for m, t in need.items(): wr(f'{D}src/{m}.js', t)
for f in ('features.json', 'height.png', 'mask.png', 'albedo.jpg', 'noise.png', 'water.png'): os.makedirs(D + 'assets', exist_ok=True); shutil.copyfile(f'{S}assets/{f}', f'{D}assets/{f}')
shutil.copytree(S + 'tiles', D + 'tiles', dirs_exist_ok=True)
v = re.search(r'main\.js\?v=(\d+)', rd(S + 'index.html'))[1]; wr(D + 'FROM.txt', f'Moreton Island Simulator, release {v}, by Mirko (Bickering Goat Studios). Copied by tools/make_moreton.py; change the island there, not here.\n')
print('release', v, len(need), 'modules:', ' '.join(sorted(need)), round(sum(os.path.getsize(os.path.join(p, f)) for p, _, fs in os.walk(D) for f in fs) / 1e6, 1), 'MB')
