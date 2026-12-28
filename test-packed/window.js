// Tries the packed app on GitHub's computers: opens it and waits for its ready line.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const READY = 'Lab test window is ready';
const LIMIT_MS = Number(process.env.WINDOW_LIMIT_MS || 60000);
const DRAIN_MS = 1000;

const [command, ...args] = process.argv.slice(2);
// Its own group, so the app's helper processes can all be stopped with it.
const child = spawn(command, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });

const timer = setTimeout(() => decide('was not ready in time'), LIMIT_MS);
let decided = false;
function decide(problem) {
  if (decided) return;
  decided = true;
  clearTimeout(timer);
  if (problem) console.error(`The packed window ${problem}.`);
  process.exitCode = problem ? 1 : 0;
  stopGroup();
  // A process outside the group may still hold the output open. Do not wait for it.
  child.stdout.destroy();
  child.stderr.destroy();
}

function stopGroup() {
  // A command that never started has no group.
  if (!child.pid) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch (error) {
    // Already gone is what we wanted. macOS says EPERM, not ESRCH, for a group
    // that has ended but is not yet cleared away.
    if (error.code !== 'ESRCH' && error.code !== 'EPERM') console.error(`Could not stop the app: ${error.message}`);
  }
}

createInterface({ input: child.stdout, crlfDelay: Infinity }).on('line', (line) => {
  if (line === READY) decide();
});
child.stdout.pipe(process.stdout, { end: false });
child.stderr.pipe(process.stderr, { end: false });
child.on('error', (error) => decide(`could not start: ${error.message}`));
// 'close' comes after all the output, so a ready line printed at the last moment counts.
child.on('close', () => decide('closed before it was ready'));
// Anything the command left behind can hold 'close' back. Stop it, and allow a
// moment for output already sent.
child.on('exit', () => {
  // Once decided, the group has been stopped already.
  if (decided) return;
  stopGroup();
  setTimeout(() => decide('closed before it was ready'), DRAIN_MS).unref();
});
