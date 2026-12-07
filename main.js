// myoswin 2 — iz bırakmayan taşınabilir tarayıcı (Electron ana süreci)
const { app, BrowserWindow, session, ipcMain, shell, net, Menu, globalShortcut, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

/* ---------- 1. Profil diske değil, geçici bir klasöre (USB'deyse USB'ye) ---------- */

// USB'den çalışıyorsa programın durduğu klasör
function portableDir() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) return process.env.PORTABLE_EXECUTABLE_DIR; // Windows taşınabilir .exe
  if (process.platform === 'darwin') {
    const exe = app.getPath('exe');
    const i = exe.indexOf('.app/');
    if (exe.startsWith('/Volumes/') && i > 0) return path.dirname(exe.slice(0, i + 4)); // Mac: harici diskteki .app
  }
  return null;
}
const USB = portableDir();
const BASE = path.join(USB || os.tmpdir(), '.myoswin-gecici');
const PROFILE = path.join(BASE, `${Date.now()}-${process.pid}`);
const SETTINGS = USB ? path.join(USB, 'myoswin-ayarlar.json') : null;

// Önceki (çökmüş) oturumlardan kalan klasörleri sil; hâlâ çalışan bir myoswin'inkine dokunma
function cleanLeftovers() {
  let list = [];
  try { list = fs.readdirSync(BASE); } catch (e) { return; }
  for (const name of list) {
    const pid = +String(name).split('-')[1];
    let alive = false;
    if (pid) { try { process.kill(pid, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; } }
    if (!alive) { try { fs.rmSync(path.join(BASE, name), { recursive: true, force: true }); } catch (e) {} }
  }
}
cleanLeftovers();
fs.mkdirSync(PROFILE, { recursive: true });
app.setPath('userData', PROFILE);
app.setPath('sessionData', PROFILE);
app.setPath('crashDumps', path.join(PROFILE, 'c'));
app.commandLine.appendSwitch('disk-cache-size', '1');

/* ---------- 2. Oturum: her şey hafızada ---------- */

const WEB = 'gizli';      // sitelerin oturumu (persist: yok → diske yazılmaz)
const UI = 'arayuz';      // arayüzün kendi oturumu
let win = null;
let auth = null;          // VPN kullanıcı adı / şifre
const opts = { pano: true, trk: true };
let trkCount = 0, trkTimer = null;

const web = () => session.fromPartition(WEB);
const send = (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); };

// Yaygın reklam ve takip alan adları
const TRACKERS = ['doubleclick.net', 'google-analytics.com', 'googletagmanager.com', 'googletagservices.com', 'googlesyndication.com',
  'googleadservices.com', 'adservice.google.com', 'connect.facebook.net', 'pixel.facebook.com', 'analytics.tiktok.com', 'ads.tiktok.com',
  'scorecardresearch.com', 'quantserve.com', 'adnxs.com', 'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'hotjar.com',
  'mc.yandex.ru', 'an.yandex.ru', 'clarity.ms', 'bat.bing.com', 'amazon-adsystem.com', 'pubmatic.com', 'rubiconproject.com', 'openx.net',
  'adform.net', 'smartadserver.com', 'moatads.com', 'chartbeat.com', 'mixpanel.com', 'segment.io', 'branch.io', 'appsflyer.com',
  'adjust.com', 'onesignal.com', 'newrelic.com', 'nr-data.net', 'doubleverify.com', 'adsrvr.org', 'casalemedia.com', 'teads.tv'];
const isTracker = (h) => TRACKERS.some((t) => h === t || h.endsWith('.' + t));

function setupSession() {
  const s = web();
  s.setUserAgent(s.getUserAgent().replace(/\s(Electron|myoswin)\/\S+/g, ''));
  s.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'fullscreen' || perm === 'clipboard-sanitized-write'));
  s.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => {
    let h = '';
    try { h = new URL(d.url).hostname; } catch (e) {}
    if (opts.trk && h && isTracker(h)) {
      trkCount++;
      if (!trkTimer) trkTimer = setTimeout(() => { trkTimer = null; send('trackers', trkCount); }, 400);
      return cb({ cancel: true });
    }
    cb({});
  });
  // İndirmeler: yalnızca USB'deki "İndirilenler" klasörüne; USB yoksa engellenir
  s.on('will-download', (e, item) => {
    const name = item.getFilename();
    if (!USB) { item.cancel(); send('download', { name, state: 'engel' }); return; }
    const dir = path.join(USB, 'İndirilenler');
    try { fs.mkdirSync(dir, { recursive: true }); } catch (err) {}
    item.setSavePath(path.join(dir, name));
    item.once('done', (ev, state) => send('download', { name, state }));
  });
}

