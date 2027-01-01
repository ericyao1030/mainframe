import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { readLine } from '../../src/safety/read-line.js';

const word = (text, at, more = {}) => ({ text, quoted: false, pattern: 'none', at, ...more });
const textsOf = (line) => readLine(line).commands.map(({ words }) => words.map(({ text }) => text));
const NOTHING = { problem: null, commands: [], overwrites: [], symbols: [], appends: [] };

test('cuts a line at spaces', () => {
  assert.deepEqual(readLine('ls -la Music'), {
    problem: null, overwrites: [], symbols: [], appends: [],
    commands: [{ at: 0, words: [word('ls', 0), word('-la', 3), word('Music', 7)] }],
  });
});

test('removes quotes from names', () => {
  for (const line of ["r''m a", '\\rm a', '"rm" a']) assert.deepEqual(textsOf(line), [['rm', 'a']]);
  assert.deepEqual(textsOf('cat My\\ Song.txt'), [['cat', 'My Song.txt']]);
});

test('marks a word quoted when a quote or \\ was used', () => {
  assert.deepEqual(readLine("\\ls 'a' b").commands[0].words, [
    word('ls', 0, { quoted: true }), word('a', 4, { quoted: true }), word('b', 8),
  ]);
});

test('finds no command in an empty line', () => {
  assert.deepEqual(readLine(''), NOTHING);
  assert.deepEqual(readLine('   '), NOTHING);
});

test('notes nothing inside single quotes', () => {
  assert.deepEqual(readLine("echo '$ * ; >'").symbols, []);
  assert.deepEqual(textsOf("echo '$ * ; >'"), [['echo', '$ * ; >']]);
});

test('notes $ ` ! and \\ inside double quotes, but not *', () => {
  // The ` comes last, so that no command is read after it.
  assert.deepEqual(readLine('echo "$!\\a*`"').symbols, [
    { piece: '$', at: 6 }, { piece: '!', at: 7 }, { piece: '\\', at: 8 }, { piece: '`', at: 11 },
  ]);
  assert.deepEqual(textsOf('echo "\\"a\\\\ \\b"'), [['echo', '"a\\ \\b']]);
});

const piecesOf = (notes) => notes.map(({ piece }) => piece);

test('allows letters in any language', () => {
  for (const line of ['echo é', 'echo e\u0301', 'echo 日本', 'a._-/,:+@%9']) {
    assert.deepEqual(readLine(line).symbols, [], line);
  }
});

test('notes every other character', () => {
  for (const char of ['$', '`', '!', '&', '#', '^', '(', ')', '{', '}', '[', ']', '\u00a0', '😀']) {
    const { problem, symbols } = readLine(`echo ${char}`);
    assert.ok(problem || symbols.length, char);
  }
  assert.deepEqual(readLine('echo a[').symbols, [{ piece: '[', at: 6 }]);
  assert.deepEqual(readLine('echo 😀').symbols, [{ piece: '😀', at: 5 }]);
});

test('limits = and ~', () => {
  for (const line of ['echo a=b', 'cd ~', 'cd ~/Music']) assert.deepEqual(readLine(line).symbols, [], line);
  for (const [line, piece] of [
    ['=rm a', '='], ['echo =a', '='], ['a.b=c', '='], ['echo ~bob', '~'], ['echo a~', '~'],
    ['echo ~""', '~'], ['echo ""~', '~'],
  ]) assert.deepEqual(piecesOf(readLine(line).symbols), [piece], line);
});

test('marks patterns', () => {
  const patternOf = (text) => readLine(`ls ${text}`).commands[0].words[1].pattern;
  for (const text of ['*', '""*', '?a*']) assert.equal(patternOf(text), 'start', text);
  for (const text of ['notes*', './?']) assert.equal(patternOf(text), 'later', text);
  for (const text of ['"*"', '\\*']) assert.equal(patternOf(text), 'none', text);
});

test('joins commands without noting anything', () => {
  for (const line of ['ls | wc -l', 'a || b', 'a && b', 'a; b', 'a;', 'ls|wc']) {
    assert.deepEqual(readLine(line).symbols, [], line);
  }
  assert.deepEqual(textsOf('ls|wc -l'), [['ls'], ['wc', '-l']]);
  assert.deepEqual(textsOf('a || b && c; d'), [['a'], ['b'], ['c'], ['d']]);
});

test('notes an operator with no command on one side', () => {
  for (const [line, piece, at] of [['; ls', ';', 0], ['ls ; ; ls', ';', 5], ['ls | ; ls', ';', 5]]) {
    assert.deepEqual(readLine(line).symbols, [{ piece, at }], line);
  }
});

