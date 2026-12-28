import { mkdtemp, realpath, rm } from 'node:fs/promises';
import path from 'node:path';

const passed = { id: 'shell', status: 'passed', detail: '' };
const failed = (detail) => ({ id: 'shell', status: 'failed', detail });

// Personal settings are left out, so the answer shows only what the computer allows.
export function shellCommand(platform) {
  return platform === 'darwin'
    ? { file: '/bin/zsh', args: ['-f'] }
    : { file: '/bin/bash', args: ['--noprofile', '--norc'] };
}

export function createShellCheck({ startShell, tempFolder, platform }) {
  return async function checkShell({ signal }) {
    const madeFolder = await mkdtemp(path.join(tempFolder, 'mainframe-lab-test-'));
    try {
      // On a Mac the temporary folder is reached by a link, but `pwd` shows the real path.
      const folder = await realpath(madeFolder);
      const { file, args } = shellCommand(platform);
      let shell;
      try {
        shell = await startShell(file, args, { cwd: folder, env: shellEnvironment(folder) });
      } catch (error) {
        return failed(`the shell did not start: ${error.message}`);
      }
      return await askWhereItIs(shell, folder, signal);
    } finally {
      await rm(madeFolder, { recursive: true, force: true });
    }
  };
}

async function askWhereItIs(shell, folder, signal) {
  let closed = false;
  const ended = new Promise((resolve) => {
    shell.onExit(() => {
      closed = true;
      resolve(failed('the shell closed before it answered'));
    });
  });
  let timeRanOut;
  const outOfTime = new Promise((resolve) => {
    timeRanOut = () => resolve(failed(signal.reason.message));
  });
  signal.addEventListener('abort', timeRanOut);
  // A signal that has already been triggered does not say so again.
  if (signal.aborted) timeRanOut();
  try {
    return await Promise.race([outOfTime, answerFrom(shell, folder), ended]);
  } finally {
    signal.removeEventListener('abort', timeRanOut);
    // The process number of a closed shell may already belong to another program.
    if (!closed) shell.kill('SIGKILL');
    await ended;
  }
}

function answerFrom(shell, folder) {
  return new Promise((resolve) => {
    let output = '';
    shell.onData((piece) => {
      output += piece;
      // The last line may be unfinished, so it does not count yet.
      const lines = output.split(/[\r\n]+/).slice(0, -1);
      if (lines.includes(folder)) resolve(passed);
    });
    shell.write('pwd\r');
  });
}

// A closing `bash` writes its history into `HOME`, even without personal settings. So `HOME` is our
// own folder, and an empty `HISTFILE` turns history off.
function shellEnvironment(folder) {
  return { HOME: folder, HISTFILE: '', PATH: '/usr/bin:/bin', TERM: 'dumb' };
}
