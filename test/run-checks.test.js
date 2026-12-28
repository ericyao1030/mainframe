import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as letPromisesSettle } from 'node:timers/promises';
import { createCheckRunner, GRACE_MS, TIME_LIMIT_MS } from '../src/run-checks.js';

const homeFolder = '/home/maya';
const passes = (id) => ({ id, run: async () => ({ id, status: 'passed', detail: '' }) });

test('runs the checks one after another, in order', async () => {
  const events = [];
  const slowCheck = (id) => ({
    id,
    run: async () => {
      events.push(`${id} starts`);
      await new Promise((done) => setTimeout(done, 5));
      events.push(`${id} ends`);
      return { id, status: 'passed', detail: `${id} worked` };
    },
  });
  const results = await createCheckRunner({ checks: [slowCheck('shell'), slowCheck('trash')], homeFolder }).start();
  assert.deepEqual(events, ['shell starts', 'shell ends', 'trash starts', 'trash ends']);
  assert.deepEqual(results, [
    { id: 'shell', status: 'passed', detail: 'shell worked' },
    { id: 'trash', status: 'passed', detail: 'trash worked' },
  ]);
});

test('carries on after a failure', async () => {
  const throwsAtOnce = () => {
    throw new Error('broken');
  };
  const rejects = async () => throwsAtOnce();
  for (const run of [throwsAtOnce, rejects]) {
    const results = await createCheckRunner({ checks: [{ id: 'shell', run }, passes('trash')], homeFolder }).start();
    assert.deepEqual(results, [
      { id: 'shell', status: 'failed', detail: 'broken' },
      { id: 'trash', status: 'passed', detail: '' },
    ]);
  }
});

test('fails a check that never answers', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal;
  const neverAnswers = {
    id: 'trash',
    run: (given) => {
      signal = given.signal;
      return new Promise(() => {});
    },
  };
  const finished = createCheckRunner({ checks: [neverAnswers, passes('shell')], homeFolder }).start();

  await letPromisesSettle();
  t.mock.timers.tick(29_999);
  await letPromisesSettle();
  assert.equal(signal.aborted, false);

  t.mock.timers.tick(1);
  await letPromisesSettle();
  assert.equal(signal.reason.message, 'did not finish in 30 seconds');

  t.mock.timers.tick(1_000);
  assert.deepEqual(await finished, [
    { id: 'trash', status: 'failed', detail: 'did not finish in 30 seconds' },
    { id: 'shell', status: 'passed', detail: '' },
  ]);
  assert.deepEqual([TIME_LIMIT_MS, GRACE_MS], [30_000, 1_000]);
});

// Runs one check that does nothing until its signal is triggered, then calls `onAbort`.
async function resultWhenTimeRunsOut(t, onAbort) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const run = ({ signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => onAbort({ resolve, reject, signal }));
    });
  const finished = createCheckRunner({ checks: [{ id: 'trash', run }], homeFolder }).start();
  await letPromisesSettle();
  t.mock.timers.tick(TIME_LIMIT_MS);
  await letPromisesSettle();
  t.mock.timers.tick(GRACE_MS);
  const [result] = await finished;
  return result;
}

test("keeps the check's own words when time runs out", async (t) => {
  const result = await resultWhenTimeRunsOut(t, ({ resolve, signal }) =>
    resolve({ id: 'trash', status: 'failed', detail: `${signal.reason.message}. X may still be here` }),
  );
  assert.deepEqual(result, {
    id: 'trash',
    status: 'failed',
    detail: 'did not finish in 30 seconds. X may still be here',
  });
});

test('never passes a late check', async (t) => {
  const result = await resultWhenTimeRunsOut(t, ({ resolve }) =>
    resolve({ id: 'trash', status: 'passed', detail: 'made it' }),
  );
  assert.deepEqual(result, { id: 'trash', status: 'failed', detail: 'did not finish in 30 seconds' });
});

test('says time ran out when the check throws because it was stopped', async (t) => {
  const result = await resultWhenTimeRunsOut(t, ({ reject }) => reject(new Error('The operation was aborted')));
  assert.deepEqual(result, { id: 'trash', status: 'failed', detail: 'did not finish in 30 seconds' });
});

