// Puts the version number on every file name in index.html (import map, style, map data), so a browser never mixes saved files of an old version with new ones.
// Run before "git add" on every release (tools/release.sh does it): node tools/stamp.js
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), F = path.join(ROOT, 'index.html');
const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version, im = { three: './lib/build/three.module.min.js', 'three/addons/': './lib/examples/jsm/' };
for (const f of fs.readdirSync(path.join(ROOT, 'src')).filter(f => f.endsWith('.js')).sort()) im['./src/' + f] = './src/' + f + '?v=' + v;
for (const d of ['moreton', 'straddie', 'bribie']) for (const f of fs.readdirSync(path.join(ROOT, d, 'src')).sort()) im['./' + d + '/src/' + f] = './' + d + '/src/' + f + '?v=' + v;      // the sand islands (tools/make_moreton.py)
im['./port/Port.js'] = './port/Port.js?v=' + v;
let t = fs.readFileSync(F, 'utf8'); const was = t;
t = t.replace(/(<script type="importmap">\n)[\s\S]*?(\n<\/script>)/, (_, a, b) => a + JSON.stringify({ imports: im }) + b).replace(/href="style\.css[^"]*"/, `href="style.css?v=${v}"`).replace(/window\.BTEL_V = '[^']*'/, `window.BTEL_V = '${v}'`).replace(/src="src\/main\.js[^"]*"/, `src="src/main.js?v=${v}"`);
fs.writeFileSync(F, t); console.log('index.html', v, t === was ? 'unchanged' : 'stamped');