test('notes |&, & and ;; and starts a new command after them', () => {
  for (const piece of ['|&', '&', ';;']) {
    const line = `ls ${piece} rm a`;
    assert.deepEqual(readLine(line).symbols, [{ piece, at: 3 }], piece);
    assert.deepEqual(textsOf(line), [['ls'], ['rm', 'a']], piece);
  }
});

// One row for each way of writing a redirect in the spec's "Redirects" table.
for (const [list, line, piece, at] of [
  ['overwrites', 'ls > a', '>', 3],
  ['overwrites', 'ls >| a', '>|', 3],
  ['overwrites', 'ls >! a', '>!', 3],
  ['overwrites', 'ls &> a', '&>', 3],
  ['overwrites', 'ls 2> a', '2>', 3],
  ['overwrites', 'ls >& a', '>&', 3],
  ['symbols', 'ls 2>&1', '2>&1', 3],
  ['symbols', 'ls >&2', '>&2', 3],
  ['symbols', 'ls >&-', '>&-', 3],
  ['symbols', 'ls 2>> a', '2>>', 3],
  ['symbols', 'ls &>> a', '&>>', 3],
  ['symbols', 'ls >>| a', '>>|', 3],
  ['symbols', 'ls >>! a', '>>!', 3],
  ['symbols', 'ls <> a', '<>', 3],
  ['symbols', 'ls < a', '<', 3],
  ['symbols', 'ls <<< a', '<<<', 3],
]) {
  test(`puts ${piece} in ${list}`, () => {
    const reading = readLine(line);
    assert.deepEqual(reading[list], [{ piece, at }]);
    assert.deepEqual([...reading.overwrites, ...reading.symbols, ...reading.appends].length, 1);
    assert.deepEqual(textsOf(line), [['ls']]);
  });
}

test('finds the command after a file name', () => {
  assert.deepEqual(textsOf('>> log.txt rm keep.txt'), [['rm', 'keep.txt']]);
});

test('hands over the file name after >>', () => {
  const { appends, symbols, commands } = readLine('echo hi >> notes.txt');
  assert.deepEqual(appends, [word('notes.txt', 11)]);
  assert.deepEqual(symbols, []);
  assert.equal(commands[0].words.length, 2);
});

test('takes a file number only when it is the whole word', () => {
  assert.deepEqual(readLine('echo a>b').overwrites, [{ piece: '>', at: 6 }]);
  assert.deepEqual(textsOf('echo a2>>b'), [['echo', 'a2']]);
  assert.deepEqual(readLine('echo a2>>b').appends, [word('b', 9)]);
  assert.deepEqual(readLine('echo 2>>b').symbols, [{ piece: '2>>', at: 5 }]);
  assert.deepEqual(textsOf('echo "2">b'), [['echo', '2']]);
});

test('reads >& before a name as an overwrite', () => {
  for (const line of ['echo hi >&keep.txt', 'echo hi >&2keep']) {
    assert.deepEqual(readLine(line).overwrites, [{ piece: '>&', at: 8 }], line);
  }
});

test('notes >> before a pattern or before no file name', () => {
  for (const [line, at] of [['echo hi >> *.txt', 8], ['ls >> ; ls', 3], ['ls >> > a', 3]]) {
    assert.deepEqual(readLine(line).symbols, [{ piece: '>>', at }], line);
  }
});

for (const [line, command] of [
  ['X=1 rm a', ['rm', 'a']],
  ['a[0]+=1 Y= rm a', ['rm', 'a']],
  ['{ rm a; }', ['rm', 'a']],
  ['for f in *; do rm "$f"; done', ['rm', '$f']],
  ['if rm a; then ls; fi', ['rm', 'a']],
  ['if ls; then rm a; fi', ['rm', 'a']],
  ['if ls; then ls; else rm a; fi', ['rm', 'a']],
  ['if ls; then ls; elif rm a; then ls; fi', ['rm', 'a']],
  ['while rm a; do ls; done', ['rm', 'a']],
  ['until rm a; do ls; done', ['rm', 'a']],
  ['echo $(rm a)', ['rm', 'a']],
  ['echo `rm a`', ['rm', 'a']],
  ['(rm a)', ['rm', 'a']],
  ['(ls) rm a', ['rm', 'a']],
  ['cat <(rm a)', ['rm', 'a']],
  ['cat >(rm a)', ['rm', 'a']],
  ['! rm a', ['rm', 'a']],
  ['ls & rm a', ['rm', 'a']],
  ['ls |& rm a', ['rm', 'a']],
  ['ls ;; rm a', ['rm', 'a']],
]) {
  test(`finds the command in ${line}`, () => {
    assert.ok(textsOf(line).some((texts) => texts.join(' ') === command.join(' ')), JSON.stringify(textsOf(line)));
    assert.ok(readLine(line).symbols.length);
  });
}

