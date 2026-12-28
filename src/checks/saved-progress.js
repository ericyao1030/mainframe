import * as realFiles from 'node:fs/promises';
import { join } from 'node:path';

export function createSavedProgressCheck({ settingsFolder, randomText, files = realFiles }) {
  return async () => {
    const text = randomText();
    const path = join(settingsFolder, `saved-progress-${text}.json`);
    const written = JSON.stringify({ savedProgress: text });
    try {
      await files.mkdir(settingsFolder, { recursive: true });
      const readBack = await writeThenReadBack(files, path, written);
      if (readBack !== written) return result('failed', 'what was read back was different');
      return result('passed', '');
    } catch (error) {
      return result('failed', `could not save: ${error.message}`);
    }
  };
}

// Opening is a separate step because it tells us the file is ours: `wx` refuses a name
// already taken. From then on it is removed, even if writing stops part-way.
async function writeThenReadBack(files, path, written) {
  const handle = await files.open(path, 'wx');
  try {
    try {
      await handle.writeFile(written);
    } finally {
      await handle.close();
    }
    return await files.readFile(path, 'utf8');
  } finally {
    await files.rm(path);
  }
}

function result(status, detail) {
  return { id: 'saved-progress', status, detail };
}
