import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import * as realFiles from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createTrashCheck } from '../../src/checks/trash.js';

const { mkdtemp, readFile, readdir, rename, rm, writeFile } = realFiles;

const NAME = 'mainframe-lab-test-7f3a9c21.txt';
const TEXT = 'This file was made by the Mainframe lab test. It is safe to delete.';
const randomText = () => '7f3a9c21';

async function temporaryFolder(t) {
  const folder = await mkdtemp(join(tmpdir(), 'trash-test-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

// A home folder and a stand-in trash, so the real ones are never touched.
async function setUp(t) {
  const home = await temporaryFolder(t);
  const trash = await temporaryFolder(t);
  const trashItem = (path) => rename(path, join(trash, basename(path)));
  return { home, trash, trashItem };
}

function timedOutSignal() {
  const controller = new AbortController();
  controller.abort(new Error('did not finish in 30 seconds'));
  return controller.signal;
}

function run(options, signal = new AbortController().signal) {
  return createTrashCheck({ randomText, ...options })({ signal });
}

test('moves its file to the trash', async (t) => {
  const { home, trash, trashItem } = await setUp(t);

  const result = await run({ homeFolder: home, trashItem });

  assert.deepEqual(result, { id: 'trash', status: 'passed', detail: NAME });
  assert.equal(await readFile(join(trash, NAME), 'utf8'), TEXT);
  assert.deepEqual(await readdir(home), []);
});

test('leaves a file with the same name alone', async (t) => {
  const { home } = await setUp(t);
  await writeFile(join(home, NAME), 'mine');
  const trashItem = t.mock.fn(async () => {});

  const result = await run({ homeFolder: home, trashItem });

  assert.deepEqual(result, { id: 'trash', status: 'not-checked', detail: `${NAME} was already here` });
  assert.equal(await readFile(join(home, NAME), 'utf8'), 'mine');
  assert.equal(trashItem.mock.callCount(), 0);
});

test('keeps the file when the trash fails', async (t) => {
  const { home } = await setUp(t);
  const trashItem = async () => {
    throw new Error('no gio');
  };

  const result = await run({ homeFolder: home, trashItem });

  assert.deepEqual(result, {
    id: 'trash',
    status: 'failed',
    detail: `the trash did not work: no gio. ${NAME} may still be in your home folder`,
  });
  assert.equal(await readFile(join(home, NAME), 'utf8'), TEXT);
});

test('does not believe a false success', async (t) => {
  const { home } = await setUp(t);

  const result = await run({ homeFolder: home, trashItem: async () => {} });

  assert.deepEqual(result, { id: 'trash', status: 'failed', detail: `${NAME} is still in your home folder` });
  assert.equal(await readFile(join(home, NAME), 'utf8'), TEXT);
});

test('does not count the file as gone when it cannot look', async (t) => {
  const { home, trash } = await setUp(t);
  // A plain file where the home folder was makes looking fail with something other than "not found".
  const trashItem = async () => {
    await rename(home, join(trash, 'old-home'));
    await writeFile(home, '');
  };

  const result = await run({ homeFolder: home, trashItem });

  assert.equal(result.status, 'failed');
  assert.ok(result.detail.startsWith(`could not tell if ${NAME} left your home folder: ENOTDIR`), result.detail);
});

test('names the file when the trash never answers', { timeout: 5000 }, async (t) => {
  const { home } = await setUp(t);
  const controller = new AbortController();
  // Time runs out only once the check is already waiting for the trash.
  const trashItem = () => {
    setTimeout(() => controller.abort(new Error('did not finish in 30 seconds')), 10);
    return new Promise(() => {});
  };

  const result = await run({ homeFolder: home, trashItem }, controller.signal);

  assert.deepEqual(result, {
    id: 'trash',
    status: 'failed',
    detail: `did not finish in 30 seconds. ${NAME} may still be in your home folder`,
  });
  assert.equal(await readFile(join(home, NAME), 'utf8'), TEXT);
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('does not wait when time has already run out', { timeout: 5000 }, async (t) => {
  const { home } = await setUp(t);
  const signal = timedOutSignal();

  const result = await run({ homeFolder: home, trashItem: () => new Promise(() => {}) }, signal);

  assert.equal(result.detail, `did not finish in 30 seconds. ${NAME} may still be in your home folder`);
});

test('ignores a trash that fails after time has run out', async (t) => {
  const { home } = await setUp(t);
  let failLate;
  const answer = new Promise((resolve, reject) => {
    failLate = reject;
  });
  const controller = new AbortController();
  const trashItem = () => {
    controller.abort(new Error('did not finish in 30 seconds'));
    return answer;
  };

  await run({ homeFolder: home, trashItem }, controller.signal);
  // Node's test runner fails this test if the rejection goes unhandled.
  failLate(new Error('too late'));
  await new Promise((resolve) => setTimeout(resolve, 10));
});

test('fails when the home folder cannot be written to', async (t) => {
  const home = join(await temporaryFolder(t), 'missing');

  const result = await run({ homeFolder: home, trashItem: async () => {} });

  assert.equal(result.id, 'trash');
  assert.equal(result.status, 'failed');
  assert.ok(result.detail.startsWith(`could not make ${NAME}: `), result.detail);
});

const timedOut = {
  id: 'trash',
  status: 'failed',
  detail: `did not finish in 30 seconds. ${NAME} may still be in your home folder`,
};

// Stands in for a drive that stops answering: time runs out while the check waits.
function stalled(controller) {
  setTimeout(() => controller.abort(new Error('did not finish in 30 seconds')), 10);
  return new Promise(() => {});
}

test('names the file when making it never answers', { timeout: 5000 }, async (t) => {
  const { home } = await setUp(t);
  const controller = new AbortController();
  const files = { ...realFiles, open: () => stalled(controller) };

  const result = await run({ homeFolder: home, trashItem: async () => {}, files }, controller.signal);

  assert.deepEqual(result, timedOut);
});

test('never starts the trash when the file is made too late', { timeout: 5000 }, async (t) => {
  const { home } = await setUp(t);
  const controller = new AbortController();
  const trashItem = t.mock.fn(async () => {});
  let finish;
  const finished = new Promise((resolve) => {
    finish = resolve;
  });
  const files = {
    ...realFiles,
    open: async (path, flags) => {
      controller.abort(new Error('did not finish in 30 seconds'));
      await new Promise((resolve) => setTimeout(resolve, 20));
      const handle = await realFiles.open(path, flags);
      const close = handle.close.bind(handle);
      handle.close = async () => {
        await close();
        finish();
      };
      return handle;
    },
  };

  assert.deepEqual(await run({ homeFolder: home, trashItem, files }, controller.signal), timedOut);
  await finished;
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(trashItem.mock.callCount(), 0);
});

test('names the file when looking for it never answers', { timeout: 5000 }, async (t) => {
  const { home, trashItem } = await setUp(t);
  const controller = new AbortController();
  const files = { ...realFiles, lstat: () => stalled(controller) };

  assert.deepEqual(await run({ homeFolder: home, trashItem, files }, controller.signal), timedOut);
});

// Makes the empty file for real, then fails as a full drive would.
function fullDisk(failing) {
  const seen = { closed: false };
  const open = async (path, flags) => {
    const handle = await realFiles.open(path, flags);
    const close = handle.close.bind(handle);
    handle.close = async () => {
      seen.closed = true;
      await close();
      if (failing === 'close') throw new Error('disk quota exceeded');
    };
    if (failing === 'write') {
      handle.writeFile = async () => {
        throw new Error('disk quota exceeded');
      };
    }
    return handle;
  };
  return { seen, files: { ...realFiles, open } };
}

for (const failing of ['write', 'close']) {
  test(`names the empty file when its ${failing} fails`, async (t) => {
    const { home } = await setUp(t);
    const trashItem = t.mock.fn(async () => {});
    const { seen, files } = fullDisk(failing);

    const result = await run({ homeFolder: home, trashItem, files });

    assert.deepEqual(result, {
      id: 'trash',
      status: 'failed',
      detail: `could not write ${NAME}: disk quota exceeded. ${NAME} may still be in your home folder`,
    });
    assert.equal(seen.closed, true);
    assert.deepEqual(await readdir(home), [NAME]);
    assert.equal(trashItem.mock.callCount(), 0);
  });
}
