import { esc, icon, paintIcons, errMsg, fmtPlaytime, fmtAgo, fmtDate, fmtSize, fmtClock, gradient } from './util.js';
import { openModal, confirmDialog, toast, openMenu, closeMenu, menuOpen, topModal } from './ui.js';
import { openEditor } from './editor.js';
import { openSettings } from './settings.js';

const api = window.stackd;
const $ = (id) => document.getElementById(id);

const NAV = [
  { id: 'all', label: 'All games', icon: 'library' },
  { id: 'recent', label: 'Recently played', icon: 'clock' },
  { id: 'fav', label: 'Favorites', icon: 'star' },
  { id: 'hidden', label: 'Hidden', icon: 'eye-off' }
];
const RECENT_MS = 30 * 86400000;

const ui = { state: null, q: '', filter: 'all', sort: 'recent', view: 'grid', sel: null, ready: false };

const games = () => ui.state.games;
const gameById = (id) => games().find((g) => g.id === id);
const colById = (id) => ui.state.collections.find((c) => c.id === id);
const isRunning = (id) => Boolean(ui.state.running[id]);

const tests = {
  all: (g) => !g.hidden,
  recent: (g) => !g.hidden && g.lastPlayed && Date.now() - g.lastPlayed < RECENT_MS,
  fav: (g) => !g.hidden && g.fav,
  hidden: (g) => g.hidden
};

function matchFilter(g, filter) {
  if (filter.startsWith('col:')) return !g.hidden && g.collection === filter.slice(4);
  return (tests[filter] || tests.all)(g);
}

