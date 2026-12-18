import { esc, icon, paintIcons, errMsg, gradient } from './util.js';
import { openModal, toast } from './ui.js';

const KINDS = [
  { id: 'cover', label: 'Cover', ratio: 'r-cover' },
  { id: 'hero', label: 'Banner', ratio: 'r-hero' },
  { id: 'logo', label: 'Logo', ratio: 'r-logo', contain: true },
  { id: 'icon', label: 'Icon', ratio: 'r-icon', contain: true }
];

const keyOf = (spec) => (!spec ? 'none' : spec.keep ? 'keep' : spec.exeIcon ? 'exe' : spec.tmp ? `tmp:${spec.tmp}` : `url:${spec.url}`);
const dirOf = (p) => p.replace(/[\\/][^\\/]*$/, '');
const baseOf = (p) => p.split(/[\\/]/).pop();

function stripSpec(spec) {
  if (!spec) return null;
  if (spec.keep) return { keep: true };
  if (spec.exeIcon) return { exeIcon: true };
  if (spec.tmp) return { tmp: spec.tmp };
  return { url: spec.url };
}

export function openEditor({ api, state, game, file, onSaved }) {
  const editing = Boolean(game);
  const ed = {
    exe: game?.exe || '',
    name: game?.name || '',
    src: game?.src || '',
    publisher: game?.publisher || '',
    cwd: game?.cwd || '',
    args: game?.args || '',
    trackProcess: game?.trackProcess || '',
    admin: Boolean(game?.admin),
    collection: game?.collection || '',
    color: game?.color || '#2f6bff',
    exeIcon: '',
    detected: false,
    inspecting: false,
    nameTouched: editing,
    hasKey: state.settings.hasSgdbKey,
    term: game?.name || '',
    matches: [],
    matchId: game?.sgdbId ?? null,
    searching: false,
    searchError: '',
    searchedOnce: false,
    results: {},
    loading: {},
    errors: {},
    token: 0,
    tab: 'cover',
    picks: {},
    userPicked: {},
    uploads: {},
    saving: false
  };
  for (const k of KINDS) ed.picks[k.id] = game?.art[k.id] ? { keep: true, preview: game.art[k.id] } : null;

  const signature = () =>
    JSON.stringify([ed.exe, ed.name.trim(), ed.cwd, ed.args, ed.trackProcess, ed.admin, ed.collection, KINDS.map((k) => keyOf(ed.picks[k.id]))]);
  const initial = signature();

  const cols = state.collections.map((c) => `<option value="${esc(c.id)}" ${c.id === ed.collection ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  const handle = openModal({
    html: `<form id="ed-form" autocomplete="off" novalidate>
      <div class="dlg-head"><img src="assets/logo.png" alt=""><h2>${editing ? 'Edit game' : 'Add game'}</h2>
        <button type="button" class="icon-btn" data-close title="Close (Esc)" aria-label="Close">${icon('x')}</button></div>
      <div class="dlg-body">
        <section class="sec"><span class="hint">Executable</span><div id="ed-exe"></div></section>
        <section class="two">
          <label class="lbl"><span>Name</span><input class="field" id="ed-name" maxlength="80" value="${esc(ed.name)}" placeholder="Game name"></label>
          <label class="lbl"><span>Collection</span><select class="field" id="ed-col"><option value="">None</option>${cols}</select></label>
        </section>
        <section class="sec">
          <div class="sec-row"><span class="hint">Artwork</span><div class="seg" id="ed-tabs" role="tablist" aria-label="Artwork type"></div></div>
          <div id="ed-keynote"></div>
          <div id="ed-searchrow" style="display:flex;gap:10px">
            <label class="search" style="max-width:none;flex:1 1 auto">${icon('search')}<input class="field" id="ed-term" type="search" maxlength="100" placeholder="Search SteamGridDB" aria-label="Search SteamGridDB" value="${esc(ed.term)}"></label>
            <select class="field" id="ed-match" aria-label="Matched game" style="max-width:260px" hidden></select>
          </div>
          <div class="tiles" id="ed-tiles"></div>
          <span class="hint" id="ed-arthint"></span>
        </section>
        <section class="sec">
          <span class="hint">Launch options</span>
          <div class="two">
            <label class="lbl"><span>Arguments</span><input class="field mono" id="ed-args" maxlength="300" placeholder="-windowed -nosplash" value="${esc(ed.args)}" spellcheck="false"></label>
            <label class="lbl"><span>Working directory</span><input class="field mono" id="ed-cwd" maxlength="1024" placeholder="Folder of the executable" value="${esc(ed.cwd)}" spellcheck="false"></label>
          </div>
          <label class="lbl"><span>Process to track for playtime</span><input class="field mono" id="ed-track" maxlength="120" placeholder="Game.exe" value="${esc(ed.trackProcess)}" spellcheck="false"></label>
          <span class="hint" style="margin-top:-4px">If the file you picked is a launcher that opens another exe, put the real game's exe name here so playtime stays accurate.</span>
          <label class="check"><input type="checkbox" id="ed-admin" ${ed.admin ? 'checked' : ''}>Run as administrator</label>
        </section>
      </div>
      <div class="dlg-foot">
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary" id="ed-save" disabled>${editing ? 'Save changes' : 'Add to library'}<span class="kbd">Enter</span></button>
      </div>
    </form>`,
    onMount(el, close) {
      el.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
    }
  });

  const el = handle.el;
  const q = (sel) => el.querySelector(sel);
  const saveBtn = q('#ed-save');

  function updateSave() {
    const valid = ed.exe && ed.name.trim() && !ed.inspecting;
    const dirty = editing ? signature() !== initial : true;
    saveBtn.disabled = !valid || !dirty || ed.saving;
  }

  function renderExe() {
    const box = q('#ed-exe');
    box.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    if (!ed.exe && !ed.inspecting) {
      box.innerHTML = `<button type="button" class="dropzone" data-pick>${icon('file-plus')}<b>Choose a game file</b><small>or drop an .exe, .lnk, .bat or .cmd here</small></button>`;
    } else {
      const ico = ed.inspecting
        ? icon('loader-circle', 'spin')
        : ed.exeIcon || game?.art.icon
          ? `<img src="${esc(ed.exeIcon || game.art.icon)}" alt="">`
          : icon('gamepad-2');
      const note = ed.inspecting
        ? `<div class="note">${icon('loader-circle', 'spin')}Reading file details</div>`
        : ed.detected
          ? `<div class="note">${icon('circle-check')}<span>Detected ${esc(ed.src)} game${ed.publisher ? ` by ${esc(ed.publisher)}` : ''}. Edit anything below.</span></div>`
          : '';
      box.innerHTML = `<div class="exe-row">
          <div class="ico" style="background:${gradient(ed.color)}">${ico}</div>
          <div class="meta"><b>${esc(baseOf(ed.exe) || 'Reading file')}</b><span title="${esc(ed.exe)}">${esc(ed.exe)}</span></div>
          <button type="button" class="btn" data-pick ${ed.inspecting ? 'disabled' : ''}>Change file</button>
        </div>${note}`;
    }
    paintIcons(box);
  }

  function renderTabs() {
    q('#ed-tabs').innerHTML = KINDS.map(
      (k) => `<button type="button" role="tab" data-tab="${k.id}" aria-selected="${ed.tab === k.id}" class="${ed.tab === k.id ? 'on' : ''}">${k.label}</button>`
    ).join('');
  }

  function renderKeyNote() {
    q('#ed-searchrow').style.display = ed.hasKey ? 'flex' : 'none';
    q('#ed-keynote').innerHTML = ed.hasKey
      ? ''
      : `<div class="sec" style="gap:8px">
          <div class="note warn">${icon('triangle-alert')}<span>Add a free SteamGridDB API key to fetch artwork automatically. <button type="button" class="linkish" data-keypage>Get a key</button></span></div>
          <div style="display:flex;gap:8px"><input class="field mono" id="ed-key" type="password" maxlength="64" placeholder="Paste API key" aria-label="SteamGridDB API key" style="flex:1"><button type="button" class="btn" id="ed-keysave">Save key</button></div>
        </div>`;
    paintIcons(q('#ed-keynote'));
  }

  function renderMatch() {
    const sel = q('#ed-match');
    sel.hidden = !ed.matches.length;
    sel.innerHTML = ed.matches
      .map((m) => `<option value="${m.id}" ${m.id === ed.matchId ? 'selected' : ''}>${esc(m.name)}${m.year ? ` (${m.year})` : ''}</option>`)
      .join('');
  }

  let specs = new Map();

  function renderTiles() {
    const kind = KINDS.find((k) => k.id === ed.tab);
    const picked = keyOf(ed.picks[kind.id]);
    const artCls = `art ${kind.ratio}${kind.contain ? ' contain checker' : ''}`;
    specs = new Map();
    const tiles = [];
    const add = (key, spec, preview, label) => {
      specs.set(key, spec);
      tiles.push(`<button type="button" class="tile ${picked === key ? 'on' : ''}" data-key="${esc(key)}" aria-pressed="${picked === key}">
        <span class="${artCls}"><img src="${esc(preview)}" alt="" loading="lazy" draggable="false">${picked === key ? `<span class="tick">${icon('check')}</span>` : ''}</span>
        <small class="num">${esc(label)}</small></button>`);
    };

    if (game?.art[kind.id]) add('keep', { keep: true, preview: game.art[kind.id] }, game.art[kind.id], 'Current');
    if (kind.id === 'icon' && ed.exeIcon) add('exe', { exeIcon: true, preview: ed.exeIcon }, ed.exeIcon, 'From exe');
    const up = ed.uploads[kind.id];
    if (up) add(`tmp:${up.tmp}`, { tmp: up.tmp, preview: up.url }, up.url, 'Uploaded');

    tiles.push(`<button type="button" class="tile dashed" data-upload><span class="art ${kind.ratio}">${icon('upload')}Upload</span><small>PNG, JPG, ICO</small></button>`);
    specs.set('none', null);
    tiles.push(`<button type="button" class="tile dashed ${picked === 'none' ? 'on' : ''}" data-key="none" aria-pressed="${picked === 'none'}"><span class="art ${kind.ratio}">${icon('image-off')}None</span><small>Use default</small></button>`);

    for (const r of ed.results[kind.id] || []) add(`url:${r.url}`, { url: r.url, preview: r.thumb }, r.thumb, r.width && r.height ? `${r.width} × ${r.height}` : 'SteamGridDB');

    let status = '';
    if (ed.hasKey) {
      if (ed.searching || ed.loading[kind.id]) status = `${icon('loader-circle', 'spin')}Searching SteamGridDB`;
      else if (ed.searchError) status = esc(ed.searchError);
      else if (ed.errors[kind.id]) status = esc(ed.errors[kind.id]);
      else if (ed.matchId && !(ed.results[kind.id] || []).length && ed.results[kind.id]) status = `No ${kind.label.toLowerCase()} art on SteamGridDB for this game yet`;
      else if (ed.searchedOnce && !ed.matches.length) status = 'No matching games found. Try a shorter name';
    }
    if (status) tiles.push(`<div class="tiles-state">${status}</div>`);

    q('#ed-tiles').innerHTML = tiles.join('');
    q('#ed-arthint').textContent = ed.hasKey
      ? 'Pick one per type from SteamGridDB, upload your own, or leave it on None to use a generated tile.'
      : 'Upload your own images, or add an API key above to search SteamGridDB.';
    paintIcons(q('#ed-tiles'));
  }

  async function loadArt(auto) {
    const id = ed.matchId;
    const token = ++ed.token;
    ed.results = {};
    ed.errors = {};
    if (!id) return renderTiles();
    await Promise.all(
      KINDS.map(async (k) => {
        ed.loading[k.id] = true;
        if (k.id === ed.tab) renderTiles();
        try {
          const list = await api.sgdbArt(id, k.id);
          if (token !== ed.token) return;
          ed.results[k.id] = list;
          if (auto && k.id !== 'icon' && !ed.userPicked[k.id]) ed.picks[k.id] = list[0] ? { url: list[0].url, preview: list[0].thumb } : null;
        } catch (err) {
          if (token === ed.token) ed.errors[k.id] = errMsg(err);
        } finally {
          if (token === ed.token) {
            ed.loading[k.id] = false;
            if (k.id === ed.tab) renderTiles();
            updateSave();
          }
        }
      })
    );
  }

  async function search(auto) {
    const term = ed.term.trim();
    if (!term || !ed.hasKey) return;
    const token = ++ed.token;
    ed.searching = true;
    ed.searchError = '';
    ed.results = {};
    renderTiles();
    let matches = [];
    try {
      matches = await api.sgdbSearch(term);
    } catch (err) {
      if (token === ed.token) ed.searchError = errMsg(err);
    }
    if (token !== ed.token) return;
    ed.searching = false;
    ed.searchedOnce = true;
    ed.matches = matches;
    ed.matchId = matches.find((m) => m.id === ed.matchId)?.id ?? matches[0]?.id ?? null;
    renderMatch();
    if (ed.matchId) await loadArt(auto);
    else renderTiles();
  }

  async function setExe(path) {
    if (!path) return;
    const prev = ed.exe;
    ed.inspecting = true;
    if (!ed.exe) ed.exe = path;
    renderExe();
    updateSave();
    try {
      const info = await api.inspectExe(path);
      ed.exe = info.exe;
      ed.src = info.src;
      ed.publisher = info.publisher || (prev ? ed.publisher : '');
      if (!ed.cwd || (prev && ed.cwd === dirOf(prev))) ed.cwd = info.cwd;
      if (!ed.args && info.args) ed.args = info.args;
      if (!ed.trackProcess || (prev && ed.trackProcess === baseOf(prev))) ed.trackProcess = info.trackProcess;
      ed.exeIcon = info.icon;
      if (!editing && !ed.userPicked.icon) ed.picks.icon = info.icon ? { exeIcon: true, preview: info.icon } : null;
      if (!ed.nameTouched) {
        ed.name = info.name;
        q('#ed-name').value = info.name;
      }
      q('#ed-cwd').value = ed.cwd;
      q('#ed-args').value = ed.args;
      q('#ed-track').value = ed.trackProcess;
      ed.detected = true;
      ed.inspecting = false;
      if (!editing && ed.hasKey) {
        ed.term = ed.name;
        q('#ed-term').value = ed.name;
        search(true);
      }
    } catch (err) {
      ed.exe = prev;
      ed.inspecting = false;
      toast(errMsg(err), 'error');
    }
    renderExe();
    renderTiles();
    updateSave();
  }

  async function pickExe() {
    const path = await api.pickExe().catch((err) => toast(errMsg(err), 'error'));
    if (path) setExe(path);
  }

  async function saveKey() {
    const input = q('#ed-key');
    const key = input.value.trim();
    if (!key) return input.focus();
    const btn = q('#ed-keysave');
    btn.disabled = true;
    try {
      await api.saveSettings({ sgdbKey: key });
      ed.hasKey = true;
      renderKeyNote();
      ed.term = ed.term || ed.name;
      q('#ed-term').value = ed.term;
      toast('API key saved');
      search(!editing);
    } catch (err) {
      toast(errMsg(err), 'error');
      btn.disabled = false;
    }
  }

  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-pick]')) return pickExe();
    if (e.target.closest('[data-keypage]')) return api.openKeyPage();
    if (e.target.closest('#ed-keysave')) return saveKey();
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      ed.tab = tab.dataset.tab;
      renderTabs();
      return renderTiles();
    }
    if (e.target.closest('[data-upload]')) {
      const kind = ed.tab;
      const up = await api.pickArt().catch((err) => toast(errMsg(err), 'error'));
      if (!up) return;
      ed.uploads[kind] = up;
      ed.picks[kind] = { tmp: up.tmp, preview: up.url };
      ed.userPicked[kind] = true;
      if (ed.tab === kind) renderTiles();
      return updateSave();
    }
    const tile = e.target.closest('[data-key]');
    if (tile && specs.has(tile.dataset.key)) {
      ed.picks[ed.tab] = specs.get(tile.dataset.key);
      ed.userPicked[ed.tab] = true;
      renderTiles();
      updateSave();
    }
  });

  const exeBox = q('#ed-exe');
  exeBox.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    q('.dropzone')?.classList.add('over');
  });
  exeBox.addEventListener('dragleave', () => q('.dropzone')?.classList.remove('over'));
  exeBox.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    q('.dropzone')?.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) setExe(api.pathForFile(f));
  });

  const bindText = (sel, key, after) =>
    q(sel).addEventListener('input', (e) => {
      ed[key] = e.target.value;
      after?.();
      updateSave();
    });
  bindText('#ed-name', 'name', () => (ed.nameTouched = true));
  bindText('#ed-args', 'args');
  bindText('#ed-cwd', 'cwd');
  bindText('#ed-track', 'trackProcess');
  bindText('#ed-term', 'term');
  q('#ed-col').addEventListener('change', (e) => {
    ed.collection = e.target.value;
    updateSave();
  });
  q('#ed-admin').addEventListener('change', (e) => {
    ed.admin = e.target.checked;
    updateSave();
  });
  q('#ed-match').addEventListener('change', (e) => {
    ed.matchId = Number(e.target.value);
    loadArt(!editing);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'ed-term') {
      e.preventDefault();
      search(!editing);
    } else if (e.target.id === 'ed-key') {
      e.preventDefault();
      saveKey();
    }
  });

  q('#ed-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    updateSave();
    if (saveBtn.disabled) return;
    ed.saving = true;
    saveBtn.disabled = true;
    saveBtn.innerHTML = `${icon('loader-circle', 'spin')}${editing ? 'Saving' : 'Adding'}`;
    paintIcons(saveBtn);
    try {
      const id = await api.saveGame({
        id: game?.id,
        name: ed.name,
        exe: ed.exe,
        args: ed.args,
        cwd: ed.cwd,
        trackProcess: ed.trackProcess,
        admin: ed.admin,
        collection: ed.collection || null,
        src: ed.src,
        publisher: ed.publisher,
        sgdbId: ed.matchId,
        art: Object.fromEntries(KINDS.map((k) => [k.id, stripSpec(ed.picks[k.id])]))
      });
      toast(editing ? 'Changes saved' : `Added ${ed.name.trim()}`);
      handle.close();
      onSaved?.(id);
    } catch (err) {
      toast(errMsg(err), 'error');
      ed.saving = false;
      saveBtn.innerHTML = `${editing ? 'Save changes' : 'Add to library'}<span class="kbd">Enter</span>`;
      updateSave();
    }
  });

  renderExe();
  renderTabs();
  renderKeyNote();
  renderMatch();
  renderTiles();
  updateSave();
  if (file) setExe(file);
  else if (editing && ed.hasKey) search(false);
  else if (!editing) q('[data-pick]')?.focus();
}
