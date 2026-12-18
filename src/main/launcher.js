const path = require('node:path');
const fs = require('node:fs');
const { spawn, execFile } = require('node:child_process');
const { EventEmitter } = require('node:events');

const POLL_MS = 4000;
const APPEAR_GRACE_MS = 120000;
const IMAGE_RE = /^[\w .()&+-]{1,120}\.exe$/i;

const events = new EventEmitter();
const running = new Map();

function parseArgs(str) {
  const out = [];
  let cur = '';
  let quoted = false;
  let has = false;
  for (const ch of String(str || '')) {
    if (ch === '"') {
      quoted = !quoted;
      has = true;
    } else if (/\s/.test(ch) && !quoted) {
      if (has) out.push(cur);
      cur = '';
      has = false;
    } else {
      cur += ch;
      has = true;
    }
  }
  if (has) out.push(cur);
  return out;
}

function isRunning(image) {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FI', `IMAGENAME eq ${image}`, '/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 5000 }, (err, out) => {
      resolve(!err && out.toLowerCase().includes(`"${image.toLowerCase()}"`));
    });
  });
}

function waitForSpawn(child) {
  return new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', reject);
  });
}

function startAdmin(game, cwd) {
  const cmd = ['Start-Process -FilePath $env:STACKD_EXE -WorkingDirectory $env:STACKD_CWD -Verb RunAs'];
  if (game.args) cmd.push('-ArgumentList $env:STACKD_ARGS');
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd.join(' ')], {
    env: { ...process.env, STACKD_EXE: game.exe, STACKD_CWD: cwd, STACKD_ARGS: game.args || '' },
    windowsHide: true,
    stdio: 'ignore'
  });
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => (code === 0 ? resolve() : reject(new Error('Admin launch was cancelled'))));
  });
}

async function start(game, cwd) {
  const ext = path.extname(game.exe).toLowerCase();
  if (game.admin) return startAdmin(game, cwd);
  if (ext === '.bat' || ext === '.cmd') {
    const line = `"${game.exe}"${game.args ? ' ' + game.args : ''}`;
    const child = spawn('cmd.exe', ['/d', '/s', '/c', `"${line}"`], { cwd, detached: true, stdio: 'ignore', windowsVerbatimArguments: true });
    await waitForSpawn(child);
    child.unref();
    return;
  }
  const child = spawn(game.exe, parseArgs(game.args), { cwd, detached: true, stdio: 'ignore' });
  await waitForSpawn(child);
  child.unref();
}

function finish(id) {
  const run = running.get(id);
  if (!run) return;
  clearInterval(run.timer);
  running.delete(id);
  const seconds = run.seen ? Math.max(0, Math.round((run.lastSeen - run.start) / 1000)) : 0;
  events.emit('ended', { id, start: run.start, seconds });
}

async function launch(game) {
  if (running.has(game.id)) throw new Error(`${game.name} is already running`);
  if (!fs.existsSync(game.exe)) throw new Error(`Can't find ${path.basename(game.exe)}. It may have been moved or uninstalled`);
  const cwd = game.cwd && fs.existsSync(game.cwd) ? game.cwd : path.dirname(game.exe);
  const image = IMAGE_RE.test(game.trackProcess || '') ? game.trackProcess : path.basename(game.exe);
  const trackable = process.platform === 'win32' && IMAGE_RE.test(image);

  const run = { start: Date.now(), lastSeen: Date.now(), seen: !trackable, image, timer: null };
  running.set(game.id, run);
  events.emit('change');

  try {
    await start(game, cwd);
  } catch (err) {
    running.delete(game.id);
    events.emit('change');
    const file = path.basename(game.exe);
    if (err.code === 'ENOENT') throw new Error(`Can't find ${file}`);
    if (['EACCES', 'EPERM', 'UNKNOWN'].includes(err.code)) throw new Error(`Windows blocked ${file}. Try turning on Run as administrator`);
    throw new Error(err.code ? `Couldn't launch ${file} (${err.code})` : err.message);
  }

  if (!trackable) {
    run.lastSeen = run.start;
    finish(game.id);
    return;
  }

  run.timer = setInterval(async () => {
    if (run.busy) return;
    run.busy = true;
    const alive = await isRunning(run.image);
    run.busy = false;
    if (!running.has(game.id)) return;
    const now = Date.now();
    if (alive) {
      run.seen = true;
      run.lastSeen = now;
      run.misses = 0;
    } else if (run.seen) {
      run.misses = (run.misses || 0) + 1;
      if (run.misses >= 2) finish(game.id);
    } else if (now - run.start > APPEAR_GRACE_MS) {
      finish(game.id);
    }
  }, POLL_MS);
}

function stopAll() {
  for (const [id, run] of running) {
    if (run.seen) run.lastSeen = Date.now();
    finish(id);
  }
}

function snapshot() {
  const out = {};
  for (const [id, run] of running) out[id] = run.start;
  return out;
}

module.exports = { launch, stopAll, snapshot, events };
