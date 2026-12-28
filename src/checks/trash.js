import * as nodeFiles from 'node:fs/promises';
import { join } from 'node:path';
import { waitUnlessAborted } from './wait-unless-aborted.js';

const TEXT = 'This file was made by the Mainframe lab test. It is safe to delete.';

const answer = (status, detail) => ({ id: 'trash', status, detail });

async function isGone(files, path) {
  try {
    await files.lstat(path);
    return false;
  } catch (error) {
    if (error.code === 'ENOENT') return true;
    throw error;
  }
}

// Gives the answer that ends the check, or nothing if the file was written.
async function makeFile(files, path, name) {
  let handle;
  try {
    // Opening is a separate step: from then on the file exists, even if writing fails.
    handle = await files.open(path, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST') return answer('not-checked', `${name} was already here`);
    return answer('failed', `could not make ${name}: ${error.message}`);
  }
  try {
    try {
      await handle.writeFile(TEXT);
    } finally {
      await handle.close();
    }
  } catch (error) {
    const why = `could not write ${name}: ${error.message}`;
    return answer('failed', `${why}. ${name} may still be in your home folder`);
  }
}

export function createTrashCheck({ homeFolder, trashItem, randomText, files = nodeFiles }) {
  return async ({ signal }) => {
    const name = `mainframe-lab-test-${randomText()}.txt`;
    const path = join(homeFolder, name);
    const step = (start) => waitUnlessAborted(start, signal);
    const mayBeLeft = (why) => answer('failed', `${why}. ${name} may still be in your home folder`);
    // Says what an error means at the step we have reached.
    let failure;
    try {
      const problem = await step(() => makeFile(files, path, name));
      if (problem) return problem;
      failure = (reason) => mayBeLeft(`the trash did not work: ${reason}`);
      await step(() => trashItem(path));
      failure = (reason) => answer('failed', `could not tell if ${name} left your home folder: ${reason}`);
      // The trash saying it worked is not enough: look for ourselves.
      if (await step(() => isGone(files, path))) return answer('passed', name);
      return answer('failed', `${name} is still in your home folder`);
    } catch (error) {
      return signal.aborted ? mayBeLeft(signal.reason.message) : failure(error.message);
    }
  };
}
