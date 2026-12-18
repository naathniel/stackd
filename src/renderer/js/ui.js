import { esc, icon, paintIcons } from './util.js';

const stack = [];

export const topModal = () => stack[stack.length - 1] || null;

export function openModal({ html, size = '', onMount, onClose }) {
  const lastFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="dialog ${size}" role="dialog" aria-modal="true">${html}</div>`;
  document.getElementById('modal-root').appendChild(overlay);
  paintIcons(overlay);

  let closed = false;
  const handle = {
    el: overlay.firstElementChild,
    close() {
      if (closed) return;
      closed = true;
      stack.splice(stack.indexOf(handle), 1);
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 150);
      onClose?.();
      lastFocus?.focus?.();
    }
  };
  stack.push(handle);

  let downOnBackdrop = false;
  overlay.addEventListener('mousedown', (e) => (downOnBackdrop = e.target === overlay));
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && downOnBackdrop) handle.close();
  });
  overlay.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focusable = [...overlay.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]')].filter((x) => x.offsetParent);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  onMount?.(handle.el, handle.close);
  const auto = handle.el.querySelector('[autofocus]') || handle.el.querySelector('input:not([type=checkbox]), .btn.primary:not(:disabled)');
  auto?.focus();
  return handle;
}

export function confirmDialog({ title, body, confirm = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    openModal({
      size: 'small',
      html: `<form class="cf">
        <div class="dlg-head"><h2>${esc(title)}</h2></div>
        <div class="dlg-body"><p>${esc(body)}</p></div>
        <div class="dlg-foot">
          <button type="button" class="btn" data-cancel>Cancel</button>
          <button type="submit" class="btn ${danger ? 'danger' : 'primary'}" autofocus>${esc(confirm)}</button>
        </div>
      </form>`,
      onMount(el, close) {
        el.querySelector('[data-cancel]').onclick = close;
        el.querySelector('form').onsubmit = (e) => {
          e.preventDefault();
          answer = true;
          close();
        };
      },
      onClose: () => resolve(answer)
    });
  });
}

export function toast(message, type = 'info') {
  const root = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(type === 'error' ? 'triangle-alert' : 'circle-check')}<span>${esc(message)}</span>`;
  root.appendChild(el);
  paintIcons(el);
  while (root.children.length > 3) root.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 160);
  }, type === 'error' ? 5000 : 3000);
}

let menu = null;

export const menuOpen = () => Boolean(menu);

export function closeMenu() {
  if (!menu) return;
  menu.cleanup();
  menu.el.remove();
  menu = null;
}

export function openMenu(items, x, y) {
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu';
  el.setAttribute('role', 'menu');
  const actions = [];
  el.innerHTML = items
    .map((it) => {
      if (it === '-') return '<hr>';
      if (it.heading) return `<div class="sub-label">${esc(it.heading)}</div>`;
      actions.push(it.act);
      return `<button type="button" role="menuitem" data-i="${actions.length - 1}" class="${it.danger ? 'danger' : ''}">${icon(it.icon)}<span>${esc(it.label)}</span></button>`;
    })
    .join('');
  document.getElementById('menu-root').appendChild(el);
  paintIcons(el);

  const r = el.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const act = actions[Number(b.dataset.i)];
    closeMenu();
    act();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const btns = [...el.querySelectorAll('button')];
    const i = btns.indexOf(document.activeElement);
    btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length].focus();
  });

  const outside = (e) => !el.contains(e.target) && closeMenu();
  const dismiss = () => closeMenu();
  setTimeout(() => {
    document.addEventListener('mousedown', outside);
    window.addEventListener('blur', dismiss);
    window.addEventListener('resize', dismiss);
    document.addEventListener('wheel', dismiss, { passive: true });
  });
  menu = {
    el,
    cleanup() {
      document.removeEventListener('mousedown', outside);
      window.removeEventListener('blur', dismiss);
      window.removeEventListener('resize', dismiss);
      document.removeEventListener('wheel', dismiss);
    }
  };
  el.querySelector('button')?.focus();
}
