const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu } = require('electron');
const store = require('./store');
const detect = require('./detect');
const launcher = require('./launcher');
const sgdb = require('./sgdb');

const UI_DIR = path.join(__dirname, '..', 'renderer');
const VENDOR = {
  'lucide.js': require.resolve('lucide/dist/umd/lucide.min.js'),
  inter: path.join(path.dirname(require.resolve('@fontsource-variable/inter')), 'files'),
  'space-grotesk': path.join(path.dirname(require.resolve('@fontsource/space-grotesk')), 'files')
};
const COLORS = ['#1f9a63', '#d48a1c', '#a8873c', '#b02c3c', '#b42c84', '#e0702a', '#2f6bff', '#4f9a3a', '#5a6a9e', '#6fa830', '#e8404e', '#0aa5c8', '#7c4dff', '#c2185b'];
const ART_KINDS = ['cover', 'hero', 'logo', 'icon'];
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.gif']);
const RUNNABLE = new Set(['.exe', '.bat', '.cmd']);
const TRACK_RE = /^[\w .()&+-]{1,120}\.exe$/i;
const SGDB_KEY_PAGE = 'https://www.steamgriddb.com/profile/preferences/api';

protocol.registerSchemesAsPrivileged([{ scheme: 'stackd', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null;
let artDir = '';
let minimizedForGame = false;

if (!app.requestSingleInstanceLock()) app.quit();

function inside(base, rel) {
  const full = path.resolve(base, rel);
  return full.startsWith(path.resolve(base) + path.sep) ? full : null;
}

function resolveApp(rel) {
  if (rel === 'vendor/lucide.js') return VENDOR['lucide.js'];
  const m = rel.match(/^vendor\/(inter|space-grotesk)\/(.+)$/);
  if (m) return inside(VENDOR[m[1]], m[2]);
  return inside(UI_DIR, rel);
}

function serve(req) {
  const { host, pathname } = new URL(req.url);
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = host === 'app' ? resolveApp(rel) : host === 'art' ? inside(artDir, rel) : null;
  if (!file || !fs.existsSync(file)) return new Response('Not found', { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

const artUrl = (name) => (name ? `stackd://art/${encodeURIComponent(name)}` : null);

function publicGame(g) {
  return { ...g, art: Object.fromEntries(ART_KINDS.map((k) => [k, artUrl(g.art?.[k])])) };
}

function snapshot() {
  const { games, collections, settings } = store.data;
  return {
    games: games.map(publicGame),
    collections,
    settings: { ...settings, sgdbKey: undefined, hasSgdbKey: Boolean(settings.sgdbKey) },
    running: launcher.snapshot()
  };
}

function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('state', snapshot());
}

function clean(str, max) {
  return String(str ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function colorFor(name) {
  const h = crypto.createHash('md5').update(name.toLowerCase()).digest();
  return COLORS[h[0] % COLORS.length];
}

function removeArt(name) {
  if (!name) return;
  const file = inside(artDir, name);
  if (file) fs.promises.unlink(file).catch(() => {});
}

async function resolveArt(id, kind, spec, game, current) {
  if (spec && spec.keep) return current || null;
  if (!spec) return null;
  const stamp = Date.now().toString(36);
  let buf;
  let ext;
  if (spec.url) {
    ({ buf, ext } = await sgdb.download(spec.url));
  } else if (spec.tmp) {
    const src = inside(path.join(artDir, 'tmp'), String(spec.tmp));
    if (!src || !fs.existsSync(src)) throw new Error('Uploaded image is missing, pick it again');
    buf = await fs.promises.readFile(src);
    ext = path.extname(src).toLowerCase();
  } else if (spec.exeIcon) {
    buf = await detect.iconPng(game.exe).catch(() => null);
    if (!buf) return null;
    ext = '.png';
  } else {
    return current || null;
  }
  const name = `${id}-${kind}-${stamp}${ext}`;
  await fs.promises.writeFile(path.join(artDir, name), buf);
  return name;
}

function validateGame(input) {
  const name = clean(input.name, 80);
  if (!name) throw new Error('Give the game a name');
  const exe = clean(input.exe, 1024);
  if (!exe || !path.isAbsolute(exe)) throw new Error('Pick the game executable');
  if (!RUNNABLE.has(path.extname(exe).toLowerCase())) throw new Error('The executable must be an .exe, .bat or .cmd file');
  if (!fs.existsSync(exe)) throw new Error(`Can't find ${path.basename(exe)}`);
  const trackProcess = clean(input.trackProcess, 120);
  if (trackProcess && !TRACK_RE.test(trackProcess)) throw new Error('Process to track must be a file name like Game.exe');
  const collection = input.collection && store.data.collections.some((c) => c.id === input.collection) ? input.collection : null;
  return {
    name,
    exe,
    args: clean(input.args, 300),
    cwd: clean(input.cwd, 1024),
    trackProcess,
    admin: Boolean(input.admin),
    collection,
    src: clean(input.src, 30) || 'Standalone',
    publisher: clean(input.publisher, 80),
    sgdbId: Number.isInteger(input.sgdbId) ? input.sgdbId : null
  };
}

async function measure(id) {
  const g = store.game(id);
  if (!g) return;
  const size = await detect.dirSize(detect.installRoot(g.exe));
  const fresh = store.game(id);
  if (!fresh || fresh.exe !== g.exe) return;
  fresh.size = size;
  store.save();
  broadcast();
}

async function saveGame(input) {
  const fields = validateGame(input || {});
  const existing = input.id ? store.game(input.id) : null;
  if (input.id && !existing) throw new Error('That game no longer exists');
  const id = existing ? existing.id : crypto.randomUUID();
  const draft = { ...(existing || {}), ...fields };
  const artIn = input.art || {};
  const art = {};
  for (const kind of ART_KINDS) art[kind] = await resolveArt(id, kind, artIn[kind], draft, existing?.art?.[kind]);
  if (existing) for (const kind of ART_KINDS) if (existing.art?.[kind] && existing.art[kind] !== art[kind]) removeArt(existing.art[kind]);

  const exeChanged = !existing || existing.exe !== fields.exe;
  const game = existing
    ? Object.assign(existing, fields, { art })
    : { id, ...fields, art, color: colorFor(fields.name), fav: false, hidden: false, added: Date.now(), lastPlayed: null, playtime: 0, sessions: 0, size: null };
  if (!existing) store.data.games.push(game);
  if (exeChanged) game.size = null;
  store.data.settings.selected = id;
  store.save();
  broadcast();
  if (exeChanged) measure(id).catch(() => {});
  return id;
}

function patchGame(id, patch) {
  const g = store.game(id);
  if (!g) throw new Error('That game no longer exists');
  if ('fav' in patch) g.fav = Boolean(patch.fav);
  if ('hidden' in patch) g.hidden = Boolean(patch.hidden);
  if ('admin' in patch) g.admin = Boolean(patch.admin);
  if ('collection' in patch) g.collection = patch.collection && store.data.collections.some((c) => c.id === patch.collection) ? patch.collection : null;
  store.save();
  broadcast();
}

function removeGame(id) {
  const g = store.game(id);
  if (!g) return;
  for (const kind of ART_KINDS) removeArt(g.art?.[kind]);
  store.data.games = store.data.games.filter((x) => x.id !== id);
  if (store.data.settings.selected === id) store.data.settings.selected = null;
  store.save();
  broadcast();
}

function createCollection(name) {
  const n = clean(name, 40);
  if (!n) throw new Error('Give the collection a name');
  if (store.data.collections.some((c) => c.name.toLowerCase() === n.toLowerCase())) throw new Error(`You already have a collection called ${n}`);
  if (store.data.collections.length >= 50) throw new Error('You can have up to 50 collections');
  const c = { id: crypto.randomUUID(), name: n, color: COLORS[store.data.collections.length % COLORS.length] };
  store.data.collections.push(c);
  store.save();
  broadcast();
  return c.id;
}

function deleteCollection(id) {
  store.data.collections = store.data.collections.filter((c) => c.id !== id);
  for (const g of store.data.games) if (g.collection === id) g.collection = null;
  if (store.data.settings.filter === `col:${id}`) store.data.settings.filter = 'all';
  store.save();
  broadcast();
}

function saveSettings(patch) {
  const s = store.data.settings;
  if ('sgdbKey' in patch) s.sgdbKey = clean(patch.sgdbKey, 64).replace(/[^a-zA-Z0-9]/g, '');
  if ('minimizeOnLaunch' in patch) s.minimizeOnLaunch = Boolean(patch.minimizeOnLaunch);
  if ('sort' in patch && ['recent', 'name', 'playtime', 'added'].includes(patch.sort)) s.sort = patch.sort;
  if ('view' in patch && ['grid', 'list'].includes(patch.view)) s.view = patch.view;
  if ('filter' in patch && typeof patch.filter === 'string' && patch.filter.length < 60) s.filter = patch.filter;
  if ('selected' in patch) s.selected = typeof patch.selected === 'string' ? patch.selected : null;
  store.save();
  if ('sgdbKey' in patch || 'minimizeOnLaunch' in patch) broadcast();
}

async function launchGame(id) {
  const g = store.game(id);
  if (!g) throw new Error('That game no longer exists');
  await launcher.launch(g);
  g.lastPlayed = Date.now();
  g.sessions = (g.sessions || 0) + 1;
  store.save();
  broadcast();
  if (store.data.settings.minimizeOnLaunch && win && !win.isMinimized()) {
    minimizedForGame = true;
    win.minimize();
  }
}

launcher.events.on('change', broadcast);
launcher.events.on('ended', ({ id, seconds }) => {
  const g = store.game(id);
  if (g) {
    g.playtime = (g.playtime || 0) + seconds;
    store.save();
  }
  broadcast();
  if (minimizedForGame && win && Object.keys(launcher.snapshot()).length === 0) {
    minimizedForGame = false;
    win.restore();
  }
});

function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!win || event.sender !== win.webContents) throw new Error('Unknown sender');
    return fn(...args);
  });
}

function registerIpc() {
  handle('state:get', () => snapshot());
  handle('win:minimize', () => win.minimize());
  handle('win:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
  handle('win:close', () => win.close());

  handle('exe:pick', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Choose a game',
      properties: ['openFile'],
      filters: [{ name: 'Games and shortcuts', extensions: ['exe', 'lnk', 'bat', 'cmd'] }]
    });
    return r.canceled ? null : r.filePaths[0];
  });
  handle('exe:inspect', (file) => detect.inspect(clean(file, 1024)));

  handle('art:pick', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Choose an image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'ico', 'gif'] }]
    });
    if (r.canceled) return null;
    const src = r.filePaths[0];
    const ext = path.extname(src).toLowerCase();
    if (!IMAGE_EXT.has(ext)) throw new Error('Pick a PNG, JPG, WebP, GIF or ICO image');
    const stat = await fs.promises.stat(src);
    if (stat.size > 25 * 1024 * 1024) throw new Error('That image is over 25 MB');
    const name = crypto.randomUUID() + ext;
    await fs.promises.copyFile(src, path.join(artDir, 'tmp', name));
    return { tmp: name, url: `stackd://art/tmp/${name}` };
  });

  handle('sgdb:search', (term) => sgdb.search(store.data.settings.sgdbKey, term));
  handle('sgdb:art', (id, kind) => sgdb.art(store.data.settings.sgdbKey, Number(id), kind));
  handle('sgdb:keyPage', () => shell.openExternal(SGDB_KEY_PAGE));

  handle('game:save', (input) => saveGame(input));
  handle('game:patch', (id, patch) => patchGame(String(id), patch || {}));
  handle('game:remove', (id) => removeGame(String(id)));
  handle('game:launch', (id) => launchGame(String(id)));
  handle('game:reveal', (id) => {
    const g = store.game(String(id));
    if (!g) throw new Error('That game no longer exists');
    if (!fs.existsSync(g.exe)) throw new Error(`Can't find ${path.basename(g.exe)}`);
    shell.showItemInFolder(g.exe);
  });

  handle('collection:create', (name) => createCollection(name));
  handle('collection:delete', (id) => deleteCollection(String(id)));
  handle('settings:save', (patch) => saveSettings(patch || {}));
  handle('data:reveal', () => shell.openPath(app.getPath('userData')));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    frame: false,
    show: false,
    backgroundColor: '#05070d',
    title: 'Stackd',
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });
  win.once('ready-to-show', () => win.show());
  win.on('maximize', () => win.webContents.send('window', { maximized: true }));
  win.on('unmaximize', () => win.webContents.send('window', { maximized: false }));
  win.on('focus', () => (minimizedForGame = false));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadURL('stackd://app/index.html');
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  const dataDir = app.getPath('userData');
  store.init(dataDir);
  artDir = path.join(dataDir, 'art');
  fs.rmSync(path.join(artDir, 'tmp'), { recursive: true, force: true });
  fs.mkdirSync(path.join(artDir, 'tmp'), { recursive: true });
  for (const g of store.data.games) if (g.size == null && fs.existsSync(g.exe)) measure(g.id).catch(() => {});

  Menu.setApplicationMenu(null);
  protocol.handle('stackd', serve);
  registerIpc();
  createWindow();
});

app.on('before-quit', () => {
  launcher.stopAll();
  store.flush();
});

app.on('window-all-closed', () => app.quit());