const sorters = {
  recent: (a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || b.added - a.added,
  name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  playtime: (a, b) => (b.playtime || 0) - (a.playtime || 0) || a.name.localeCompare(b.name),
  added: (a, b) => b.added - a.added
};

function visible() {
  const needle = ui.q.trim().toLowerCase();
  return games()
    .filter((g) => matchFilter(g, ui.filter))
    .filter((g) => !needle || g.name.toLowerCase().includes(needle))
    .sort(sorters[ui.sort] || sorters.recent);
}

function filterLabel(filter) {
  if (filter.startsWith('col:')) return colById(filter.slice(4))?.name || 'Collection';
  return NAV.find((n) => n.id === filter)?.label || 'All games';
}

let prefTimer = null;
function persistPrefs() {
  clearTimeout(prefTimer);
  prefTimer = setTimeout(() => {
    api.saveSettings({ filter: ui.filter, sort: ui.sort, view: ui.view, selected: ui.sel }).catch(() => {});
  }, 300);
}

function renderNav() {
  $('nav').innerHTML = NAV.map((n) => {
    const count = games().filter((g) => matchFilter(g, n.id)).length;
    return `<button type="button" class="nav-item ${ui.filter === n.id ? 'on' : ''}" data-filter="${n.id}">${icon(n.icon)}<span class="name">${n.label}</span><span class="count num">${count}</span></button>`;
  }).join('');
  $('cols').innerHTML = ui.state.collections.map((c) => {
    const key = `col:${c.id}`;
    const count = games().filter((g) => matchFilter(g, key)).length;
    return `<button type="button" class="nav-item ${ui.filter === key ? 'on' : ''}" data-filter="${esc(key)}" data-col="${esc(c.id)}"><span class="dot" style="background:${esc(c.color)}"></span><span class="name">${esc(c.name)}</span><span class="count num">${count}</span></button>`;
  }).join('');
  const all = games().filter((g) => !g.hidden);
  $('stat-count').textContent = all.length;
  $('stat-size').textContent = fmtSize(all.reduce((n, g) => n + (g.size || 0), 0));
  $('stat-time').textContent = fmtPlaytime(all.reduce((n, g) => n + (g.playtime || 0), 0));
}

function coverHtml(g) {
  const running = isRunning(g.id);
  const inner = g.art.cover
    ? `<img class="art" src="${esc(g.art.cover)}" alt="" draggable="false" loading="lazy">`
    : `${g.art.icon ? `<img class="exe-icon" src="${esc(g.art.icon)}" alt="" draggable="false">` : ''}<span class="name">${esc(g.name)}</span>`;
  const badges = `${running ? '<span class="badge live"><span class="live-dot"></span>Playing</span>' : ''}${g.fav ? `<span class="badge fav" title="Favorite">${icon('star')}</span>` : ''}`;
  return `<div class="cover" style="background:${gradient(g.color)}">${inner}<div class="badges">${badges}</div></div>`;
}

function thumbHtml(g) {
  if (g.art.cover) return `<span class="thumb"><img src="${esc(g.art.cover)}" alt="" draggable="false"></span>`;
  if (g.art.icon) return `<span class="thumb" style="background:${gradient(g.color)}"><img class="small" src="${esc(g.art.icon)}" alt="" draggable="false"></span>`;
  return `<span class="thumb" style="background:${gradient(g.color)}"></span>`;
}

function renderJump() {
  const el = $('jump');
  const recent = games().filter((g) => !g.hidden && g.lastPlayed).sort(sorters.recent).slice(0, 3);
  const show = ui.filter === 'all' && !ui.q.trim() && recent.length > 0;
  el.hidden = !show;
  if (!show) return;
  el.innerHTML = `<h2 class="section-title">Jump back in</h2><div class="jump-row">${recent.map((g) => {
    const bg = g.art.hero || g.art.cover;
    const top = g.art.logo ? `<img class="logo" src="${esc(g.art.logo)}" alt="${esc(g.name)}" draggable="false">` : `<span class="title">${esc(g.name)}</span>`;
    const when = isRunning(g.id) ? 'Playing now' : `Played ${fmtAgo(g.lastPlayed).toLowerCase()}`;
    return `<button type="button" class="jump-card" data-id="${esc(g.id)}" data-play="1" style="background:${gradient(g.color)}" title="Play ${esc(g.name)}">
      ${bg ? `<img class="bg" src="${esc(bg)}" alt="" draggable="false">` : ''}${top}
      <span class="bar"><span class="meta"><b>${esc(when)}</b><small class="num">${fmtPlaytime(g.playtime)} total</small></span><span class="play-dot">${icon('play')}</span></span>
    </button>`;
  }).join('')}</div>`;
}

function renderGames() {
  const list = visible();
  $('heading').textContent = filterLabel(ui.filter);
  $('count').textContent = `${list.length} ${list.length === 1 ? 'game' : 'games'}`;
  document.querySelectorAll('.seg [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === ui.view));
  const el = $('games');

  if (!games().length) {
    $('list-head').hidden = true;
    el.innerHTML = `<div class="empty"><img src="assets/logo.png" alt=""><b>Your library is empty</b><span>Add a game by picking its .exe, or drop the file anywhere in this window.</span><button type="button" class="btn primary" data-action="add">${icon('plus')}Add your first game</button></div>`;
    return;
  }
  $('list-head').hidden = false;
  if (!list.length) {
    el.innerHTML = `<div class="empty"><b>No games match this view</b><span>Try another search or filter.</span><button type="button" class="btn" data-action="reset">Clear filters</button></div>`;
    return;
  }
  if (ui.view === 'list') {
    el.innerHTML = `<div class="table"><div class="trow head"><span></span><span>Name</span><span>Source</span><span>Playtime</span><span>Last played</span></div>${list.map((g) => `
      <button type="button" class="trow ${g.id === ui.sel ? 'on' : ''}" data-id="${esc(g.id)}">
        ${thumbHtml(g)}
        <span class="nm">${esc(g.name)}${isRunning(g.id) ? '<span class="badge live"><span class="live-dot"></span>Playing</span>' : ''}</span>
        <span class="dim">${esc(g.src)}</span>
        <span class="dim num">${fmtPlaytime(g.playtime)}</span>
        <span class="dim">${fmtAgo(g.lastPlayed)}</span>
      </button>`).join('')}</div>`;
    return;
  }
  el.innerHTML = `<div class="grid">${list.map((g) => `
    <button type="button" class="card ${g.id === ui.sel ? 'on' : ''}" data-id="${esc(g.id)}" title="${esc(g.name)}">
      ${coverHtml(g)}
      <span class="title">${esc(g.name)}</span>
      <span class="sub num">${g.playtime ? fmtPlaytime(g.playtime) + ' played' : 'Not played yet'}</span>
    </button>`).join('')}</div>`;
}

function renderDetails() {
  const el = $('details');
  const g = gameById(ui.sel);
  $('tint').style.background = g ? `radial-gradient(closest-side, ${g.color}, transparent)` : 'none';
  if (!g) {
    el.innerHTML = `<div class="empty" style="margin:auto 10px"><b>No game selected</b><span>Pick a game to see its details and launch options.</span></div>`;
    return;
  }
  const run = ui.state.running[g.id];
  const col = colById(g.collection);
  const hero = g.art.hero || g.art.cover;
  const big = g.art.logo ? `<img class="logo" src="${esc(g.art.logo)}" alt="${esc(g.name)}" draggable="false">` : `<span class="big">${esc(g.name)}</span>`;
  el.innerHTML = `
    <div class="hero" style="background:${gradient(g.color)}">
      ${hero ? `<img class="bg" src="${esc(hero)}" alt="" draggable="false">` : ''}
      <span class="chip">${esc(g.src)}</span>
      ${big}
    </div>
    <div class="d-pad d-head">
      <h2>${esc(g.name)}</h2>
      <span>${esc([g.publisher, `Added ${fmtDate(g.added)}`].filter(Boolean).join(', '))}</span>
    </div>
    <div class="d-pad d-actions">
      ${run
        ? `<button type="button" class="btn primary play running" disabled>${icon('gamepad-2')}Playing <span class="num elapsed" data-start="${run}">${fmtClock(Date.now() - run)}</span></button>`
        : `<button type="button" class="btn primary play" data-action="play">${icon('play')}Play</button>`}
      <button type="button" class="btn" data-action="edit" title="Edit game">${icon('pencil')}Edit</button>
      <button type="button" class="btn" data-action="more" title="More options" aria-label="More options" style="width:46px;padding:0">${icon('ellipsis')}</button>
    </div>
    <dl class="stats">
      <div><dt>Playtime</dt><dd class="num">${fmtPlaytime(g.playtime)}</dd></div>
      <div><dt>Last played</dt><dd>${fmtAgo(g.lastPlayed)}</dd></div>
      <div><dt>Sessions</dt><dd class="num">${(g.sessions || 0).toLocaleString()}</dd></div>
      <div><dt>Install size</dt><dd class="num">${fmtSize(g.size)}</dd></div>
    </dl>
    <div class="d-launch">
      <span class="hint">Executable</span>
      <div class="pathbox"><span title="${esc(g.exe)}">${esc(g.exe)}</span><button type="button" class="icon-btn" data-action="reveal" title="Open file location" aria-label="Open file location">${icon('folder-open')}</button></div>
      ${g.args ? `<span class="hint" style="margin-top:6px">Launch arguments</span><div class="pathbox"><span>${esc(g.args)}</span></div>` : ''}
      ${col ? `<span class="hint" style="margin-top:6px">Collection</span><div><span class="chip" style="background:rgba(255,255,255,0.05)"><span class="dot" style="background:${esc(col.color)};margin:0"></span>${esc(col.name)}</span></div>` : ''}
      <label class="check" style="margin-top:10px"><input type="checkbox" data-toggle="admin" ${g.admin ? 'checked' : ''}>Run as administrator</label>
      <label class="check"><input type="checkbox" data-toggle="minimize" ${ui.state.settings.minimizeOnLaunch ? 'checked' : ''}>Minimize Stackd while playing</label>
    </div>`;
}

function render() {
  const list = visible();
  if (!gameById(ui.sel)) ui.sel = list[0]?.id || null;
  renderNav();
  renderJump();
  renderGames();
  renderDetails();
  paintIcons($('nav').parentElement);
  paintIcons($('library'));
  paintIcons($('details'));
}

function select(id) {
  if (!gameById(id) || ui.sel === id) return;
  ui.sel = id;
  document.querySelectorAll('#games [data-id]').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  renderDetails();
  paintIcons($('details'));
  persistPrefs();
}

function setFilter(filter) {
  ui.filter = filter;
  const list = visible();
  if (list.length && !list.some((g) => g.id === ui.sel)) ui.sel = list[0].id;
  $('library').scrollTop = 0;
  render();
  persistPrefs();
}

async function run(task, okMsg) {
  try {
    const out = await task();
    if (okMsg) toast(okMsg);
    return out;
  } catch (err) {
    toast(errMsg(err), 'error');
    return undefined;
  }
}

async function play(id) {
  const g = gameById(id);
  if (!g || isRunning(id)) return;
  const btn = document.querySelector('#details [data-action="play"]');
  if (btn && ui.sel === id) {
    btn.disabled = true;
    btn.innerHTML = `${icon('loader-circle', 'spin')}Starting`;
    paintIcons(btn);
  }
  const ok = await run(() => api.launch(id).then(() => true));
  if (!ok) {
    renderDetails();
    paintIcons($('details'));
  }
}

async function removeGame(id) {
  const g = gameById(id);
  if (!g) return;
  const yes = await confirmDialog({
    title: 'Remove from library?',
    body: `${g.name} will be removed from Stackd along with its artwork and playtime history. The game itself stays installed.`,
    confirm: 'Remove game',
    danger: true
  });
  if (yes) await run(() => api.removeGame(id), `Removed ${g.name}`);
}

function gameMenu(id, x, y) {
  const g = gameById(id);
  if (!g) return;
  const cols = ui.state.collections;
  const items = [
    isRunning(id) ? null : { label: 'Play', icon: 'play', act: () => play(id) },
    { label: g.fav ? 'Remove from favorites' : 'Add to favorites', icon: g.fav ? 'star-off' : 'star', act: () => run(() => api.patchGame(id, { fav: !g.fav })) },
    { label: 'Edit', icon: 'pencil', act: () => editGame(id) },
    { label: 'Open file location', icon: 'folder-open', act: () => run(() => api.reveal(id)) },
    cols.length ? '-' : null,
    cols.length ? { heading: 'Collection' } : null,
    ...cols.map((c) => ({ label: c.name, icon: g.collection === c.id ? 'check' : 'folder', act: () => run(() => api.patchGame(id, { collection: g.collection === c.id ? null : c.id })) })),
    '-',
    { label: g.hidden ? 'Show in library' : 'Hide from library', icon: g.hidden ? 'eye' : 'eye-off', act: () => run(() => api.patchGame(id, { hidden: !g.hidden })) },
    { label: 'Remove from library', icon: 'trash-2', danger: true, act: () => removeGame(id) }
  ].filter(Boolean);
  openMenu(items, x, y);
}

function collectionMenu(id, x, y) {
  const c = colById(id);
  if (!c) return;
  openMenu([
    {
      label: 'Delete collection',
      icon: 'trash-2',
      danger: true,
      act: async () => {
        const yes = await confirmDialog({ title: `Delete ${c.name}?`, body: 'Games in it stay in your library, they just leave this collection.', confirm: 'Delete collection', danger: true });
        if (yes) await run(() => api.deleteCollection(id), `Deleted ${c.name}`);
      }
    }
  ], x, y);
}

function focusGame(id) {
  ui.sel = id;
  const g = gameById(id);
  if (g && !matchFilter(g, ui.filter)) ui.filter = 'all';
  render();
  persistPrefs();
}

function addGame(file) {
  if (topModal()) return;
  openEditor({ api, state: ui.state, file, onSaved: focusGame });
}

function editGame(id) {
  const g = gameById(id);
  if (!g || topModal()) return;
  openEditor({ api, state: ui.state, game: g, onSaved: focusGame });
}

function bind() {
  $('win-min').onclick = () => api.minimize();
  $('win-max').onclick = () => api.maximize();
  $('win-close').onclick = () => api.close();
  api.onWindow(({ maximized }) => {
    const b = $('win-max');
    b.title = b.ariaLabel = maximized ? 'Restore' : 'Maximize';
    b.innerHTML = icon(maximized ? 'copy' : 'square');
    paintIcons(b);
  });

  $('nav').parentElement.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (b) setFilter(b.dataset.filter);
  });
  $('cols').addEventListener('contextmenu', (e) => {
    const b = e.target.closest('[data-col]');
    if (!b) return;
    e.preventDefault();
    collectionMenu(b.dataset.col, e.clientX, e.clientY);
  });

  const form = $('newcol-form');
  const input = $('newcol-input');
  $('new-col').onclick = () => {
    form.hidden = false;
    input.value = '';
    input.focus();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      form.hidden = true;
    }
  });
  input.addEventListener('blur', () => setTimeout(() => (form.hidden = true), 120));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    const id = await run(() => api.createCollection(name));
    if (id) {
      form.hidden = true;
      setFilter(`col:${id}`);
    }
  });

  $('search').addEventListener('input', (e) => {
    ui.q = e.target.value;
    render();
  });
  $('sort').addEventListener('change', (e) => {
    ui.sort = e.target.value;
    render();
    persistPrefs();
  });
  document.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b || ui.view === b.dataset.view) return;
    ui.view = b.dataset.view;
    render();
    persistPrefs();
  });
  $('add-game').onclick = () => addGame();
  $('open-settings').onclick = () => !topModal() && openSettings({ api, state: ui.state });

  $('library').addEventListener('click', (e) => {
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (act === 'add') return addGame();
    if (act === 'reset') {
      ui.q = '';
      $('search').value = '';
      return setFilter('all');
    }
    const card = e.target.closest('[data-id]');
    if (!card) return;
    if (card.dataset.play) {
      select(card.dataset.id);
      return play(card.dataset.id);
    }
    select(card.dataset.id);
  });
  $('library').addEventListener('dblclick', (e) => {
    const card = e.target.closest('#games [data-id]');
    if (card) play(card.dataset.id);
  });
  $('library').addEventListener('contextmenu', (e) => {
    const card = e.target.closest('[data-id]');
    if (!card) return;
    e.preventDefault();
    select(card.dataset.id);
    gameMenu(card.dataset.id, e.clientX, e.clientY);
  });

  $('details').addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || !ui.sel) return;
    const id = ui.sel;
    if (b.dataset.action === 'play') play(id);
    if (b.dataset.action === 'edit') editGame(id);
    if (b.dataset.action === 'reveal') run(() => api.reveal(id));
    if (b.dataset.action === 'more') {
      const r = b.getBoundingClientRect();
      gameMenu(id, r.right - 220, r.bottom + 6);
    }
  });
  $('details').addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t === 'admin') run(() => api.patchGame(ui.sel, { admin: e.target.checked }));
    if (t === 'minimize') run(() => api.saveSettings({ minimizeOnLaunch: e.target.checked }).then(() => (ui.state.settings.minimizeOnLaunch = e.target.checked)));
  });

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if (menuOpen()) return closeMenu();
      if (topModal()) return topModal().close();
      if (document.activeElement === $('search') && ui.q) {
        ui.q = '';
        $('search').value = '';
        return render();
      }
    }
    if (topModal()) return;
    if (mod && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      addGame();
    }
    if (mod && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('search').focus();
      $('search').select();
    }
  });

  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e) || topModal()) return;
    depth++;
    $('dropveil').hidden = false;
  });
  window.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (!depth) $('dropveil').hidden = true;
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    $('dropveil').hidden = true;
    if (topModal()) return;
    const file = e.dataTransfer.files[0];
    if (file) addGame(api.pathForFile(file));
  });

  setInterval(() => {
    document.querySelectorAll('.elapsed[data-start]').forEach((el) => (el.textContent = fmtClock(Date.now() - Number(el.dataset.start))));
  }, 1000);
}

function apply(state) {
  const scroll = $('library').scrollTop;
  ui.state = state;
  if (ui.filter.startsWith('col:') && !colById(ui.filter.slice(4))) ui.filter = 'all';
  render();
  $('library').scrollTop = scroll;
}

async function start() {
  paintIcons();
  bind();
  const state = await api.getState();
  const s = state.settings;
  ui.filter = s.filter || 'all';
  ui.sort = s.sort || 'recent';
  ui.view = s.view || 'grid';
  ui.sel = s.selected;
  $('sort').value = ui.sort;
  apply(state);
  api.onState(apply);
}

start();
