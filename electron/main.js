// Windows app shell: serves the app folder on a private local port and shows it in one window.
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
const TEST = !app.isPackaged && process.env.BTEL_TEST ? require(process.env.BTEL_TEST) : null;          // development only: a hidden window driven by a test script
if (TEST) app.setPath('userData', process.env.BTEL_USERDATA);
else app.setPath('userData', path.join(app.getPath('appData'), 'Brisbane Trains - Exhibition Loop'));      // saves and downloaded updates stay in the folder of the old name
const updater = require('./updater');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]); if (rel === '/') rel = '/index.html';
      const ROOT = updater.root, file = path.normalize(path.join(ROOT, rel));
      if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(buf);
      });
    });
    // A fixed port keeps the page origin the same on every start, so saved games in localStorage survive. Falls back to any free port.
    srv.once('error', () => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port)));
    srv.listen(47810, '127.0.0.1', () => resolve(srv.address().port));
  });
}

app.whenReady().then(async () => {
  updater.choose(); updater.tidy();
  const port = await serve();
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1600, height: 950, backgroundColor: '#10141a', title: 'Brisbane Trains - From Gympie to Coolangatta - City to Coast Train Simulator (Early Access)', autoHideMenuBar: true, show: !TEST, webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: !TEST } });
  if (!TEST) win.maximize();
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.webContents.session.on('will-download', (e, item) => { const d = path.join(app.getPath('pictures'), 'Brisbane Trains'); try { fs.mkdirSync(d, { recursive: true }); item.setSavePath(path.join(d, path.basename(item.getFilename()))); } catch {} });      // photos
  const url = `http://127.0.0.1:${port}/index.html`;
  updater.onState(s => { if (!win.isDestroyed()) win.webContents.send('update:state', s); });
  ipcMain.handle('update:state', () => updater.state); ipcMain.handle('update:check', () => updater.check());
  ipcMain.handle('update:apply', async () => { if (updater.state.state !== 'ready') return; updater.choose(); await win.webContents.session.clearCache(); win.loadURL(url); updater.check(); });      // load the new files in the same window
  ipcMain.on('update:started', () => updater.started()); ipcMain.on('update:page', () => shell.openExternal('https://bickering-goat.itch.io/brisbane-trains-the-exhibition-loop'));
  win.loadURL(url); updater.check();            // every start checks for an update
  if (TEST) TEST(win, app);
});
app.on('window-all-closed', () => app.quit());
