import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeCommand } from '../../src/safety/judge-command.js';

const word = (text, at = 0, more = {}) => ({ text, quoted: false, pattern: 'none', at, ...more });
const neverCalled = () => assert.fail('nothing should be read again');
const judge = (...texts) => judgeCommand(texts.map((text) => word(text)), { readAgain: neverCalled });

test('refuses rm', () => {
  assert.deepEqual(judge('rm', 'song.mp3'),
    { answer: 'destroys', reason: 'deletes', piece: 'rm', command: 'rm' });
});

const destroys = (reason, piece, command) => ({ answer: 'destroys', reason, piece, command });
const asks = (reason, piece, command) => ({ answer: 'cannot-tell', reason, piece, command });
const harmless = { answer: 'harmless', reason: '', piece: '', command: '' };
const judgeLine = (line) => judge(...line.split(' '));

for (const [line, reason, piece] of [
  ['rmdir a', 'deletes', 'rmdir'],
  ['unlink a', 'deletes', 'unlink'],
  ['shred a', 'deletes', 'shred'],
  ['cp a b', 'overwrites', 'cp'],
  ['mv a b', 'overwrites', 'mv'],
  ['truncate -s 0 a', 'overwrites', 'truncate'],
  ['/bin/rm a', 'deletes', '/bin/rm'],
  ['RM a', 'deletes', 'RM'],
  ['dd if=a of=b', 'overwrites', 'dd'],
  ['tee a', 'overwrites', 'tee'],
  ['tee a -a', 'overwrites', 'tee'],
  ['tee -- -a', 'overwrites', 'tee'],
  ['ln -sf a b', 'overwrites', '-sf'],
  ['ln --force a b', 'overwrites', '--force'],
  ['find . -delete', 'deletes', '-delete'],
  ['find . -fprint a', 'overwrites', '-fprint'],
  ['find . -fprint0 a', 'overwrites', '-fprint0'],
  ['find . -fprintf a b', 'overwrites', '-fprintf'],
  ['find . -fls a', 'overwrites', '-fls'],
  ['sed -i.bak p a', 'overwrites', '-i.bak'],
  ['sed -ni p a', 'overwrites', '-ni'],
  ['sed -I x a', 'overwrites', '-I'],
  ['sed --in-place=.bak p a', 'overwrites', '--in-place=.bak'],
  ['sed --in-place p a', 'overwrites', '--in-place'],
  ['sort -okeep.txt a', 'overwrites', '-okeep.txt'],
  ['sort a -o b', 'overwrites', '-o'],
  ['sort -ro b a', 'overwrites', '-ro'],
  ['sort --outpu=b a', 'overwrites', '--outpu=b'],
  ['uniq a b', 'overwrites', 'uniq'],
  ['uniq -f 1 a b', 'overwrites', 'uniq'],
  ['uniq a -c', 'overwrites', 'uniq'],
  ['uniq -cs 1 a b', 'overwrites', 'uniq'],
  ['uniq - b', 'overwrites', 'uniq'],
]) {
  test(`refuses: ${line}`, () => {
    assert.deepEqual(judgeLine(line), destroys(reason, piece, line.split(' ')[0]));
  });
}

for (const line of ['dd if=a', 'tee -a a', 'tee --append a', 'tee -ia a', 'tee', 'sed -es/i/x/ a', 'ln -s a b', 'ln -- -f a']) {
  test(`asks: ${line}`, () => {
    const [name] = line.split(' ');
    assert.deepEqual(judgeLine(line), asks('unknown-command', name, name));
  });
}

const hiders = ['sudo', 'doas', 'command', 'builtin', 'exec', 'env', 'nohup', 'nice', 'time', 'xargs',
  'noglob', 'nocorrect', 'repeat', 'coproc', 'function'];
const hidingLines = [
  ...hiders.map((name) => `${name} rm a`),
  ...['-exec', '-execdir', '-ok', '-okdir'].map((option) => `find . ${option} rm a`),
  '/usr/bin/SUDO rm a',
  'sudo -u bob rm a',
];

for (const line of hidingLines) {
  test(`refuses a command behind another: ${line}`, () => {
    assert.deepEqual(judgeLine(line), destroys('deletes', 'rm', 'rm'));
  });
}

test('asks about sudo with something unknown behind it', () => {
  assert.deepEqual(judge('sudo', 'ls'), asks('unknown-command', 'sudo', 'sudo'));
});

test('answers at once when many commands hide behind each other', { timeout: 1000 }, () => {
  assert.equal(judge(...Array(40).fill('sudo'), 'ls').answer, 'cannot-tell');
  assert.equal(judge(...Array(40).fill('sudo'), 'rm', 'a').answer, 'destroys');
});

// A stand-in for reading a line again: it notes what it was given.
function judgeWithReader(line, answers = {}) {
  const read = [];
  const readAgain = (text) => {
    read.push(text);
    return answers[text] ?? harmless;
  };
  const result = judgeCommand(line.map((text) => word(text)), { readAgain });
  return { result, read };
}
const removal = destroys('deletes', 'rm', 'rm');
const unfinished = { answer: 'not-finished', reason: 'open-quote', piece: "'", command: '' };

