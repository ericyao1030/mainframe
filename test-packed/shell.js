import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// The files come from the folder given, so it is that folder's `node-pty` that gets tried.
const appFolder = path.resolve(process.argv[2]);
const load = (file) => import(pathToFileURL(path.join(appFolder, 'src', file)).href);

const { startShell } = await load('checks/start-shell.js');
const { createShellCheck } = await load('checks/shell.js');
const { TIME_LIMIT_MS, GRACE_MS } = await load('run-checks.js');

const tooSlow = 'did not finish in 30 seconds';
const controller = new AbortController();
setTimeout(() => controller.abort(new Error(tooSlow)), TIME_LIMIT_MS);
// A shell that will not even stop must not hold up the build for ever.
setTimeout(() => finish({ id: 'shell', status: 'failed', detail: tooSlow }), TIME_LIMIT_MS + GRACE_MS);

const check = createShellCheck({ startShell, tempFolder: tmpdir(), platform: process.platform });
finish(await check({ signal: controller.signal }));

// `node-pty` can keep Node running, so end here, but only once the result has been written.
function finish(result) {
  const electron = process.versions.electron ?? 'none (this is plain Node)';
  process.stdout.write(`Electron: ${electron}\nShell check: ${JSON.stringify(result)}\n`, () => {
    process.exit(result.status === 'passed' ? 0 : 1);
  });
}
