import assert from 'node:assert/strict';
import { lstat, lutimes, mkdir, mkdtemp, readdir, readFile, readlink, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { createPracticeFolderCheck } from '../src/checks/practice-folder.js';
import { createSavedProgressCheck } from '../src/checks/saved-progress.js';
import { createShellCheck } from '../src/checks/shell.js';
import { startShell } from '../src/checks/start-shell.js';
import { createTrashCheck } from '../src/checks/trash.js';
import { createCheckRunner } from '../src/run-checks.js';

const RANDOM_TEXT = 'abcd1234';
const TEST_FILE = `mainframe-lab-test-${RANDOM_TEXT}.txt`;
// A long way back, so that any write shows up even on a disk with coarse times.
const LONG_AGO = new Date('2001-02-03T04:05:06Z');

async function makeFolders(t) {
  const folders = {};
  for (const name of ['home', 'settings', 'temp', 'trash']) {
    const folder = await mkdtemp(join(tmpdir(), `mainframe-safety-${name}-`));
    t.after(() => rm(folder, { recursive: true, force: true }));
    folders[name] = folder;
  }
  return folders;
}

async function fill(folder, contents) {
  for (const [path, text] of Object.entries(contents)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), text);
  }
}

// Call after everything is made, because adding to a folder changes its time.
async function ageEverything(folder) {
  for (const path of await readdir(folder, { recursive: true })) {
    await lutimes(join(folder, path), LONG_AGO, LONG_AGO);
  }
}

// Everything inside `folder`. The folder's own time is left out: making and removing our own things changes it.
async function snapshot(folder) {
  const entries = {};
  for (const path of await readdir(folder, { recursive: true })) {
    const full = join(folder, path);
    const found = await lstat(full, { bigint: true });
    const kind = found.isSymbolicLink() ? 'link' : found.isDirectory() ? 'folder' : 'file';
    let content = '';
    if (kind === 'link') content = await readlink(full);
    if (kind === 'file') content = await readFile(full, 'base64');
    entries[path] = { kind, content, size: found.size, changed: found.mtimeNs };
  }
  return entries;
}

async function snapshotAll({ home, settings, temp }) {
  return { home: await snapshot(home), settings: await snapshot(settings), temp: await snapshot(temp) };
}

// The real parts, joined in the app's order. Only the folders and the trash are stand-ins.
async function runTheApp({ home, settings, temp, trash }, trashItem = (path) => rename(path, join(trash, basename(path)))) {
  const randomText = () => RANDOM_TEXT;
  const checks = [
    { id: 'shell', run: createShellCheck({ startShell, tempFolder: temp, platform: process.platform }) },
    { id: 'trash', run: createTrashCheck({ homeFolder: home, trashItem, randomText }) },
    { id: 'practice-folder', run: createPracticeFolderCheck({ homeFolder: home }) },
    { id: 'saved-progress', run: createSavedProgressCheck({ settingsFolder: settings, randomText }) },
  ];
  const realHome = process.env.HOME;
  // A shell that ignored the home it was given would then write here, where we look.
  process.env.HOME = home;
  try {
    const results = await createCheckRunner({ checks, homeFolder: home }).start();
    return results.map(({ id, status }) => `${id}: ${status}`);
  } finally {
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
  }
}

const allPass = ['shell: passed', 'trash: passed', 'practice-folder: passed', 'saved-progress: passed'];

test('leaves a full home folder alone', async (t) => {
  const folders = await makeFolders(t);
  await fill(folders.home, {
    'essay.txt': 'My essay',
    '.bash_history': 'ls\n',
    '.zsh_history': 'pwd\n',
    'Photos/cat.jpg': 'a cat',
    'mainframe-practice/notes.txt': 'keep me',
  });
  await symlink('essay.txt', join(folders.home, 'essay-link'));
  await ageEverything(folders.home);
  const before = await snapshotAll(folders);

  const statuses = await runTheApp(folders);

  assert.deepEqual(statuses, ['shell: passed', 'trash: passed', 'practice-folder: not-checked', 'saved-progress: passed']);
  assert.deepEqual(await snapshotAll(folders), before);
  assert.deepEqual(await readdir(folders.trash), [TEST_FILE]);
});

test('leaves an empty home folder empty', async (t) => {
  const folders = await makeFolders(t);

  assert.deepEqual(await runTheApp(folders), allPass);
  assert.deepEqual(await snapshotAll(folders), { home: {}, settings: {}, temp: {} });
});

test('leaves only its own file when the trash fails', async (t) => {
  const folders = await makeFolders(t);
  await fill(folders.home, { 'essay.txt': 'My essay', 'Photos/cat.jpg': 'a cat' });
  await ageEverything(folders.home);
  const before = await snapshotAll(folders);
  const brokenTrash = async () => {
    throw new Error('no trash here');
  };

  const statuses = await runTheApp(folders, brokenTrash);

  assert.deepEqual(statuses, ['shell: passed', 'trash: failed', 'practice-folder: passed', 'saved-progress: passed']);
  const after = await snapshotAll(folders);
  const newNames = Object.keys(after.home).filter((name) => !(name in before.home));
  assert.deepEqual(newNames, [TEST_FILE]);
  delete after.home[TEST_FILE];
  assert.deepEqual(after, before);
});

test("leaves a file with the test file's name alone", async (t) => {
  const folders = await makeFolders(t);
  await fill(folders.home, { [TEST_FILE]: 'not made by the app' });
  await ageEverything(folders.home);
  const before = await snapshotAll(folders);

  const statuses = await runTheApp(folders);

  assert.deepEqual(statuses, ['shell: passed', 'trash: not-checked', 'practice-folder: passed', 'saved-progress: passed']);
  assert.deepEqual(await snapshotAll(folders), before);
  assert.deepEqual(await readdir(folders.trash), []);
});
