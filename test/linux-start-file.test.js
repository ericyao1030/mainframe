import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

const startFile = new URL('../linux/start-mainframe-lab-test', import.meta.url);

// A temporary folder holding a copy of the start file, a stand-in app that writes
// down what it was given, and a stand-in for the system's settings folder.
async function setUp(t, { folder = 'app', settings = {}, endsWith = 0 } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'start-file-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const appFolder = join(root, folder);
  await mkdir(appFolder);
  const script = join(appFolder, 'start-mainframe-lab-test');
  await copyFile(startFile, script);
  const app = join(appFolder, 'mainframe-lab-test');
  await writeFile(app, `#!/bin/sh
for given in "$@"; do echo "$given"; done > "$(dirname -- "$0")/given"
exit ${endsWith}
`);
  await chmod(app, 0o755);
  const settingsFolder = join(root, 'settings');
  await mkdir(settingsFolder);
  for (const [name, value] of Object.entries(settings)) {
    await mkdir(join(settingsFolder, dirname(name)), { recursive: true });
    await writeFile(join(settingsFolder, name), `${value}\n`);
  }
  return { root, appFolder, script, settingsFolder };
}

function start({ root, script, settingsFolder }) {
  return spawnSync('/bin/sh', [script], {
    cwd: root,
    env: { ...process.env, MAINFRAME_SETTINGS_FOLDER: settingsFolder },
    encoding: 'utf8',
    timeout: 20_000,
  });
}

// Reading fails if the stand-in app never ran, so "nothing passed" cannot pass by accident.
const givenTo = ({ appFolder }) => readFile(join(appFolder, 'given'), 'utf8');

const apparmor = 'kernel/apparmor_restrict_unprivileged_userns';
const debianClone = 'kernel/unprivileged_userns_clone';
const namespaces = 'user/max_user_namespaces';

test('starts normally when nothing blocks', async (t) => {
  const place = await setUp(t, { settings: { [apparmor]: 0, [debianClone]: 1, [namespaces]: 1000 } });
  const run = start(place);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(await givenTo(place), '');
});

test('starts normally when settings are missing', async (t) => {
  const place = await setUp(t);
  const run = start(place);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(await givenTo(place), '');
});

test('turns the sandbox off for each block', async (t) => {
  for (const block of [{ [apparmor]: 1 }, { [debianClone]: 0 }, { [namespaces]: 0 }]) {
    const place = await setUp(t, { settings: block });
    const run = start(place);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(await givenTo(place), '--no-sandbox\n', JSON.stringify(block));
  }
});

test('works from any folder', async (t) => {
  const place = await setUp(t, { folder: "Maya's downloads é" });
  const run = start(place);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(await givenTo(place), '');
});

test('explains an error', async (t) => {
  const place = await setUp(t, { endsWith: 7 });
  const run = start(place);
  assert.equal(run.stderr, 'The Mainframe lab test closed with an error (number 7).\n');
  assert.equal(run.status, 7);
});

test('says nothing when all is well', async (t) => {
  const place = await setUp(t);
  const run = start(place);
  assert.equal(run.status, 0);
  assert.equal(run.stdout + run.stderr, '');
  assert.equal(await givenTo(place), '');
});

test('can be run', async () => {
  const { mode } = await stat(startFile);
  assert.equal(mode & 0o111, 0o111);
});
