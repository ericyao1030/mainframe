import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function isAllowedUrl(url, appFolder) {
  let file;
  try {
    // Throws for anything that is not a plain local file: other schemes, a host
    // name, an encoded slash or a broken percent code.
    file = fileURLToPath(url);
  } catch {
    // Whatever cannot be read as a local file is refused, so nothing is hidden.
    return false;
  }
  // The separator stops a neighbour such as `src-other` from counting as inside.
  return file.startsWith(appFolder + path.sep);
}
