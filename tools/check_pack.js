// After packing the Windows app: every file of the game must be in it. Run: node tools/check_pack.js
const { execSync } = require('child_process'), m = require('../win-manifest.json');
const s = new Set(execSync('npx asar list "dist/Brisbane Trains - From Gympie to Coolangatta - City to Coast Train Simulator-win32-x64/resources/app.asar"', { maxBuffer: 1e8 }).toString().split('\n').map(x => x.trim().replace(/\\/g, '/').replace(/^\//, ''))), bad = Object.keys(m.files).filter(f => !s.has(f));
if (bad.length) { console.log('MISSING FROM THE WINDOWS APP:', bad.slice(0, 20)); process.exit(1); } console.log('windows app complete', Object.keys(m.files).length, 'files');