for (const shell of ['sh', 'bash', 'zsh', 'dash', 'ksh', 'eval', '/bin/BASH']) {
  test(`reads again what is handed to ${shell}`, () => {
    const { result, read } = judgeWithReader([shell, 'rm a'], { 'rm a': removal });
    assert.deepEqual(result, removal);
    assert.deepEqual(read, ['rm a']);
  });
}

test('reads each word after bash and gives back the delete unchanged', () => {
  const { result, read } = judgeWithReader(['bash', '-c', 'rm a'], { 'rm a': removal });
  assert.equal(result, removal);
  assert.deepEqual(read, ['-c', 'rm a']);
});

test('also reads the words of eval joined together', () => {
  const { result, read } = judgeWithReader(['eval', 'r', 'm'], { 'r m': removal });
  assert.equal(result, removal);
  assert.deepEqual(read, ['r', 'm', 'r m']);
});

test('does not join the words for bash', () => {
  assert.deepEqual(judgeWithReader(['bash', 'r', 'm']).read, ['r', 'm']);
});

test('refuses text handed to a shell behind another command', () => {
  assert.equal(judgeWithReader(['sudo', 'bash', '-c', 'rm a'], { 'rm a': removal }).result, removal);
  assert.equal(judgeWithReader(['find', '.', '-exec', 'sh', '-c', 'rm a'], { 'rm a': removal }).result, removal);
  assert.equal(judgeWithReader(['sudo', 'eval', 'r', 'm'], { 'r m': removal }).result, removal);
});

test('asks when the text handed over is not finished', () => {
  const { result } = judgeWithReader(['bash', '-c', "'"], { "'": unfinished });
  assert.deepEqual(result, asks('symbol', "'", 'bash'));
});

test('refuses a delete even after unfinished text', () => {
  const { result } = judgeWithReader(['bash', "'", 'rm a'], { "'": unfinished, 'rm a': removal });
  assert.equal(result, removal);
});

test('asks about a shell that is given nothing destroying', () => {
  assert.deepEqual(judgeWithReader(['/bin/BASH', '-c', 'ls']).result,
    asks('unknown-command', '/bin/BASH', '/bin/BASH'));
});

// Harmless lines, row by row of the spec's table, each using all of its options.
for (const line of [
  'pwd', 'whoami', 'clear', 'history', 'history 5', 'exit', 'exit 1',
  'cd', 'cd Music', 'cd -', 'cd ~/Music',
  'ls -1 -a -A -l -h -F -R -r -S -t -d -p -i -s a b', 'ls -la Music',
  'cat -n -b -e -s -t -v a b', 'cat -',
  'head -5 a b', 'head -n 5 -c 5 a', 'head -n5 a',
  'tail -5 -f a b', 'tail -n 5 -c5 a', 'tail -f a',
  'wc -l -w -c -m a b',
  'grep -i -n -v -r -R -c -l -L -w -x -o -h -H -E -F -s -q text a b',
  'grep -e a -A 1 -B 2 -C 3 -m 4 b c', 'grep -rn hello .', 'grep -rnA 2 hello .',
  'cut -s -d , -f 1 -c 2 a b', 'cut -d, -f1 a',
  'du -h -s -a -k -c -d 1 a b', 'df -h -k a b', 'mkdir -p -v a b', 'touch a b',
  'echo', 'echo -X --y', 'echo -- a',
  'file -b a b', 'diff -u -r -q -i -w -b -y a b',
  'sort -r -n -u -f -b -h -k 1 -t , a b', 'sort -to a', 'sort -- -o', 'sort -- --outpu',
  'uniq', 'uniq -c -d -u -i -f 1 -s 2 a', 'uniq -f 1 a', 'uniq -c a', 'uniq -- a', 'uniq -- -x',
  'find', 'find a b -print -empty -not', 'find . -name a -iname b -path c -ipath d -type f',
  'find . -size 1 -maxdepth 2 -mindepth 1 -mtime 7 -mmin 5 -newer a',
  'date', 'date -u +%Y', 'date +%Y', 'cal', 'cal 7 2026', 'uname -a -s -r -m -n -v -p',
  'which -a ls cat', 'ps -e -f -a -A -x', 'ps aux', 'ls -- -X',
]) {
  test(`harmless: ${line}`, () => {
    assert.deepEqual(judgeLine(line), harmless);
  });
}

