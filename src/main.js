import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import { createPracticeFolderCheck } from './checks/practice-folder.js';
import { createSavedProgressCheck } from './checks/saved-progress.js';
import { createShellCheck } from './checks/shell.js';
import { startShell } from './checks/start-shell.js';
import { createTrashCheck } from './checks/trash.js';
import { createCheckRunner } from './run-checks.js';
import { systemFacts } from './system-facts.js';
import { isAllowedUrl } from './window-rules.js';

// Electron makes this folder when it becomes ready, so it must be named before then.
app.setPath('userData', path.join(app.getPath('appData'), 'mainframe-lab-test'));

// Electron's own menu has a Reload shortcut, and one slip would wipe the results. It is added
// as the app starts and cannot be removed afterwards on a Mac, so refuse it before then.
Menu.setApplicationMenu(null);

const homeFolder = os.homedir();
const randomText = () => randomBytes(4).toString('hex');

// Made once, so reloading the page cannot start the checks a second time.
const runner = createCheckRunner({
  homeFolder,
  checks: [
    { id: 'shell', run: createShellCheck({ startShell, tempFolder: os.tmpdir(), platform: process.platform }) },
    { id: 'trash', run: createTrashCheck({ homeFolder, trashItem: shell.trashItem, randomText }) },
    { id: 'practice-folder', run: createPracticeFolderCheck({ homeFolder }) },
    { id: 'saved-progress', run: createSavedProgressCheck({ settingsFolder: app.getPath('userData'), randomText }) },
  ],
});

async function getFacts() {
  const facts = await systemFacts({
    appVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    macVersion: process.getSystemVersion(),
    readOsRelease: () => readFile('/etc/os-release', 'utf8'),
    noSandbox: app.commandLine.hasSwitch('no-sandbox'),
    now: new Date(),
  });
  // Only the page asks for this, so the line proves that the page's code is running.
  console.log('Lab test window is ready');
  return facts;
}

function limitWindow({ webContents }) {
  const { session } = webContents;
  session.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedUrl(details.url, import.meta.dirname) });
  });
  session.setPermissionRequestHandler((contents, permission, callback) => callback(false));
  session.setPermissionCheckHandler(() => false);
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  webContents.on('will-navigate', (event) => event.preventDefault());
}

async function openWindow() {
  const window = new BrowserWindow({
    width: 900,
    height: 640,
    useContentSize: true,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  limitWindow(window);
  await window.loadFile(path.join(import.meta.dirname, 'window', 'index.html'));
}

// Electron only prints a failed promise, which nobody sees when the app is opened by a click.
function stopWithError(error) {
  console.error(error);
  dialog.showErrorBox('The Mainframe lab test could not open', error.message);
  app.exit(1);
}

ipcMain.handle('get-facts', () => getFacts());
ipcMain.handle('start-checks', () => runner.start());
app.on('window-all-closed', () => app.quit());

// Not a top-level `await`: Electron becomes ready only after this file has finished loading.
app.whenReady().then(openWindow).catch(stopWithError);
