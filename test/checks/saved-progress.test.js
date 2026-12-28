import assert from 'node:assert/strict';
import * as realFiles from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createSavedProgressCheck } from '../../src/checks/saved-progress.js';

const TEXT = '7f3a9c21';
const NAME = `saved-progress-${TEXT}.json`;

// Each test gets its own folder, so nothing real is ever touched.
async function temporaryFolder(t) {
  const folder = await realFiles.mkdtemp(join(tmpdir(), 'saved-progress-test-'));
  t.after(() => realFiles.rm(folder, { recursive: true, force: true }));
  return folder;
}

function run(settingsFolder, files) {
  const check = createSavedProgressCheck({ settingsFolder, randomText: () => TEXT, files });
  return check({ signal: new AbortController().signal });
}

test('saves and reads back', async (t) => {
  const folder = await temporaryFolder(t);
  let textsMade = 0;
  const randomText = () => {
    textsMade += 1;
    return TEXT;
  };
  const seen = [];
  const readFile = async (path, encoding) => {
    const contents = await realFiles.readFile(path, encoding);
    seen.push({ path, contents });
    return contents;
  };
  const check = createSavedProgressCheck({ settingsFolder: folder, randomText, files: { ...realFiles, readFile } });

  const result = await check({ signal: new AbortController().signal });

  assert.deepEqual(result, { id: 'saved-progress', status: 'passed', detail: '' });
  assert.deepEqual(seen, [{ path: join(folder, NAME), contents: `{"savedProgress":"${TEXT}"}` }]);
  assert.equal(textsMade, 1);
  assert.deepEqual(await realFiles.readdir(folder), []);
});

test('makes the settings folder if it is missing', async (t) => {
  const folder = await temporaryFolder(t);

  const result = await run(join(folder, 'missing', 'settings'));

  assert.equal(result.status, 'passed');
});

test('fails when the text comes back different', async (t) => {
  const folder = await temporaryFolder(t);
  const readFile = async () => '{"savedProgress":"other"}';

  const result = await run(folder, { ...realFiles, readFile });

  assert.deepEqual(result, { id: 'saved-progress', status: 'failed', detail: 'what was read back was different' });
  assert.deepEqual(await realFiles.readdir(folder), []);
});

test('leaves a file with the same name alone', async (t) => {
  const folder = await temporaryFolder(t);
  await realFiles.writeFile(join(folder, NAME), 'not ours');

  const result = await run(folder);

  assert.equal(result.status, 'failed');
  assert.match(result.detail, /^could not save: /);
  assert.equal(await realFiles.readFile(join(folder, NAME), 'utf8'), 'not ours');
});

test('says when it cannot save', async (t) => {
  const folder = await temporaryFolder(t);
  await realFiles.writeFile(join(folder, 'a-file'), '');

  const result = await run(join(folder, 'a-file', 'settings'));

  assert.equal(result.status, 'failed');
  assert.match(result.detail, /^could not save: /);
});

// A full disk can create the file and then fail, so what was made must still go.
test('removes its file when writing fails part-way', async (t) => {
  const folder = await temporaryFolder(t);
  const open = async (path, flags) => {
    const handle = await realFiles.open(path, flags);
    const writeFile = async () => {
      await handle.writeFile('{"saved');
      throw new Error('no space left on device');
    };
    return { writeFile, close: () => handle.close() };
  };

  const result = await run(folder, { ...realFiles, open });

  assert.deepEqual(result, { id: 'saved-progress', status: 'failed', detail: 'could not save: no space left on device' });
  assert.deepEqual(await realFiles.readdir(folder), []);
});
