// myoswin — Windows masaüstü sürümü (Electron ana süreci)
const { app, BrowserWindow, session, ipcMain, shell, net, Menu } = require('electron');
const path = require('path');

const PART = 'persist:ufuk-web'; // myoswin tarayıcısının oturumu (çerezler, VPN ayarı)
let win = null;
let auth = null; // proxy kullanıcı adı/şifresi

const web = () => session.fromPartition(PART);
const toggleFull = () => win && win.setFullScreen(!win.isFullScreen());

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function createWindow() {
  win = new BrowserWindow({
    width: 1366, height: 820, minWidth: 900, minHeight: 600,
    title: 'myoswin', backgroundColor: '#14163a', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true,
    },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));

  // myoswin içindeki "yeni sekmede aç" bağlantıları Windows'un varsayılan tarayıcısında açılır
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });

  // Tarayıcı sekmeleri (webview) güvenli ayarlarla açılır
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true;
    if (params.partition !== PART) e.preventDefault();
  });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { toggleFull(); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
}

// Sitelerin açtığı yeni pencereler myoswin tarayıcısında yeni sekme olur
app.on('web-contents-created', (e, wc) => {
  if (wc.getType() !== 'webview') return;
  wc.setWindowOpenHandler(({ url }) => {
    if (win && /^https?:/i.test(url)) win.webContents.send('open-tab', url);
    return { action: 'deny' };
  });
  wc.on('before-input-event', (ev, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { toggleFull(); ev.preventDefault(); }
  });
});

// Şifreli proxy sunucularına giriş
app.on('login', (e, wc, details, info, cb) => {
  if (info.isProxy && auth && auth.user) { e.preventDefault(); cb(auth.user, auth.pass || ''); }
});

ipcMain.handle('proxy:set', async (e, { rule, user, pass }) => {
  auth = user ? { user, pass } : null;
  await web().setProxy({ proxyRules: rule, proxyBypassRules: '<local>' });
  await web().closeAllConnections();
  return true;
});

ipcMain.handle('proxy:clear', async () => {
  auth = null;
  await web().setProxy({ mode: 'direct' });
  await web().closeAllConnections();
  return true;
});

// Görünen IP adresini tarayıcı oturumu üzerinden (VPN açıksa onun içinden) öğren
ipcMain.handle('ip:check', () => new Promise((resolve) => {
  let done = false;
  const fin = (v) => { if (!done) { done = true; resolve(v); } };
  const req = net.request({ url: 'https://ipwho.is/', session: web(), useSessionCookies: false });
  const timer = setTimeout(() => { try { req.abort(); } catch (err) {} fin({ ok: false }); }, 10000);
  req.on('login', (info, cb) => { if (auth && auth.user) cb(auth.user, auth.pass || ''); else cb(); });
  req.on('response', (res) => {
    let body = '';
    res.on('data', (c) => { body += c; });
    res.on('end', () => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(body);
        fin({ ok: j.success !== false && !!j.ip, ip: j.ip, country: j.country, city: j.city });
      } catch (err) { fin({ ok: false }); }
    });
  });
  req.on('error', () => { clearTimeout(timer); fin({ ok: false }); });
  req.end();
}));

ipcMain.on('app:quit', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const s = web();
  // Siteler myoswin'i normal Chrome gibi görsün
  s.setUserAgent(s.getUserAgent().replace(/\s(Electron|ufuk-os)\/\S+/g, ''));
  s.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'fullscreen' || perm === 'clipboard-sanitized-write'));
  createWindow();
});

app.on('window-all-closed', () => app.quit());
