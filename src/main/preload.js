const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('stackd', {
  getState: call('state:get'),
  onState: (fn) => ipcRenderer.on('state', (_e, state) => fn(state)),
  onWindow: (fn) => ipcRenderer.on('window', (_e, info) => fn(info)),
  minimize: call('win:minimize'),
  maximize: call('win:maximize'),
  close: call('win:close'),
  pickExe: call('exe:pick'),
  inspectExe: call('exe:inspect'),
  pathForFile: (file) => webUtils.getPathForFile(file),
  pickArt: call('art:pick'),
  sgdbSearch: call('sgdb:search'),
  sgdbArt: call('sgdb:art'),
  openKeyPage: call('sgdb:keyPage'),
  saveGame: call('game:save'),
  patchGame: call('game:patch'),
  removeGame: call('game:remove'),
  launch: call('game:launch'),
  reveal: call('game:reveal'),
  createCollection: call('collection:create'),
  deleteCollection: call('collection:delete'),
  saveSettings: call('settings:save'),
  revealData: call('data:reveal')
});