test('notes a shell word or a setting once', () => {
  assert.deepEqual(readLine('! rm a').symbols, [{ piece: '!', at: 0 }]);
  assert.deepEqual(piecesOf(readLine('{ rm a; }').symbols), ['{', '}']);
  assert.deepEqual(readLine('do ls').symbols, [{ piece: 'do', at: 0 }]);
  assert.deepEqual(readLine('X=1 rm a').symbols, [{ piece: '=', at: 1 }]);
});

test('leaves shell words alone where no command can start', () => {
  assert.deepEqual(readLine('echo do rm'), {
    ...NOTHING, commands: [{ at: 0, words: [word('echo', 0), word('do', 5), word('rm', 8)] }],
  });
  assert.deepEqual(textsOf('"do" rm'), [['do', 'rm']]);
  assert.deepEqual(textsOf('"X"=1 rm'), [['X=1', 'rm']]);
  assert.deepEqual(textsOf('find . -exec rm {} +'), [['find', '.', '-exec', 'rm', '{}', '+']]);
});

test('finds a command inside double quotes', () => {
  const { commands } = readLine('echo "hi $(rm keep.txt)"');
  assert.deepEqual(commands[1], { at: 5, words: [word('rm', 5), word('keep.txt', 5)] });
});

test('finds a command after a backtick inside double quotes', () => {
  assert.deepEqual(textsOf('echo "`rm a`"'), [['echo', '`rm a`'], ['rm', 'a']]);
});

test('gives everything found inside quotes the position of the quote', () => {
  const { overwrites, symbols, appends } = readLine('echo "$(ls > a >> b $x)"');
  assert.deepEqual(overwrites, [{ piece: '>', at: 5 }]);
  assert.deepEqual(appends, [word('b', 5)]);
  assert.ok(symbols.some(({ piece, at }) => piece === ')' && at === 5));
});

test('reads again after every $( in the quotes', () => {
  assert.ok(textsOf('echo "$(ls) it\'s $(rm a)"').some((texts) => texts.join(' ') === 'rm a'));
});

const finds = (line, command) => textsOf(line).some((texts) => texts.join(' ') === command);

// A delete that can be seen must reach the judge, however unfinished the text around it looks.
for (const line of [
  'echo "$(rm keep.txt) isn\'t"',
  'echo "$(rm keep.txt) for sure"',
  'echo "$(rm keep.txt) (note"',
  'echo "$(rm keep.txt)',
  'echo "$(cat "a.txt"; rm keep.txt)"',
  'echo "`rm keep.txt` isn\'t"',
]) {
  test(`still finds rm in ${line}`, () => {
    assert.ok(finds(line, 'rm keep.txt'), JSON.stringify(textsOf(line)));
  });
}

// A ) or ` that belongs to something else must not end the reading early.
for (const [line, command] of [
  ['echo "$(echo $(date) "x"; rm a)"', 'rm a'],
  ['echo "$(cat $(ls) "a.txt"; mv a b)"', 'mv a b'],
  [`echo "it's $(ls a; ls ')' "q r"; rm k; echo a a) y"`, 'rm k'],
  [`echo "x $(cat "q r") y" "it's $(ls "x $(ls b.txt 's') y"; cat ; rm k) y"`, 'rm k'],
  ['echo "`cat "a.txt"; rm keep.txt`"', 'rm keep.txt'],
  ['echo "$(case x in x) echo "q"; rm a;; esac)"', 'rm a'],
  ['echo "$(echo ${x%)} "a b"; rm keep.txt)"', 'rm keep.txt'],
  ['echo "a \\` b `cat "a"; rm k`"', 'rm k'],
]) {
  test(`reads on past the quote in ${line}`, () => {
    assert.ok(finds(line, command), JSON.stringify(textsOf(line)));
  });
}

test('stops where $( or ` is closed inside the quotes', () => {
  for (const line of ['echo "$(date)" "; rm"', 'echo "`date`" "; rm"']) {
    assert.ok(!finds(line, 'rm'), line);
  }
});

test('still reads after an escaped ` inside double quotes', () => {
  assert.ok(finds('echo "`echo \\`rm a\\``"', 'rm a`'));
});

test('finds the command after zsh\'s always {', () => {
  for (const line of ['{ ls; } always { rm keep.txt; }', '{ ls } always { rm keep.txt; }']) {
    assert.ok(finds(line, 'rm keep.txt'), JSON.stringify(textsOf(line)));
  }
});

test('keeps what is found inside quotes once', () => {
  const reading = readLine('echo "$(rm a > b $x)" "$(rm a > b $x)"');
  assert.equal(textsOf('echo "$(rm a > b $x)" "$(rm a > b $x)"').filter((texts) => texts[0] === 'rm').length, 1);
  assert.deepEqual(reading.overwrites, [{ piece: '>', at: 5 }]);
});

