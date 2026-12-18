import { icon, paintIcons, errMsg } from './util.js';
import { openModal, toast } from './ui.js';

export function openSettings({ api, state }) {
  const s = state.settings;
  openModal({
    size: 'medium',
    html: `<form>
      <div class="dlg-head"><img src="assets/logo.png" alt=""><h2>Settings</h2>
        <button type="button" class="icon-btn" data-close title="Close (Esc)" aria-label="Close">${icon('x')}</button></div>
      <div class="dlg-body">
        <div class="sec">
          <label class="lbl"><span>SteamGridDB API key</span>
            <input class="field mono" name="key" type="password" maxlength="64" autocomplete="off" spellcheck="false" placeholder="${s.hasSgdbKey ? 'Key saved, paste a new one to replace it' : 'Paste your API key'}">
          </label>
          <div class="note">${icon('info')}<span>Stackd uses SteamGridDB for covers, banners and logos. <button type="button" class="linkish" data-keypage>Get a free key</button></span></div>
          ${s.hasSgdbKey ? `<label class="check"><input type="checkbox" name="clear">Remove saved key</label>` : ''}
        </div>
        <div class="sec">
          <span class="lbl"><span>Launching</span></span>
          <label class="check"><input type="checkbox" name="minimize" ${s.minimizeOnLaunch ? 'checked' : ''}>Minimize Stackd while a game is running</label>
        </div>
      </div>
      <div class="dlg-foot">
        <button type="button" class="btn left" data-data>${icon('folder-open')}Open data folder</button>
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary" disabled>Save changes</button>
      </div>
    </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      const save = form.querySelector('[type=submit]');
      const read = () => ({ key: form.key.value.trim(), clear: Boolean(form.clear?.checked), minimize: form.minimize.checked });
      const dirty = () => {
        const v = read();
        return Boolean(v.key) || v.clear || v.minimize !== s.minimizeOnLaunch;
      };
      form.addEventListener('input', () => (save.disabled = !dirty()));
      el.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
      el.querySelector('[data-keypage]').onclick = () => api.openKeyPage();
      el.querySelector('[data-data]').onclick = () => api.revealData();
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (!dirty() || save.disabled) return;
        const v = read();
        const patch = { minimizeOnLaunch: v.minimize };
        if (v.key) patch.sgdbKey = v.key;
        else if (v.clear) patch.sgdbKey = '';
        save.disabled = true;
        save.innerHTML = `${icon('loader-circle', 'spin')}Saving`;
        paintIcons(save);
        try {
          await api.saveSettings(patch);
          toast('Settings saved');
          close();
        } catch (err) {
          toast(errMsg(err), 'error');
          save.disabled = false;
          save.textContent = 'Save changes';
        }
      };
    }
  });
}