/* ---------- 3. Pencere ---------- */

function createWindow() {
  win = new BrowserWindow({
    width: 1366, height: 820, minWidth: 720, minHeight: 500,
    title: 'myoswin', backgroundColor: '#121418', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      partition: UI, preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true, spellcheck: false,
    },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true; prefs.spellcheck = false;
    if (params.partition !== WEB) e.preventDefault();
  });
  win.webContents.on('before-input-event', (e, i) => keys(e, i));
  win.on('closed', () => { win = null; });
}

// Kısayollar sayfanın içindeyken de çalışsın
function keys(e, i) {
  if (i.type !== 'keyDown') return;
  const mod = i.control || i.meta;
  if (i.key === 'F11') { if (win) win.setFullScreen(!win.isFullScreen()); e.preventDefault(); return; }
  if (mod && !i.shift && ['t', 'w', 'l'].includes(String(i.key).toLowerCase())) { send('shortcut', String(i.key).toLowerCase()); e.preventDefault(); }
}

app.on('web-contents-created', (e, wc) => {
  if (wc.getType() !== 'webview') return;
  wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp'); // VPN açıkken gerçek IP sızmasın
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) send('open-tab', url);
    return { action: 'deny' };
  });
  wc.on('before-input-event', (ev, i) => keys(ev, i));
});

app.on('login', (e, wc, details, info, cb) => {
  if (info.isProxy && auth && auth.user) { e.preventDefault(); cb(auth.user, auth.pass || ''); }
});

/* ---------- 4. Arayüzle konuşma ---------- */

ipcMain.handle('settings:read', () => {
  let a = null;
  if (SETTINGS) { try { a = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch (e) {} }
  return { usb: !!USB, settings: a };
});
ipcMain.handle('settings:write', (e, a) => {
  opts.pano = !!a.pano; opts.trk = a.trk !== false;
  if (SETTINGS) { try { fs.writeFileSync(SETTINGS, JSON.stringify(a, null, 1)); } catch (err) { return { usb: true, ok: false }; } }
  return { usb: !!USB, ok: true };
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
      try { const j = JSON.parse(body); fin({ ok: j.success !== false && !!j.ip, ip: j.ip, country: j.country, city: j.city }); }
      catch (err) { fin({ ok: false }); }
    });
  });
  req.on('error', () => { clearTimeout(timer); fin({ ok: false }); });
  req.end();
}));
ipcMain.on('panic', () => panic());

/* ---------- 5. Kapanış: sil ve çık ---------- */

let wiped = false;
async function wipe() {
  if (wiped) return; wiped = true;
  globalShortcut.unregisterAll();
  if (opts.pano) { try { clipboard.clear(); } catch (e) {} }
  for (const p of [WEB, UI]) {
    const s = session.fromPartition(p);
    try { await s.clearStorageData(); await s.clearCache(); await s.clearAuthCache(); } catch (e) {}
  }
  // Program kapandıktan sonra geçici profili silen küçük bir işlem
  try {
    const opt = { detached: true, stdio: 'ignore', windowsHide: true };
    const child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/c', `ping -n 3 127.0.0.1 >nul & ipconfig /flushdns >nul & rmdir /s /q "${PROFILE}" & rmdir "${BASE}"`], opt)
      : spawn('/bin/sh', ['-c', `sleep 1; rm -rf "${PROFILE}"; rmdir "${BASE}" 2>/dev/null`], opt);
    child.unref();
  } catch (e) {}
}
function panic() {
  if (win && !win.isDestroyed()) win.hide();
  wipe().finally(() => app.exit(0));
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  setupSession();
  globalShortcut.register('CommandOrControl+Shift+X', panic); // panik tuşu
  createWindow();
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', (e) => {
  if (wiped) return;
  e.preventDefault();
  wipe().finally(() => app.exit(0));
});