test('keeps an overwrite found in unfinished text in quotes', () => {
  assert.deepEqual(readLine('echo "$(ls > keep.txt) if"').overwrites, [{ piece: '>', at: 5 }]);
});

test('gives what it found along with the problem', () => {
  const reading = readLine('ls > a >> b; rm c |');
  assert.deepEqual(reading.problem, { reason: 'ends-early', piece: '|' });
  assert.deepEqual(textsOf('ls > a >> b; rm c |'), [['ls'], ['rm', 'c']]);
  assert.deepEqual(reading.overwrites, [{ piece: '>', at: 3 }]);
  assert.deepEqual(reading.appends, [word('b', 10)]);
  assert.deepEqual(reading.symbols, []);
});

test('gives nothing for a line with a hidden character', () => {
  assert.deepEqual(readLine('rm a\nls'), { ...NOTHING, problem: { reason: 'control-character', piece: '\n' } });
});

test('refuses a line of more than 1000 characters', () => {
  assert.equal(readLine(`rm ${'a'.repeat(997)}`).problem, null);
  assert.deepEqual(readLine(`rm ${'a'.repeat(998)}`), { ...NOTHING, problem: { reason: 'too-long', piece: '' } });
});

// The check runs when Enter is pressed, so the worst line allowed must not freeze the app.
const fill = (unit, length = 1000) => unit.repeat(length).slice(0, length);
for (const [name, line] of [
  ['backticks inside double quotes', `"${fill('`', 998)}"`],
  ['backticks and quotes', fill('"`')],
  ['$( and a quote', fill('$("', 999)],
  ['$( in many quotes', `${fill('"$(', 999)}"`],
  ['$( in many quotes after eval', `eval ${fill('"$(', 994)}"`],
  ['shell words inside many quotes', fill('"$(! ')],
  ['commands inside many quotes', fill('"$(";a ')],
]) {
  test(`reads a long line of ${name} quickly`, () => {
    assert.ok(line.length <= 1000);
    const start = performance.now();
    assert.notEqual(readLine(line).problem?.reason, 'too-long');
    assert.ok(performance.now() - start < 700, `${performance.now() - start} ms`);
  });
}

for (const [line, reason, piece] of [
  ["echo don't stop", 'open-quote', "'"],
  ['echo "hi', 'open-quote', '"'],
  ['echo "say \\"hi', 'open-quote', '"'],
  ['echo "hi\\', 'open-quote', '"'],
  ["for f in *; do echo 'x", 'open-quote', "'"],
  ['echo "$(echo "it\'s")"', 'open-quote', "'"],
  ['ls \\', 'ends-early', '\\'],
  ['ls |', 'ends-early', '|'],
  ['ls |&', 'ends-early', '|&'],
  ['ls &&  ', 'ends-early', '&&'],
  ['ls ||', 'ends-early', '||'],
  ['ls >', 'ends-early', '>'],
  ['ls >>', 'ends-early', '>>'],
  ['ls <', 'ends-early', '<'],
  ['ls 2>', 'ends-early', '2>'],
  ['for f in *; do', 'open-block', 'for'],
  ['if ls; then ls', 'open-block', 'if'],
  ['case x in', 'open-block', 'case'],
  ['select x in a', 'open-block', 'select'],
  ['until ls', 'open-block', 'until'],
  ['{ ls', 'open-block', '{'],
  ['echo (', 'open-block', '('],
  ['echo $(', 'open-block', '('],
  ['cat <(ls', 'open-block', '('],
  ['for a in x; do ls; done; while ls; do ls', 'open-block', 'while'],
  ['{ ls; if a', 'open-block', '{'],
  ['cat <<END', 'text-block', '<<'],
  ['cat <<-END', 'text-block', '<<'],
  ['ls\nrm a', 'control-character', '\n'],
  ['ls\trm', 'control-character', '\t'],
  ['ls \u0000', 'control-character', '\u0000'],
  ["echo 'a\tb'", 'control-character', '\t'],
  ["echo '\n", 'control-character', '\n'],
  ['if a <<x', 'open-block', 'if'],
]) {
  test(`is not finished: ${JSON.stringify(line)}`, () => {
    assert.deepEqual(readLine(line).problem, { reason, piece });
  });
}

test('is finished when every opener has its closer', () => {
  for (const line of [
    'echo done for', 'for f in *; do ls; done', 'if a; then b; fi', 'case x in a) ls;; esac',
    '{ ls; }', '(ls)', 'echo `ls', 'echo ${x', 'ls;', 'ls &', 'ls 2>&1', 'echo "a" "{" \'(\'',
  ]) assert.equal(readLine(line).problem, null, line);
});
