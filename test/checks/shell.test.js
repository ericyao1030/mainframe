import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { clearInterval, setInterval } from 'node:timers';
import { createShellCheck, shellCommand } from '../../src/checks/shell.js';
import { startShell } from '../../src/checks/start-shell.js';

const passed = { id: 'shell', status: 'passed', detail: '' };
const real = { timeout: 30_000 };
const neverAborted = () => new AbortController().signal;

async function makeFolder(t) {
  const folder = await mkdtemp(path.join(tmpdir(), 'mainframe-shell-test-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

// Starts real shells and remembers them, so a test can see what they were given and that they ended.
function watchRealShells() {
  const started = [];
  const start = async (file, args, options) => {
    const shell = await startShell(file, args, options);
    started.push({ pid: shell.pid, options });
    return shell;
  };
  return { start, started };
}

// Signal 0 stops nothing. It only asks whether the process is still there.
function assertEnded(pid) {
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
}

test('chooses `zsh` on Mac and `bash` on Linux', () => {
  assert.deepEqual(shellCommand('darwin'), { file: '/bin/zsh', args: ['-f'] });
  assert.deepEqual(shellCommand('linux'), { file: '/bin/bash', args: ['--noprofile', '--norc'] });
});

test('passes when the real shell answers (real)', real, async (t) => {
  const tempFolder = await makeFolder(t);
  const shells = watchRealShells();
  const check = createShellCheck({ startShell: shells.start, tempFolder, platform: process.platform });
  assert.deepEqual(await check({ signal: neverAborted() }), passed);
  assert.equal(shells.started.length, 1);
  assertEnded(shells.started[0].pid);
  assert.deepEqual(await readdir(tempFolder), []);
});

test('keeps no history even when closed politely (real)', real, async (t) => {
  const tempFolder = await makeFolder(t);
  const shells = watchRealShells();
  const check = createShellCheck({ startShell: shells.start, tempFolder, platform: process.platform });
  await check({ signal: neverAborted() });

  // The check removed its own folder, so this shell gets a new one to leave files in.
  const home = await makeFolder(t);
  const env = { ...shells.started[0].options.env, HOME: home };
  const shell = await startShell('/bin/bash', ['--noprofile', '--norc'], { cwd: home, env });
  let closed = false;
  const ended = new Promise((resolve) => {
    shell.onExit(() => {
      closed = true;
      resolve();
    });
  });
  // A shell left open would keep the whole test run waiting, so it is stopped even if the test fails.
  t.after(async () => {
    if (!closed) shell.kill('SIGKILL');
    await ended;
  });
  // Waiting for the answer means the shell has the command it would remember.
  await new Promise((resolve) => {
    let output = '';
    shell.onData((piece) => {
      output += piece;
      if (output.includes(path.basename(home))) resolve();
    });
    shell.write('pwd\r');
  });
  // The `bash` on a Mac can miss a SIGHUP that arrives just before it waits for typing, so repeat it.
  shell.kill('SIGHUP');
  const repeat = setInterval(() => shell.kill('SIGHUP'), 100);
  shell.onExit(() => clearInterval(repeat));
  await ended;
  assertEnded(shell.pid);
  assert.deepEqual(await readdir(home), []);
});

test('leaves the home folder unchanged (real)', real, async (t) => {
  const tempFolder = await makeFolder(t);
  const home = await makeFolder(t);
  await writeFile(path.join(home, '.bash_history'), 'old bash command\n');
  await writeFile(path.join(home, '.zsh_history'), 'old zsh command\n');
  const homeBefore = process.env.HOME;
  t.after(() => {
    process.env.HOME = homeBefore;
  });
  process.env.HOME = home;

  const shells = watchRealShells();
  const check = createShellCheck({ startShell: shells.start, tempFolder, platform: process.platform });
  assert.deepEqual(await check({ signal: neverAborted() }), passed);

  const { cwd, env } = shells.started[0].options;
  assert.equal(path.dirname(cwd), await realpath(tempFolder));
  assert.match(path.basename(cwd), /^mainframe-lab-test-.{6}$/);
  assert.deepEqual(env, { HOME: cwd, HISTFILE: '', PATH: '/usr/bin:/bin', TERM: 'dumb' });
  assert.deepEqual((await readdir(home)).sort(), ['.bash_history', '.zsh_history']);
  assert.equal(await readFile(path.join(home, '.bash_history'), 'utf8'), 'old bash command\n');
  assert.equal(await readFile(path.join(home, '.zsh_history'), 'utf8'), 'old zsh command\n');
});

// A stand-in terminal with the parts of `node-pty` the check uses. `whenAsked` decides what happens
// when the check sends its command. Like the real one, it tells listeners about its end later.
function standInShell(whenAsked) {
  const listeners = { data: new Set(), exit: new Set() };
  const listen = (kind) => (listener) => {
    listeners[kind].add(listener);
    return { dispose: () => listeners[kind].delete(listener) };
  };
  const tell = (kind, value) => [...listeners[kind]].forEach((listener) => listener(value));
  const shell = {
    listeners,
    written: [],
    killedWith: [],
    onData: listen('data'),
    onExit: listen('exit'),
    say: (piece) => tell('data', piece),
    close: () => tell('exit', { exitCode: 0 }),
    write(text) {
      shell.written.push(text);
      whenAsked(shell);
    },
    kill(signal) {
      shell.killedWith.push(signal);
      setTimeout(shell.close, 1);
    },
  };
  return shell;
}

// Runs the check with a stand-in terminal. `answer` is told the folder the check made.
async function checkStandIn(t, answer, signal = neverAborted()) {
  const tempFolder = await makeFolder(t);
  let shell;
  const startStandIn = async (file, args, { cwd }) => {
    shell = standInShell((asked) => answer(asked, cwd));
    return shell;
  };
  const check = createShellCheck({ startShell: startStandIn, tempFolder, platform: 'linux' });
  const result = await check({ signal });
  return { result, shell, tempFolder };
}

const failed = (detail) => ({ id: 'shell', status: 'failed', detail });
const quick = { timeout: 5_000 };

test('passes when the path arrives in pieces', quick, async (t) => {
  const { result, shell } = await checkStandIn(t, (asked, folder) => {
    asked.say(`pwd\r\n${folder.slice(0, 10)}`);
    asked.say(folder.slice(10));
    asked.say('\r\n');
  });
  assert.deepEqual(result, passed);
  assert.deepEqual(shell.written, ['pwd\r']);
  assert.deepEqual(shell.killedWith, ['SIGKILL']);
});

test('does not accept a line that may be unfinished', quick, async (t) => {
  const { result } = await checkStandIn(t, (asked, folder) => {
    asked.say(`pwd\r\n${folder}`);
    asked.close();
  });
  assert.deepEqual(result, failed('the shell closed before it answered'));
});

test('does not accept the path inside a longer line', quick, async (t) => {
  const { result } = await checkStandIn(t, (asked, folder) => {
    asked.say(`echo ${folder}\r\n`);
    asked.close();
  });
  assert.deepEqual(result, failed('the shell closed before it answered'));
});

test('says when the shell closes at once', quick, async (t) => {
  const { result, shell } = await checkStandIn(t, (asked) => asked.close());
  assert.deepEqual(result, failed('the shell closed before it answered'));
  // Its process number may already belong to another program, so nothing may be stopped.
  assert.deepEqual(shell.killedWith, []);
});

test('says when the shell cannot start', quick, async (t) => {
  const tempFolder = await makeFolder(t);
  const startBroken = async () => {
    throw new Error('posix_spawnp failed.');
  };
  const check = createShellCheck({ startShell: startBroken, tempFolder, platform: 'linux' });
  assert.deepEqual(
    await check({ signal: neverAborted() }),
    failed('the shell did not start: posix_spawnp failed.'),
  );
  assert.deepEqual(await readdir(tempFolder), []);
});

const timeUp = new Error('did not finish in 30 seconds');

test('stops the shell when time runs out', quick, async (t) => {
  const controller = new AbortController();
  const { result, shell } = await checkStandIn(t, () => controller.abort(timeUp), controller.signal);
  assert.deepEqual(result, failed('did not finish in 30 seconds'));
  assert.deepEqual(shell.killedWith, ['SIGKILL']);
});

test('stops the shell when time had already run out', quick, async (t) => {
  const controller = new AbortController();
  controller.abort(timeUp);
  const { result, shell } = await checkStandIn(t, () => {}, controller.signal);
  assert.deepEqual(result, failed('did not finish in 30 seconds'));
  assert.deepEqual(shell.killedWith, ['SIGKILL']);
});

test('stops a shell that starts after time ran out (real)', real, async (t) => {
  const tempFolder = await makeFolder(t);
  const controller = new AbortController();
  const shells = watchRealShells();
  const startLate = (...given) => {
    const starting = shells.start(...given);
    controller.abort(timeUp);
    return starting;
  };
  const check = createShellCheck({ startShell: startLate, tempFolder, platform: process.platform });
  assert.deepEqual(await check({ signal: controller.signal }), failed('did not finish in 30 seconds'));
  assertEnded(shells.started[0].pid);
  assert.deepEqual(await readdir(tempFolder), []);
});

test('leaves nothing behind', quick, async (t) => {
  const controller = new AbortController();
  const answers = {
    passed: (asked, folder) => asked.say(`${folder}\r\n`),
    failed: (asked) => asked.close(),
    'time-out': () => controller.abort(timeUp),
  };
  for (const [ending, answer] of Object.entries(answers)) {
    const { result, tempFolder } = await checkStandIn(t, answer, controller.signal);
    assert.equal(result.status, ending === 'passed' ? 'passed' : 'failed');
    assert.deepEqual(await readdir(tempFolder), [], ending);
    assert.deepEqual(getEventListeners(controller.signal, 'abort'), [], ending);
  }
});

test('says when its folder cannot be made', quick, async (t) => {
  const tempFolder = path.join(await makeFolder(t), 'missing');
  const check = createShellCheck({ startShell, tempFolder, platform: 'linux' });
  await assert.rejects(check({ signal: neverAborted() }), { code: 'ENOENT' });
});