// One unknown option for each row, and one word too many where the row has a limit.
for (const [line, piece] of [
  ['pwd -L', '-L'], ['whoami -a', '-a'], ['clear -x', '-x'], ['history -c', '-c'], ['exit -a', '-a'],
  ['cd -P', '-P'], ['ls -X', '-X'], ['ls -lX', '-lX'], ['ls --color', '--color'], ['cat -A', '-A'],
  ['head -q', '-q'], ['tail -F', '-F'], ['wc -L', '-L'], ['grep -P a', '-P'], ['cut -z', '-z'],
  ['du -x', '-x'], ['df -i', '-i'], ['mkdir -m', '-m'], ['touch -a', '-a'], ['file -C', '-C'],
  ['diff -N a b', '-N'], ['sort -m a', '-m'], ['uniq -w a', '-w'], ['find . -nameX', '-nameX'],
  ['find . -exec ls', '-exec'], ['date -s', '-s'], ['cal -y', '-y'], ['uname -o', '-o'],
  ['which -s ls', '-s'], ['ps -u', '-u'], ['cd --', '--'], ['date --', '--'],
  ['pwd x', 'x'], ['whoami x', 'x'], ['clear x', 'x'], ['cd a b', 'b'], ['history x', 'x'],
  ['history 1 2', '2'], ['exit 1 2', '2'], ['find -name a b', 'b'],
  ['find . -print b', 'b'], ['date 0101', '0101'], ['date +%Y +%m', '+%m'], ['cal x', 'x'],
  ['uname x', 'x'], ['ps ax', 'ax'], ['ps aux aux', 'aux'],
  // A value that starts with "-", or is missing.
  ['find . -mtime -7', '-7'], ['cut -d', '-d'], ['head -n -5', '-5'], ['head -n-5', '-n-5'],
  ['grep -e -x a', '-x'], ['sort -k', '-k'],
]) {
  test(`asks about an option or word: ${line}`, () => {
    assert.deepEqual(judgeLine(line), asks('unknown-option', piece, line.split(' ')[0]));
  });
}

for (const line of ['python game.py', './ls', 'LS', '/bin/ls', 'man rm', 'constructor', 'toString']) {
  test(`asks about an unknown command: ${line}`, () => {
    const [name] = line.split(' ');
    assert.deepEqual(judgeLine(line), asks('unknown-command', name, name));
  });
}

// A line in which every word holding * or ? is marked as a file pattern, as the reader would.
function judgePattern(line) {
  const words = line.split(' ').map((text) => {
    const at = text.search(/[*?]/);
    return word(text, 0, { pattern: at < 0 ? 'none' : at === 0 ? 'start' : 'later' });
  });
  return judgeCommand(words, { readAgain: neverCalled });
}

for (const line of ['ls *', 'sort ./*', 'sort notes*', 'sort -- *', 'file -- *', 'diff -- * b',
  'cat *.txt', 'grep a* *', 'cd *', 'echo *', 'find ./a* -print']) {
  test(`harmless with a pattern: ${line}`, () => {
    assert.deepEqual(judgePattern(line), harmless);
  });
}

for (const [line, piece] of [
  ['sort *', '*'], ['sort *.txt', '*.txt'], ['file *', '*'], ['diff *', '*'], ['find *', '*'],
  ['uniq *.txt', '*.txt'], ['uniq a*', 'a*'], ['uniq -- *', '*'], ['which l*', 'l*'], ['pwd x*', 'x*'],
  ['find . -name *.txt', '*.txt'], ['cut -d * a', '*'], ['grep -e a* b', 'a*'], ['cut -d* a', '-d*'],
  ['l*', 'l*'], ['l* a', 'l*'],
]) {
  test(`cannot tell what a pattern becomes: ${line}`, () => {
    assert.deepEqual(judgePattern(line), asks('pattern', piece, line.split(' ')[0]));
  });
}

test('still refuses a second name after a pattern', () => {
  assert.deepEqual(judgePattern('uniq *.txt b'), destroys('overwrites', 'uniq', 'uniq'));
});

// A "--" straight after an option that takes a value is that value, so options go on.
for (const [line, piece] of [
  ['sort -t -- -o keep.txt a', '-o'],
  ['sort -k -- -o keep.txt a', '-o'],
  ['sed -e -- -i a', '-i'],
  ['sort -rt -- -o keep.txt a', '-o'],
  ['sort -k -o b', '-o'],
]) {
  test(`refuses: ${line}`, () => {
    assert.deepEqual(judgeLine(line), destroys('overwrites', piece, line.split(' ')[0]));
  });
}

test('refuses a command behind a lone dash', () => {
  assert.deepEqual(judgeLine('- rm keep.txt'), destroys('deletes', 'rm', 'rm'));
});

for (const text of ['rm keep.txt', '-Srm keep.txt', '-iSrm keep.txt', '-Srm', '--split-string=rm keep.txt']) {
  test(`refuses a delete in the text env splits: ${text}`, () => {
    const handed = text.replace(/^(-i?S|--split-string=)/, '');
    const { result } = judgeWithReader(['env', '-S', text], { [handed]: removal });
    assert.equal(result, removal);
  });
}

test('asks about env with something harmless behind it', () => {
  assert.deepEqual(judge('env', 'ls'), asks('unknown-command', 'env', 'env'));
});

for (const [line, piece] of [
  ['ln --forc a b', '--forc'], ['ln --f a b', '--f'],
  ['sed --in-pl=.bak p a', '--in-pl=.bak'], ['sed --in-pl p a', '--in-pl'], ['sed --i p a', '--i'],
]) {
  test(`refuses a long option cut short: ${line}`, () => {
    assert.deepEqual(judgeLine(line), destroys('overwrites', piece, line.split(' ')[0]));
  });
}
