// Updates the game files of the Windows app from the public repository on GitHub. The app itself (Electron) stays as installed.
// win-manifest.json on the website lists every game file with its size and SHA-256. A newer version is downloaded into the
// user data folder, every file is checked, and only then is it used.
const { app, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SHELL = 2;                 // raise this, and "shell" in tools/make_manifest.js, when the game needs a newer app than the installed one
const BASE = (!app.isPackaged && process.env.BTEL_UPDATE_BASE) || 'https://raw.githubusercontent.com/Deepspace000/exhibition-loop/main/';      // the files of the repository itself: GitHub Pages holds at most 1 GB, so since 0.48.1 Pages only tells older apps (shell 1) to get the new one
const BUILTIN = path.join(__dirname, '..'), dir = () => path.join(app.getPath('userData'), 'update'), mark = () => path.join(dir(), 'current.json');
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const okPath = p => /^[\w-][\w. -]*(\/[\w-][\w. -]*)*$/.test(p) && !p.includes('..'), okVer = v => /^\d+\.\d+\.\d+$/.test(v), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const readMark = () => { try { return JSON.parse(fs.readFileSync(mark(), 'utf8')); } catch { return null; } };
const writeMark = m => fs.writeFileSync(mark(), JSON.stringify(m));

let active = { version: app.getVersion(), root: BUILTIN }, state = { state: 'idle', version: active.version }, tell = () => { }, busy = null;
const set = s => { state = { ...s, version: active.version }; tell(state); return state; };

// the folder to run from: a downloaded version if it is newer than the installed one and complete
function choose() {
  active = { version: app.getVersion(), root: BUILTIN }; const m = readMark();
  if (m && okVer(m.version) && newer(m.version, active.version)) {
    const root = path.join(dir(), 'v' + m.version);
    if ((m.tries || 0) >= 3) { try { fs.unlinkSync(mark()); } catch { } }            // it failed to start three times: go back to the installed version
    else if (Object.entries(m.files).every(([f, q]) => { try { return okPath(f) && fs.statSync(path.join(root, f)).size === q.size; } catch { return false; } })) { m.tries = (m.tries || 0) + 1; writeMark(m); active = { version: m.version, root }; }
  }
  set({ state: 'idle' }); return active;
}
function started() { const m = readMark(); if (m && m.version === active.version && m.tries) { m.tries = 0; writeMark(m); } }       // the game loaded properly

async function get(url) { const c = new AbortController(), t = setTimeout(() => c.abort(), 30000); try { const r = await net.fetch(url, { cache: 'no-store', signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } finally { clearTimeout(t); } }
function check() { return busy ||= run().catch(e => { console.error('update check failed:', e.message); return set({ state: 'error' }); }).finally(() => { busy = null; }); }
async function run() {
  if (state.state === 'ready') return state;
  set({ state: 'checking' }); const t0 = Date.now(), m = JSON.parse(await get(BASE + 'win-manifest.json?t=' + Date.now()));
  if (!okVer(m.version) || !m.files || !Object.keys(m.files).every(okPath) || !m.files['index.html']) throw new Error('bad manifest');
  await new Promise(r => setTimeout(r, Math.max(0, 900 - (Date.now() - t0))));          // long enough to read "Checking for update"
  if (!newer(m.version, active.version)) return set({ state: 'latest' });
  if ((m.shell || 1) > SHELL) return set({ state: 'newapp', next: m.version });
  const files = Object.entries(m.files), total = files.reduce((a, [, q]) => a + q.size, 0), tmp = path.join(dir(), 'part'), dest = path.join(dir(), 'v' + m.version); let done = 0, i = 0;
  fs.rmSync(tmp, { recursive: true, force: true }); set({ state: 'downloading', next: m.version, pct: 0 });
  const one = async ([f, q]) => {
    let b = null; try { const o = fs.readFileSync(path.join(active.root, f)); if (o.length === q.size && sha(o) === q.sha256) b = o; } catch { }            // unchanged files are copied, not downloaded
    for (let k = 0; !b; k++) { try { const d = await get(BASE + f.split('/').map(encodeURIComponent).join('/') + '?v=' + m.version + (k ? '-' + k : '')); if (d.length !== q.size || sha(d) !== q.sha256) throw new Error('wrong contents: ' + f); b = d; } catch (e) { if (k >= 2) throw e; await new Promise(r => setTimeout(r, 1000)); } }
    const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); done += q.size; set({ state: 'downloading', next: m.version, pct: Math.floor(done / total * 100) });
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (i < files.length) await one(files[i++]); }));
  fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmp, dest); writeMark({ version: m.version, files: m.files, tries: 0 });
  return set({ state: 'ready', next: m.version });
}
// remove older downloads, never the one in use
function tidy() { try { for (const n of fs.readdirSync(dir())) if (/^v\d/.test(n) && path.join(dir(), n) !== active.root && n !== 'v' + readMark()?.version) fs.rmSync(path.join(dir(), n), { recursive: true, force: true }); } catch { } }
module.exports = { choose, started, check, tidy, get root() { return active.root; }, get state() { return state; }, onState(f) { tell = f; } };
