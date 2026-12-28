import * as nodeFiles from 'node:fs/promises';
import { join } from 'node:path';
import { waitUnlessAborted } from './wait-unless-aborted.js';

const name = 'mainframe-practice';
const answer = (status, detail) => ({ id: 'practice-folder', status, detail });

export function createPracticeFolderCheck({ homeFolder, files = nodeFiles }) {
  const folder = join(homeFolder, name);

  return async ({ signal }) => {
    const step = (start) => waitUnlessAborted(start, signal);
    const mayBeLeft = (why) => answer('failed', `${why}. ${name} may still be in your home folder`);

    try {
      await step(() => files.mkdir(folder));
    } catch (error) {
      if (signal.aborted) return mayBeLeft(signal.reason.message);
      // Whatever has the name is not ours, so it is not even looked inside.
      if (error.code === 'EEXIST') return answer('not-checked', `${name} was already here`);
      return answer('failed', `could not make ${name}: ${error.message}`);
    }
    let made;
    try {
      made = await step(() => files.lstat(folder));
    } catch (error) {
      if (signal.aborted) return mayBeLeft(signal.reason.message);
      return mayBeLeft(`could not look at ${name}: ${error.message}`);
    }
    if (!made.isDirectory()) return answer('failed', `${name} is not a folder`);

    try {
      // rmdir only removes an empty folder, so nothing put inside can be lost.
      await step(() => files.rmdir(folder));
    } catch {
      if (signal.aborted) return mayBeLeft(signal.reason.message);
      return answer('passed', 'made, but still there');
    }
    return answer('passed', 'made, then removed');
  };
}
