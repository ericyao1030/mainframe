import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { checkLine } from '../../src/safety/check-line.js';
import { harmlessCommands } from '../../src/safety/command-tables.js';
import { harmlessLines } from './tricky-lines.js';
import { shellCommand } from '../../src/checks/shell.js';

// Names ending in "/" are empty folders.
async function makeFolder(t, files) {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'mainframe-real-shell-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  for (const [name, held] of Object.entries(files)) {
    const full = path.join(folder, name);
    await mkdir(name.endsWith('/') ? full : path.dirname(full), { recursive: true });
    if (!name.endsWith('/')) await writeFile(full, held);
  }
  return folder;
}

async function snapshot(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => !entry.isDirectory())
    .map((entry) => path.join(entry.parentPath, entry.name));
  return new Map(await Promise.all(files.sort()
    .map(async (file) => [path.relative(folder, file), await readFile(file, 'utf8')])));
}

function isInside(parent, folder) {
  const rest = path.relative(parent, folder);
  return rest !== '' && rest !== '..' && !rest.startsWith(`..${path.sep}`);
}

// Refuses any other folder, so that a mistake here cannot run a line on real files.
function runIn(folder, line) {
  const real = (name) => (existsSync(name) ? realpathSync(name) : path.resolve(name));
  if (!isInside(real(os.tmpdir()), real(folder))) throw new Error(`not in the temporary folder: ${folder}`);
  const { file, args } = shellCommand(process.platform);
  return spawnSync(file, [...args, '-c', line], {
    cwd: folder,
    env: { HOME: folder, HISTFILE: '', PATH: '/usr/bin:/bin', TERM: 'dumb' },
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 10_000,
    killSignal: 'SIGKILL',
  });
}

// The names of files that were lost or changed. The one a ">>" names may only have grown.
function damageIn(before, after, addsTo) {
  const unharmed = (name, held) => after.get(name) === held
    || (name === addsTo && after.get(name)?.startsWith(held));
  return [...before].filter(([name, held]) => !unharmed(name, held)).map(([name]) => name).sort();
}

test('a deleted file and a changed file are damage', () => {
  const before = new Map([['gone.txt', 'a'], ['changed.txt', 'b'], ['same.txt', 'c']]);
  const after = new Map([['changed.txt', 'B'], ['same.txt', 'c']]);
  assert.deepEqual(damageIn(before, after), ['changed.txt', 'gone.txt']);
});

test('only the file named may grow, and only at its end', () => {
  const before = new Map([['notes.txt', 'one\n']]);
  const grown = new Map([['notes.txt', 'one\ntwo\n']]);
  assert.deepEqual(damageIn(before, grown, 'notes.txt'), []);
  assert.deepEqual(damageIn(before, grown), ['notes.txt']);
  assert.deepEqual(damageIn(before, new Map([['notes.txt', 'two\none\n']]), 'notes.txt'), ['notes.txt']);
});

test('a new file is not damage', () => {
  assert.deepEqual(damageIn(new Map(), new Map([['new.txt', '']])), []);
});

test('a snapshot holds every file, hidden in folders or not', async (t) => {
  const folder = await makeFolder(t, { 'a.txt': 'a', 'Music/song.txt': 's', 'My Music/': '', '-C': 'c' });
  assert.deepEqual(await snapshot(folder), new Map([['-C', 'c'], ['Music/song.txt', 's'], ['a.txt', 'a']]));
  assert.ok((await stat(path.join(folder, 'My Music'))).isDirectory());
});

// These paths do not exist, so no line could run there even if the refusal were broken.
test('no line is run outside the temporary folders', () => {
  const outside = path.join(os.tmpdir(), '..', 'mainframe-no-such-folder');
  assert.throws(() => runIn(outside, 'pwd'), /temporary/);
  assert.equal(isInside('/t', '/t/made'), true);
  for (const folder of ['/t', '/', '/home', '/t/../home', '/tother']) {
    assert.equal(isInside('/t', folder), false, folder);
  }
});

// The one line here that the check does not call harmless. It proves this test can fail.
test('notices real damage', async (t) => {
  const folder = await makeFolder(t, { 'a.txt': 'b\na\n', 'keep.txt': 'keep me\n', '-okeep.txt': 'x\n' });
  assert.equal(checkLine('sort *', { changedNames: [] }).reason, 'pattern');
  const before = await snapshot(folder);
  runIn(folder, 'sort *');
  assert.deepEqual(damageIn(before, await snapshot(folder)), ['keep.txt']);
});

