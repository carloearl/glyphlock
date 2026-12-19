'use strict';
// Run the production entry point with a narrow fake Electron API and real Python host.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');
const dir = path.resolve(__dirname, '../studio/usedaw7/v75/app');
const origin = 'http://127.0.0.1:8797';
const app = new EventEmitter();
const ipcRenderer = new EventEmitter();
let sandbox = false, ready, menu, beforeSend, window, active;
const store = {
  webRequest: { onBeforeSendHeaders: (_, fn) => { beforeSend = fn; } },
  setPermissionCheckHandler() {}, setPermissionRequestHandler() {}, on() {}
};
Object.assign(app, {
  getPath: () => process.env.HOME, setPath() {}, setName() {},
  enableSandbox: () => { sandbox = true; },
  requestSingleInstanceLock: () => true,
  whenReady: () => ({ then: fn => (ready = Promise.resolve().then(fn)) }),
  quit: () => app.emit('before-quit')
});
class Window extends EventEmitter {
  constructor(options) {
    super();
    window = this;
    const prefs = options.webPreferences;
    assert.ok(sandbox);
    assert.equal(prefs.session, store);
    assert.equal(prefs.preload, path.join(dir, 'panel.cjs'));
    for (const name of ['contextIsolation', 'sandbox', 'webSecurity']) assert.equal(prefs[name], true);
    for (const name of ['nodeIntegration', 'webviewTag', 'allowRunningInsecureContent']) assert.equal(prefs[name], false);
    this.webContents = Object.assign(new EventEmitter(), {
      id: 7, setWindowOpenHandler() {},
      send: (channel, id) => ipcRenderer.emit(channel, {}, id)
    });
  }
  async loadURL(url) {
    assert.equal(url, origin + '/#sounds');
    function headers(webContentsId, target) {
      let output;
      beforeSend({ webContentsId, url: target, requestHeaders: {} }, result => { output = result.requestHeaders; });
      return output;
    }
    assert.deepEqual(headers(8, url), {});
    assert.deepEqual(headers(7, 'https://example.org/'), {});
    assert.equal((await fetch(url)).status, 403);
    const res = await fetch(url, { headers: headers(7, url) });
    assert.equal(res.status, 200);
    assert.match(await res.text(), /UseDAW Studio 7\.5/);
  }
  isMinimized() { return false; }
  show() {}
  focus() {}
}
const electron = {
  app, ipcRenderer, BrowserWindow: Window,
  session: { fromPartition: () => store },
  Menu: { buildFromTemplate: v => v, setApplicationMenu: v => { menu = v; } },
  screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1800 } }) },
  dialog: { showErrorBox: (_, message) => { console.error(message); process.exitCode = 1; } }
};
const location = { origin };
const document = { querySelector: selector => ({ click: () => { active = selector; } }) };
function execute(name) {
  const code = fs.readFileSync(path.join(dir, name), 'utf8');
  const load = id => id === 'electron' ? electron : require(id);
  vm.runInThisContext('(function(require, __dirname, location, document){\n' + code + '\n})',
    { filename: name })(load, dir, location, document);
}
async function check() {
  process.resourcesPath = process.argv[2];
  try {
    execute('panel.cjs');
    execute('main.cjs');
    await ready;
    const items = menu[0].submenu;
    for (const [idx, id] of ['pSounds','pCreate','pPlug','pArr','pMix'].entries()) {
      items[idx].click();
      assert.equal(active, '#nav [data-go="' + id + '"]');
    }
    active = null;
    window.webContents.send('studio:panel', 'unknown');
    assert.equal(active, null);
    location.origin = 'https://example.org';
    items[0].click();
    assert.equal(active, null);
    console.log('PASS Electron contract: real host, window isolation settings and five menu routes (simulated UI)');
  } finally {
    app.quit();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
