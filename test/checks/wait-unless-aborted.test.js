import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { waitUnlessAborted } from '../../src/checks/wait-unless-aborted.js';

const outOfTime = new Error('out of time');

test('gives what the work answers, and stops listening', async () => {
  const { signal } = new AbortController();

  assert.equal(await waitUnlessAborted(async () => 'done', signal), 'done');
  assert.deepEqual(getEventListeners(signal, 'abort'), []);
});

test('stops waiting when the signal triggers', { timeout: 5000 }, async () => {
  const controller = new AbortController();
  setTimeout(() => controller.abort(outOfTime), 10);

  await assert.rejects(waitUnlessAborted(() => new Promise(() => {}), controller.signal), outOfTime);
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), []);
});

test('starts nothing once the signal has triggered', { timeout: 5000 }, async (t) => {
  const controller = new AbortController();
  controller.abort(outOfTime);
  const start = t.mock.fn(async () => {});

  await assert.rejects(waitUnlessAborted(start, controller.signal), outOfTime);
  assert.equal(start.mock.callCount(), 0);
});

test('ignores work that fails after the signal has triggered', async () => {
  const controller = new AbortController();
  let failLate;
  const work = new Promise((resolve, reject) => {
    failLate = reject;
  });
  const start = () => {
    controller.abort(outOfTime);
    return work;
  };

  await assert.rejects(waitUnlessAborted(start, controller.signal), outOfTime);
  // Node's test runner fails this test if the rejection goes unhandled.
  failLate(new Error('too late'));
  await new Promise((resolve) => setTimeout(resolve, 10));
});
