// Writes win-manifest.json: every game file with its size and SHA-256, taken from what git has staged (exactly what the website serves).
// Run after "git add" and before "git commit" on every release: npm run manifest
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), SHELL = 1, git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
const list = git('ls-files', '-z', 'index.html', 'style.css', 'src', 'lib', 'sounds', 'moreton', 'port', 'icons/island.webp', 'data/scene.json', 'data/streets.json', 'data/roofs.json', 'data/people.bin', 'data/fleet.bin', 'data/river.bin', 'data/terminals.bin', 'data/gardens.bin', 'data/harbour.bin', 'data/boats.bin', 'data/region.json', 'data/region.hgt', 'data/region.webp', 'data/regionroads.bin', 'data/cbd.bin', 'data/west.bin', 'data/westart.json', 'data/westart.jpg', 'data/riverwalk.json', 'data/faces.webp', 'data/timetable.json', 'data/airfield.json', 'data/planes.json', 'data/lines', 'data/far').toString().split('\0').filter(Boolean), files = {};
for (const f of list) { const b = git('cat-file', 'blob', ':' + f); files[f] = { size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; }
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
fs.writeFileSync(path.join(ROOT, 'win-manifest.json'), JSON.stringify({ version, shell: SHELL, files }, null, 1) + '\n'); git('add', 'win-manifest.json'); console.log(version, list.length, 'files');
