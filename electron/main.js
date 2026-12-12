// Windows app shell: serves the app folder on a private local port and shows it in one window.
const { app, BrowserWindow, Menu } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]); if (rel === '/') rel = '/index.html';
      const file = path.normalize(path.join(ROOT, rel));
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' }); res.end(buf);
      });
    });
    // A fixed port keeps the page origin the same on every start, so saved games in localStorage survive. Falls back to any free port.
    srv.once('error', () => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port)));
    srv.listen(47810, '127.0.0.1', () => resolve(srv.address().port));
  });
}

app.whenReady().then(async () => {
  const port = await serve();
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1600, height: 950, backgroundColor: '#10141a', title: 'Brisbane Trains: Exhibition Loop', autoHideMenuBar: true, webPreferences: { contextIsolation: true } });
  win.maximize();
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.loadURL(`http://127.0.0.1:${port}/index.html`);
});
app.on('window-all-closed', () => app.quit());
