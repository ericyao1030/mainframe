import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { checkLine } from '../../src/safety/check-line.js';
import { harmlessLines, trickyLines } from './tricky-lines.js';

const check = (line, changedNames = []) => checkLine(line, { changedNames });

test('the lists are complete', () => {
  assert.equal(trickyLines.length, 68);
  assert.equal(harmlessLines.length, 18);
});

for (const [line, answer] of trickyLines) {
  test(`tricky: ${JSON.stringify(line)}`, () => assert.equal(check(line).answer, answer));
}

for (const line of harmlessLines) {
  test(`harmless: ${JSON.stringify(line)}`, () => {
    assert.deepEqual(check(line), { answer: 'harmless', reason: '', piece: '', command: '' });
  });
}

// Which part of the line is named in the message.
for (const [line, reason, piece] of [
  ['ls; rm song.mp3', 'deletes', 'rm'],
  ['rm a > b', 'deletes', 'rm'],
  ['> b rm a', 'overwrites', '>'],
  ['python a; echo $X', 'unknown-command', 'python'],
  ['echo $X; python a', 'symbol', '$'],
  ['$X song.mp3', 'symbol', '$'],
  ['bash -c "for f in *; do"', 'symbol', 'for'],
  ['rm a |', 'ends-early', '|'],
]) {
  test(`names the part that decided ${JSON.stringify(line)}`, () => {
    const result = check(line);
    assert.deepEqual([result.reason, result.piece], [reason, piece]);
  });
}

test('names the command a part belongs to, and none for a redirect, symbol or problem', () => {
  assert.equal(check('ls; rm song.mp3').command, 'rm');
  assert.equal(check('> b rm a').command, '');
  assert.equal(check('echo $X').command, '');
  assert.equal(check('rm a |').command, '');
});

const changed = (piece, command) => ({ answer: 'cannot-tell', reason: 'changed-name', piece, command });

for (const [line, names, expected] of [
  ['ls', ['ls'], changed('ls', 'ls')],
  ['"ls"', ['ls'], changed('ls', 'ls')],
  [String.raw`\ls`, ['ls'], changed('ls', 'ls')],
  ['echo ls', ['ls'], changed('ls', 'echo')],
  ['cat a | ls', ['ls'], changed('ls', 'ls')],
  ['echo hi >> ls', ['ls'], changed('ls', '')],
  ['ls -X', ['ls'], changed('ls', 'ls')],
  ['pwd', 'all', changed('pwd', 'pwd')],
  ['>> notes.txt', 'all', changed('notes.txt', '')],
  ['>> "notes.txt"', 'all', changed('notes.txt', '')],
  [">> ''", 'all', changed('', '')],
  ['echo hi >> a; ls', 'all', changed('echo', 'echo')],
  ['>> a ls', 'all', changed('a', '')],
]) {
  test(`changed names ${JSON.stringify(names)}: ${JSON.stringify(line)} asks`, () => {
    assert.deepEqual(check(line, names), expected);
  });
}

for (const [line, names, answer] of [
  ['echo "ls"', ['ls'], 'harmless'],
  ['echo hi >> "ls"', ['ls'], 'harmless'],
  ['pwd', ['ls'], 'harmless'],
  ['', 'all', 'harmless'],
  ['   ', 'all', 'harmless'],
  ['rm a', ['rm'], 'destroys'],
  ['rm a', 'all', 'destroys'],
]) {
  test(`changed names ${JSON.stringify(names)}: ${JSON.stringify(line)} is ${answer}`, () => {
    assert.equal(check(line, names).answer, answer);
  });
}

test('no tricky line changes its answer when every name has changed', () => {
  for (const [line, answer] of trickyLines) {
    assert.equal(check(line, 'all').answer, answer, line);
  }
});

test('changedNames cannot be forgotten', () => {
  assert.throws(() => checkLine('ls'), /changedNames/);
  assert.throws(() => checkLine('ls', {}), /changedNames/);
  assert.throws(() => checkLine('ls', { changedNames: 'ls' }), /changedNames/);
});

// Without remembering answers, every eval doubles the work: 20 of them take minutes.
test('answers sudo eval typed 20 times at once', { timeout: 10_000 }, () => {
  const started = performance.now();
  assert.equal(check(`${'sudo eval '.repeat(20)}ls`).answer, 'cannot-tell');
  assert.ok(performance.now() - started < 2000);
});

// The slowest line found. It takes under 2 s on an Apple-chip Mac; slower computers get room.
test('answers the slowest known line of 1,000 characters', { timeout: 20_000 }, () => {
  const before = `sudo ${'eval '.repeat(60)}'`;
  const line = `${before}${'$("'.repeat(Math.floor((999 - before.length) / 3))}'`;
  assert.ok(line.length > 997 && line.length <= 1000);
  const started = performance.now();
  assert.equal(check(line).answer, 'cannot-tell');
  assert.ok(performance.now() - started < 10_000);
});
