const { net } = require('electron');

const BASE = 'https://www.steamgriddb.com/api/v2';
const MAX_BYTES = 25 * 1024 * 1024;
const KINDS = {
  cover: '/grids/game/{id}?dimensions=600x900,342x482,660x930&types=static',
  hero: '/heroes/game/{id}?types=static',
  logo: '/logos/game/{id}?types=static',
  icon: '/icons/game/{id}?types=static'
};
const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/x-icon': '.ico', 'image/vnd.microsoft.icon': '.ico' };

async function get(key, route) {
  if (!key) throw new Error('Add a SteamGridDB API key in Settings first');
  let res;
  try {
    res = await net.fetch(BASE + route, { headers: { Authorization: `Bearer ${key}` } });
  } catch {
    throw new Error("Couldn't reach SteamGridDB. Check your connection");
  }
  if (res.status === 401) throw new Error('SteamGridDB rejected your API key');
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`SteamGridDB returned an error (${res.status})`);
  const body = await res.json();
  if (!body.success) throw new Error('SteamGridDB returned an error');
  return body.data || [];
}

async function search(key, term) {
  const q = String(term || '').trim().slice(0, 100);
  if (!q) return [];
  const list = await get(key, `/search/autocomplete/${encodeURIComponent(q)}`);
  return list.slice(0, 10).map((g) => ({
    id: g.id,
    name: g.name,
    year: g.release_date ? new Date(g.release_date * 1000).getFullYear() : null
  }));
}

async function art(key, id, kind) {
  if (!KINDS[kind] || !Number.isInteger(id)) throw new Error('Invalid artwork request');
  const list = await get(key, KINDS[kind].replace('{id}', id));
  return list.slice(0, 24).map((a) => ({ url: a.url, thumb: a.thumb || a.url, width: a.width, height: a.height }));
}

function allowed(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'steamgriddb.com' || u.hostname.endsWith('.steamgriddb.com'));
  } catch {
    return false;
  }
}

async function download(url) {
  if (!allowed(url)) throw new Error('Artwork can only be downloaded from SteamGridDB');
  const res = await net.fetch(url);
  if (!res.ok) throw new Error(`Artwork download failed (${res.status})`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  const ext = EXT[type];
  if (!ext) throw new Error('SteamGridDB sent an unsupported image type');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('Artwork file is too large');
  return { buf, ext };
}

module.exports = { search, art, download };