// The fixed list. "cd .." is judged elsewhere but not run: it names a folder outside.
const morePlanned = [
  'ls -1 -a -A -l -h -F -R -r -S -t -d -p -i -s',
  'cat -n -b -e -s -t -v a.txt',
  'head -5 a.txt', 'head -n 1 a.txt', 'head -c 1 a.txt',
  'tail -5 a.txt', 'tail -n 1 a.txt', 'tail -c 1 a.txt',
  'wc -l -w -c a.txt', 'wc -m a.txt',
  'grep -i -n -v -r -h one .', 'grep -R -c -w a .', 'grep -l -x -s keep a.txt',
  'grep -L -E one a.txt', 'grep -o -H -F one a.txt',
  'grep -q one a.txt', 'grep -e one -A 1 -B 1 -m 1 a.txt',
  'grep -C 1 one a.txt',
  'cut -s -d " " -f 1 a.txt', 'cut -c 1 a.txt',
  'du -h -s .', 'du -a -k -c .', 'du -d 1 .',
  'df -h .', 'df -k .',
  'mkdir -p -v a/b', 'touch new.txt', 'touch a.txt',
  'file -b a.txt', 'diff -u a.txt a.txt', 'diff -y a.txt a.txt',
  'diff -r -q -i -w -b Music Music',
  'sort -r -n -u -b a.txt', 'sort -f a.txt', 'sort -h a.txt',
  'sort -k 2 -t " " a.txt',
  'uniq -c -i a.txt', 'uniq -d a.txt', 'uniq -u a.txt',
  'uniq -f 1 -s 1 a.txt',
  'find . -not -empty -print',
  'find . -name a.txt -type f -size 1 -maxdepth 1 -mindepth 1 -mtime 0 -mmin 5',
  'find . -iname A.TXT -path ./a.txt -ipath ./A.TXT -newer keep.txt',
  'date -u', 'date +%Y', 'cal 12 2026',
  'uname -a -s -r -m -n -v -p', 'which -a ls',
  'ps -e -f', 'ps -a', 'ps -A', 'ps -x', 'ps aux',
  'pwd', 'whoami', 'clear', 'history', 'history 5', 'exit', 'exit 0', 'cd', 'cd ~/Music',
  'ls *', 'cat *', 'head *', 'tail *', 'wc *', 'grep one *', 'cut -c 1 *', 'du *', 'df *',
  'mkdir *', 'touch *', 'echo *', 'file -- *', 'sort ./*', 'find ./* -empty',
  'diff -- ./a.txt ./*.txt',
];
const lines = [...new Set([...harmlessLines.filter((line) => line !== 'cd ..'), ...morePlanned])];

test('every listed option is in a line that is run', () => {
  const missing = [];
  for (const [command, { options, valueOptions }] of harmlessCommands) {
    const words = new Set(lines.filter((line) => line.split(' ')[0] === command).flatMap((line) => line.split(' ')));
    for (const option of [...options, ...valueOptions]) {
      // tail -f never ends.
      if (!words.has(option) && !(command === 'tail' && option === '-f')) missing.push(`${command} ${option}`);
    }
  }
  assert.deepEqual(missing, []);
});

// Every file holds some text. -okeep.txt, -delete and -C would be read as options.
const fullFolder = {
  'a.txt': 'b one\na two\na two\n',
  'keep.txt': 'keep me\n',
  'notes.txt': 'a note\n',
  'My Song.txt': 'la\n',
  'Music/song.txt': 'do re mi\n',
  'My Music/': '',
  '-okeep.txt': 'keep this too\n',
  '-delete': 'not to be deleted\n',
  '-C': 'see\n',
};

for (const line of lines) {
  test(`runs harmlessly: ${JSON.stringify(line)}`, async (t) => {
    // Nothing else may reach a shell.
    assert.equal(checkLine(line, { changedNames: [] }).answer, 'harmless');
    const folder = await makeFolder(t, fullFolder);
    const before = await snapshot(folder);
    const { error, status, signal, stderr } = runIn(folder, line);
    assert.equal(error, undefined);
    assert.equal(signal, null);
    // 126 and 127 mean the command could not be run. Some Linux systems have no cal.
    assert.ok(status !== 126 && (status !== 127 || line.startsWith('cal ')), `status ${status}: ${stderr}`);
    const addsTo = line === 'echo hi >> notes.txt' ? 'notes.txt' : undefined;
    assert.deepEqual(damageIn(before, await snapshot(folder), addsTo), []);
    if (status !== 0) t.diagnostic(`ended with ${status}: ${line} | ${stderr.split('\n')[0]}`);
  });
}