test('clears its timer when a check answers', async () => {
  const waitingTimers = () => process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length;
  const before = waitingTimers();
  await createCheckRunner({ checks: [passes('shell')], homeFolder }).start();
  assert.equal(waitingTimers(), before);
});

// Gives the message shown when a check reports `detail`.
async function messageShown(detail, home = homeFolder) {
  const run = async () => ({ id: 'shell', status: 'failed', detail });
  const [result] = await createCheckRunner({ checks: [{ id: 'shell', run }], homeFolder: home }).start();
  return result.detail;
}

test('hides the home folder', async () => {
  const message = 'cannot open /home/maya/a and /home/maya/b';
  const throws = async () => {
    throw new Error(message);
  };
  const [thrown] = await createCheckRunner({ checks: [{ id: 'shell', run: throws }], homeFolder }).start();
  assert.equal(await messageShown(message), 'cannot open ~/a and ~/b');
  assert.equal(thrown.detail, 'cannot open ~/a and ~/b');
});

test('hides the home folder at the end of a path or sentence', async () => {
  assert.equal(await messageShown("cannot open '/home/maya'"), "cannot open '~'");
  assert.equal(await messageShown('cannot open /home/maya.'), 'cannot open ~.');
  assert.equal(await messageShown('/home/maya: no room'), '~: no room');
});

test('leaves other folders whose names start the same way', async () => {
  for (const other of ['/home/mayasmith', '/home/maya2', '/home/maya-old', '/home/maya_old', '/home/maya.old', '/home/mayaé']) {
    assert.equal(await messageShown(`cannot open ${other}/a`), `cannot open ${other}/a`);
  }
});

test('hides a home folder with special characters in its name', async () => {
  assert.equal(await messageShown('cannot open /home/m.a+y(a)$/a', '/home/m.a+y(a)$'), 'cannot open ~/a');
  assert.equal(await messageShown('cannot open /home/mxa/a', '/home/m.a'), 'cannot open /home/mxa/a');
});

test('hides a home folder given with a slash at the end', async () => {
  assert.equal(await messageShown('cannot open /home/maya/a or /home/maya', '/home/maya/'), 'cannot open ~/a or ~');
});

test('runs only once', async () => {
  let runs = 0;
  let finishCheck;
  const run = () => {
    runs += 1;
    return new Promise((done) => {
      finishCheck = () => done({ id: 'shell', status: 'passed', detail: '' });
    });
  };
  const runner = createCheckRunner({ checks: [{ id: 'shell', run }], homeFolder });
  const refusal = { message: 'The checks have already been started' };

  const first = runner.start();
  const second = runner.start();
  finishCheck();
  await assert.rejects(second, refusal);
  await first;
  await assert.rejects(runner.start(), refusal);
  assert.equal(runs, 1);
});

test('ignores a check that throws after the extra second', async (t) => {
  const unhandled = [];
  const record = (error) => unhandled.push(error.message);
  process.on('unhandledRejection', record);
  t.after(() => process.off('unhandledRejection', record));

  let throwLate;
  const result = await resultWhenTimeRunsOut(t, ({ reject }) => {
    throwLate = () => reject(new Error('too late'));
  });
  throwLate();
  await letPromisesSettle();
  assert.deepEqual(unhandled, []);
  assert.equal(result.detail, 'did not finish in 30 seconds');
});

test('clears its timer when a check answers in the extra second', async (t) => {
  const waiting = new Set();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { setTimeout: start, clearTimeout: stop } = globalThis;
  t.mock.method(globalThis, 'setTimeout', (...given) => {
    const timer = start(...given);
    waiting.add(timer);
    return timer;
  });
  t.mock.method(globalThis, 'clearTimeout', (timer) => {
    waiting.delete(timer);
    stop(timer);
  });
  const run = ({ signal }) =>
    new Promise((done) => {
      signal.addEventListener('abort', () => done({ id: 'shell', status: 'failed', detail: 'stopped' }));
    });
  const finished = createCheckRunner({ checks: [{ id: 'shell', run }], homeFolder }).start();
  await letPromisesSettle();
  assert.equal(waiting.size, 1);
  t.mock.timers.tick(TIME_LIMIT_MS);
  assert.equal((await finished)[0].detail, 'stopped');
  assert.equal(waiting.size, 0);
});
