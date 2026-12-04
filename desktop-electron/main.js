const { app, BrowserWindow, protocol } = require('electron');
const path = require('path');
const fs = require('fs');

const WEB_ROOT = path.resolve(__dirname, '..', 'vietink');

function createWindow(openIsFile = null) {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 640,
    minHeight: 480,
    title: 'Ink Study',
    icon: path.join(WEB_ROOT, 'icons', 'app-icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL('app://inkstudy/index.html');

  if (openIsFile && fs.existsSync(openIsFile)) {
    win.webContents.once('did-finish-load', () => {
      try {
        const content = fs.readFileSync(openIsFile, 'utf8');
        const name = path.basename(openIsFile);
        win.webContents.executeJavaScript(
          `window.dispatchEvent(new CustomEvent('ink-open-external-is', { detail: { name: ${JSON.stringify(name)}, text: ${JSON.stringify(content)} } }))`,
        );
      } catch (err) {
        console.error('Failed to open .is file:', err);
      }
    });
  }
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const reqUrl = new URL(request.url);
    let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    if (!relPath) relPath = 'index.html';
    const fullPath = path.resolve(WEB_ROOT, relPath);
    if (!fullPath.startsWith(WEB_ROOT) || !fs.existsSync(fullPath)) {
      return new Response('Not found', { status: 404 });
    }
    const ext = path.extname(fullPath).toLowerCase();
    return new Response(fs.readFileSync(fullPath), {
      headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' },
    });
  });

  const isArg = process.argv.find((arg) => arg.toLowerCase().endsWith('.is'));
  createWindow(isArg);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
