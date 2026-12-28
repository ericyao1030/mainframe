import { resolve } from 'node:path';

export const TIME_LIMIT_MS = 30_000;
export const GRACE_MS = 1_000;

export function createCheckRunner({ checks, homeFolder }) {
  let started = false;
  async function start() {
    if (started) throw new Error('The checks have already been started');
    started = true;
    const results = [];
    for (const check of checks) {
      const { id, status, detail } = await runCheck(check);
      results.push({ id, status, detail: hideHomeFolder(detail, homeFolder) });
    }
    return results;
  }
  return { start };
}

async function runCheck({ id, run }) {
  const controller = new AbortController();
  const failed = (error) => ({ id, status: 'failed', detail: error.message });
  let answer;
  try {
    answer = run({ signal: controller.signal });
    const inTime = await waitAtMost(TIME_LIMIT_MS, answer);
    if (inTime) return inTime;
  } catch (error) {
    return failed(error);
  }

  const outOfTime = new Error('did not finish in 30 seconds');
  controller.abort(outOfTime);
  // A check that throws now was stopped by us, so running out of time is the real reason.
  const late = await waitAtMost(GRACE_MS, answer).catch(() => undefined);
  // Only a failure is kept, because it may name a leftover file. A late pass never counts.
  return late?.status === 'failed' ? late : failed(outOfTime);
}

// Gives the answer, or undefined if it takes too long.
async function waitAtMost(milliseconds, answer) {
  let timer;
  const timeUp = new Promise((done) => {
    timer = setTimeout(done, milliseconds);
  });
  try {
    return await Promise.race([answer, timeUp]);
  } finally {
    clearTimeout(timer);
  }
}

function hideHomeFolder(text, homeFolder) {
  // If the name carries on, as in /home/mayasmith, it is someone else's folder.
  const nameCarriesOn = String.raw`\.?[\p{L}\p{M}\p{N}_-]`;
  return text.replace(new RegExp(`${RegExp.escape(resolve(homeFolder))}(?!${nameCarriesOn})`, 'gu'), '~');
}
