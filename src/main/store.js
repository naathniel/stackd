const fs = require('node:fs');
const path = require('node:path');

const defaults = () => ({
  games: [],
  collections: [],
  settings: {
    sgdbKey: '',
    minimizeOnLaunch: true,
    sort: 'recent',
    view: 'grid',
    filter: 'all',
    selected: null
  }
});

let file = '';
let data = defaults();
let timer = null;

function init(dir) {
  file = path.join(dir, 'library.json');
  fs.mkdirSync(path.join(dir, 'art', 'tmp'), { recursive: true });
  if (!fs.existsSync(file)) return;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const base = defaults();
  data = {
    games: Array.isArray(raw.games) ? raw.games : [],
    collections: Array.isArray(raw.collections) ? raw.collections : [],
    settings: { ...base.settings, ...(raw.settings || {}) }
  };
}

function writeNow() {
  clearTimeout(timer);
  timer = null;
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function save() {
  clearTimeout(timer);
  timer = setTimeout(writeNow, 150);
}

function flush() {
  if (timer) writeNow();
}

module.exports = {
  init,
  save,
  flush,
  get data() {
    return data;
  },
  game: (id) => data.games.find((g) => g.id === id)
};
