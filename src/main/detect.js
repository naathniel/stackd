const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { app, shell } = require('electron');

const RUNNABLE = new Set(['.exe', '.bat', '.cmd']);
const NESTED = new Set(['bin', 'binaries', 'win64', 'win32', 'x64', 'x86', 'game', 'ship', 'content', 'retail', 'release', 'shipping']);

function versionInfo(exe) {
  if (process.platform !== 'win32' || path.extname(exe).toLowerCase() !== '.exe') return Promise.resolve({});
  const cmd = '(Get-Item -LiteralPath $env:STACKD_EXE).VersionInfo | Select-Object ProductName,FileDescription,CompanyName | ConvertTo-Json -Compress';
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', cmd],
      { env: { ...process.env, STACKD_EXE: exe }, windowsHide: true, timeout: 8000 },
      (err, out) => {
        if (err) return resolve({});
        try {
          resolve(JSON.parse(out) || {});
        } catch {
          resolve({});
        }
      }
    );
  });
}

function prettyName(exe) {
  return path
    .basename(exe, path.extname(exe))
    .replace(/[_.-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b(win64|x64|dx11|dx12|shipping)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanName(raw) {
  const name = String(raw || '').replace(/[\u0000-\u001f\u2122\u00ae\u00a9]/g, '').trim();
  return /^(launcher|game|application|setup)$/i.test(name) ? '' : name;
}

function platform(exe) {
  const p = exe.toLowerCase();
  if (p.includes('\\steamapps\\') || p.includes('/steamapps/')) return 'Steam';
  if (p.includes('epic games')) return 'Epic';
  if (p.includes('gog')) return 'GOG';
  if (p.includes('xboxgames') || p.includes('windowsapps')) return 'Xbox';
  if (p.includes('ubisoft')) return 'Ubisoft';
  if (p.includes('ea games') || p.includes('electronic arts')) return 'EA';
  if (p.includes('battle.net')) return 'Battle.net';
  if (p.includes('riot games')) return 'Riot';
  return 'Standalone';
}

function installRoot(exe) {
  const parts = exe.split(/[\\/]/);
  const common = parts.findIndex((p, i) => p.toLowerCase() === 'common' && parts[i - 1]?.toLowerCase() === 'steamapps');
  if (common !== -1 && parts[common + 1]) return parts.slice(0, common + 2).join(path.sep);
  let dir = path.dirname(exe);
  while (NESTED.has(path.basename(dir).toLowerCase()) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  return dir;
}

async function dirSize(root) {
  let total = 0;
  let seen = 0;
  const stack = [root];
  while (stack.length && seen < 250000) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      seen++;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(full);
      else if (e.isFile()) {
        try {
          total += (await fs.promises.stat(full)).size;
        } catch {}
      }
    }
  }
  return total;
}

async function resolveTarget(file) {
  if (path.extname(file).toLowerCase() !== '.lnk' || process.platform !== 'win32') return { exe: file, args: '', cwd: '' };
  const link = shell.readShortcutLink(file);
  return { exe: link.target, args: link.args || '', cwd: link.cwd || '' };
}

async function inspect(file) {
  const target = await resolveTarget(file);
  const exe = path.resolve(target.exe);
  const ext = path.extname(exe).toLowerCase();
  if (!RUNNABLE.has(ext)) throw new Error('Pick an .exe, .bat, .cmd or a shortcut to one');
  const stat = await fs.promises.stat(exe).catch(() => null);
  if (!stat || !stat.isFile()) throw new Error('That file no longer exists');
  const info = await versionInfo(exe);
  const name = cleanName(info.ProductName) || cleanName(info.FileDescription) || prettyName(exe);
  let icon = '';
  try {
    icon = (await app.getFileIcon(exe, { size: 'large' })).toDataURL();
  } catch {}
  return {
    exe,
    name: name.slice(0, 80),
    publisher: cleanName(info.CompanyName),
    src: platform(exe),
    cwd: target.cwd || path.dirname(exe),
    args: target.args,
    trackProcess: ext === '.exe' ? path.basename(exe) : '',
    icon
  };
}

async function iconPng(exe) {
  const img = await app.getFileIcon(exe, { size: 'large' });
  return img.isEmpty() ? null : img.toPNG();
}

module.exports = { inspect, iconPng, installRoot, dirSize };
