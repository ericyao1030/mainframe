import assert from 'node:assert/strict';
import * as realFiles from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createPracticeFolderCheck } from '../../src/checks/practice-folder.js';

const { lstat, mkdtemp, mkdir, readdir, readFile, readlink, rm, symlink, writeFile } = realFiles;

// A stand-in home folder that is removed when the test ends.
async function temporaryHome(t) {
  const home = await mkdtemp(join(tmpdir(), 'mainframe-practice-test-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  return home;
}

function runCheck(homeFolder, files, signal = new AbortController().signal) {
  const check = createPracticeFolderCheck({ homeFolder, files });
  return check({ signal });
}

const answer = (status, detail) => ({ id: 'practice-folder', status, detail });

test('makes the folder, then removes it', async (t) => {
  const home = await temporaryHome(t);

  assert.deepEqual(await runCheck(home), answer('passed', 'made, then removed'));
  assert.deepEqual(await readdir(home), []);
});

const alreadyHere = answer('not-checked', 'mainframe-practice was already here');

test('leaves an existing folder alone', async (t) => {
  const home = await temporaryHome(t);
  const folder = join(home, 'mainframe-practice');
  await mkdir(folder);
  await writeFile(join(folder, 'notes.txt'), 'my notes');
  const listed = [];
  const files = {
    ...realFiles,
    readdir: (path, ...rest) => {
      listed.push(path);
      return readdir(path, ...rest);
    },
  };

  assert.deepEqual(await runCheck(home, files), alreadyHere);
  assert.deepEqual(listed, []);
  assert.deepEqual(await readdir(folder), ['notes.txt']);
  assert.equal(await readFile(join(folder, 'notes.txt'), 'utf8'), 'my notes');
});

test('leaves an existing file or broken link alone', async (t) => {
  const home = await temporaryHome(t);
  const path = join(home, 'mainframe-practice');

  await writeFile(path, 'a file');
  assert.deepEqual(await runCheck(home), alreadyHere);
  assert.equal((await lstat(path)).isFile(), true);
  assert.equal(await readFile(path, 'utf8'), 'a file');

  await rm(path);
  const nowhere = join(home, 'nowhere');
  await symlink(nowhere, path);
  assert.deepEqual(await runCheck(home), alreadyHere);
  assert.equal(await readlink(path), nowhere);
  assert.deepEqual(await readdir(home), ['mainframe-practice']);
});

test('keeps the folder if something was put inside', async (t) => {
  const home = await temporaryHome(t);
  const inside = join(home, 'mainframe-practice', 'put-here.txt');
  const files = {
    ...realFiles,
    rmdir: async (path) => {
      await writeFile(inside, 'someone else');
      return realFiles.rmdir(path);
    },
  };

  assert.deepEqual(await runCheck(home, files), answer('passed', 'made, but still there'));
  assert.equal(await readFile(inside, 'utf8'), 'someone else');
});

test('fails if what was made is not a folder', async (t) => {
  const home = await temporaryHome(t);
  const files = { ...realFiles, lstat: async () => ({ isDirectory: () => false }) };

  assert.deepEqual(await runCheck(home, files), answer('failed', 'mainframe-practice is not a folder'));
});

test('fails when the home folder cannot be written to', async (t) => {
  const home = join(await temporaryHome(t), 'missing');

  const result = await runCheck(home);

  assert.equal(result.id, 'practice-folder');
  assert.equal(result.status, 'failed');
  assert.match(result.detail, /^could not make mainframe-practice: ./);
});

const timedOut = answer('failed', 'did not finish in 30 seconds. mainframe-practice may still be in your home folder');

// A drive that stops answering at one operation: time runs out while the check waits.
function stalledAt(operation, controller) {
  const started = [];
  const files = {};
  for (const name of ['mkdir', 'lstat', 'rmdir']) {
    files[name] = (...args) => {
      started.push(name);
      if (name !== operation) return realFiles[name](...args);
      setTimeout(() => controller.abort(new Error('did not finish in 30 seconds')), 10);
      return new Promise(() => {});
    };
  }
  return { started, files };
}

const stalls = [
  ['mkdir', ['mkdir']],
  ['lstat', ['mkdir', 'lstat']],
  ['rmdir', ['mkdir', 'lstat', 'rmdir']],
];

for (const [operation, expected] of stalls) {
  test(`names the folder when ${operation} never answers`, { timeout: 5000 }, async (t) => {
    const home = await temporaryHome(t);
    const controller = new AbortController();
    const { started, files } = stalledAt(operation, controller);

    assert.deepEqual(await runCheck(home, files, controller.signal), timedOut);
    assert.deepEqual(started, expected);
  });
}

test('starts nothing more when mkdir finishes too late', { timeout: 5000 }, async (t) => {
  const home = await temporaryHome(t);
  const controller = new AbortController();
  const lstat = t.mock.fn(realFiles.lstat);
  let made;
  const files = {
    ...realFiles,
    lstat,
    mkdir: (path) => {
      controller.abort(new Error('did not finish in 30 seconds'));
      made = new Promise((resolve) => setTimeout(resolve, 20)).then(() => realFiles.mkdir(path));
      return made;
    },
  };

  assert.deepEqual(await runCheck(home, files, controller.signal), timedOut);
  await made;
  assert.equal(lstat.mock.callCount(), 0);
});

test('names the folder when it cannot look at what it made', async (t) => {
  const home = await temporaryHome(t);
  const files = {
    ...realFiles,
    lstat: async () => {
      throw new Error('stale file handle');
    },
  };

  assert.deepEqual(
    await runCheck(home, files),
    answer('failed', 'could not look at mainframe-practice: stale file handle. mainframe-practice may still be in your home folder'),
  );
});
