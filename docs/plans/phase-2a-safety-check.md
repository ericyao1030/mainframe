# Phase 2a plan: the safety check

> **STOP. The lab test is not done.** On 30 December 2026 every result in
> `docs/lab-test.md` still said "not checked". The owner's one-time exception covers
> the spec and this plan only. **Do step 0 before building any code.** The owner
> has since said yes to building phase 2a. See step 0.

> **For Claude sessions running this plan:** use
> `superpowers:subagent-driven-development`, with the changes under "How to run this
> plan". Steps use checkboxes (`- [ ]`) so progress can be seen.

**Goal:** a part that takes one typed line and says whether it is harmless, deletes
or overwrites, cannot be judged, or is not finished.

**How it is built:** a reader cuts the line into commands and words. A judge compares
each command with two tables. A third file combines them and picks the most serious
answer. A fourth turns that into words. All of it only thinks. It never runs a line or
looks at a file.

**Made with:** plain JavaScript, Node's own test runner, `c8` and ESLint. Nothing new
is installed.

**Spec:** `docs/specs/phase-2a-safety-check.md`. Read it with this plan. It holds the
tables, messages and lists, which are not copied here. This plan says what to do and
in which order.

**Status:** approved by the owner when committed.

## Step 0: ask the owner before building any code

- [x] Read the results tables in `docs/lab-test.md`.
  - **Still "not checked":** the lab test is not done. Tell the owner, and ask: "The
    lab test is not done. May I build phase 2a anyway?" Wait for a yes. Reading and
    running the existing tests is fine meanwhile. Writing code is not.
  - **A lab computer failed:** follow "What changes if a lab computer fails" in the
    spec, and ask the owner before going on.
  - **Everything passed and the owner approved it:** go on.
- [x] Write the owner's answer and its date here: on 30 December 2026 every result
  still said "not checked". Asked "May I build phase 2a, the safety check, anyway?",
  the owner answered "please." (yes).

A yes lets building start. It passes no lab check, and it does not change the roadmap
rule that phase 2 waits for the lab test.

## Where to work

- Worktree `.claude/worktrees/cautious-terminal-spec`, branch
  `worktree-cautious-terminal-spec`. All paths start from that folder. Never edit
  `main`.
- **Never push, tag or merge.** Only the owner does.

## Rules for every task

- **Test first.** Write one small test, run it, see it fail for the right reason, then
  write the simplest code that passes. Report the failing output. If code came before
  its test, delete it and start again.
- **Copy the spec exactly.** Its shapes, tables, messages and lists are decisions. If
  two parts disagree, or a listed line cannot get its listed answer, stop and ask the
  owner. Never change a listed answer to make a test pass.
- **100% coverage** of lines, branches, functions and statements, with nothing in
  `src/safety/` left out.
- **Never weaken, skip or delete a test** to make it pass. If one looks wrong, stop
  and ask.
- **Tests touch only temporary folders they made**, with `fs.mkdtemp` inside
  `os.tmpdir()`, and remove them afterwards. Only T6 needs any.
- **Real shells run only in T6**, and only lines the check has just called harmless,
  plus the one deliberate damage test. Never try a listed destroying line by hand.
- `src/safety/` imports only its own files. No files, shell, Electron, time or
  randomness.
- **No new dependency.** Do not change `package.json`, `.c8rc.json`,
  `eslint.config.js`, `.github/`, `linux/`, `test-packed/` or anything of phase 1's in
  `src/` and `test/`.
- Never open the app: no `npm start`, no `electron .`.
- Small functions, names that say what they mean, ES modules. Comments say why.

## Inputs most likely to catch us out

The spec only hints at these. Each has a named test in the task shown.

1. An accented letter typed as two parts (`e` plus a mark), as Mac file names often
   are. It must be harmless, like `é` (T1).
2. `echo "say \"hi`, where `\"` does not close the quote. It is not finished (T1).
3. A file name typed before the command, as in `>> log.txt rm keep.txt`. The `rm` must
   still be found (T1).
4. A command named after something built into JavaScript, such as `constructor`. It
   must be an unknown command, not a crash (T2).
5. Many commands hiding behind each other, such as `sudo` typed 40 times. The answer
   must come at once, not freeze the app (T2).

## What was settled while planning

The existing tests, coverage and lint all pass. The trials below ran on 30 December
2026, in temporary folders on the owner's Apple-chip Mac. The changed names and the
listed options were tried in both `zsh` and `bash`, the rest in `zsh`. **Nothing was
tried on Linux.**

| Question | Answer |
|---|---|
| Can a line the spec called harmless overwrite a file? | **Yes, one.** `uniq a.txt -c` replaced a file named `-c` on a Mac. `tee keep.txt -a` replaced `keep.txt` too. The owner chose to refuse both |
| Do quotes hide a changed name? | **No.** `"ls"` and `\ls` ran the changed `ls`. The owner chose to check every command's first word, quoted or not |
| Can the word after `>>` change meaning? | **Yes, in `zsh`.** The reader had no way to pass it on, so the owner approved the `appends` list |
| Does any other listed option do harm? | **None did on this Mac.** Each was run at least once, except `tail -f`, which never ends. No existing file changed. T6 repeats this on both systems |
| Does `sort *` do damage in the full test folder? | **No.** The files `-delete` and `-C` make `sort` stop with an error first. The damage test needs its own smaller folder (T6) |

The spec has been corrected for the first three rows.

### Choices made in this plan (builder's call)

Approved by approving this plan.

- **`piece` is the word after its quotes are removed.** For an option it is the whole
  word, such as `-sf`. For a pattern it is the whole word, such as `*.txt`.
- **When a command destroys because of an option, `piece` is that option**, so the
  message reads "-delete deletes files." Otherwise it is the command, as with `rm`,
  `uniq`, `tee` and `dd`.
- **A word a harmless command does not accept**, such as the `x` in `pwd x`, has the
  reason `unknown-option`. A value that starts with `-`, or is missing, does too.
- **`>>` followed by a pattern or by no file name** is a `symbol`, with `>>` as its
  piece.
- **"One folder", "one name" and "one number" mean at most one.** `cd` alone is
  harmless.
- **An open quote is reported before other unfinished parts**, because it hides the
  rest of the line. A control character comes before even that. Otherwise the part
  furthest left is reported.
- **When two equally serious parts share a position**, the order is changed name,
  overwrite, symbol, command.
- **A backtick or `${` that is never closed is `cannot-tell`**, because the spec's
  "Unfinished lines" table does not list them. 2b's promise 3 covers the waiting shell.
- **`cd ..` is judged but not run in T6**, because it names a folder outside the
  temporary one.

### Added after the wave 1 review (owner, 30 December 2026)

The spec now holds these. They change T1, T2 and T3 before wave 1 is committed, and
T5.

- A delete or overwrite seen in text read again is refused, even if that text looks
  unfinished. `readLine` keeps what it found when there is a problem.
- A line over 1,000 characters is `not-finished`, reason `too-long`.
- A lone `-`, `env -S`, and shortened `--force` and `--in-place` are refused.
- T5: when reading text again, `destroys` beats `not-finished`. For the whole line,
  `not-finished` still wins.
- T5: within one check, remember the answer for each text read again, so that
  `sudo eval ` typed 20 times answers at once. Test that it does.
- T5: the tricky list now has 68 lines, not 61.

## Tasks and waves

| Task | Its one result | Needs | Files |
|---|---|---|---|
| T1 | A line cut into commands and words | Nothing | `src/safety/read-line.js`, `test/safety/read-line.test.js` |
| T2 | One command judged against the tables | Nothing | `src/safety/command-tables.js`, `src/safety/judge-command.js`, `test/safety/judge-command.test.js` |
| T3 | The words shown for each answer | Nothing | `src/safety/messages.js`, `test/safety/messages.test.js` |
| T4 | The architecture and roadmap match the spec | Nothing | `docs/architecture.md`, `docs/roadmap.md` |
| T5 | One answer for a whole line | T1, T2 | `src/safety/check-line.js`, `test/safety/tricky-lines.js`, `test/safety/check-line.test.js` |
| T6 | Proof that harmless lines do no harm in a real shell | T2, T5 | `test/safety/real-shells.test.js` |

```
T1 --+
     +--> T5 --> T6
T2 --+
T3, T4: nothing waits for them
```

| Wave | At the same time | Extra gate |
|---|---|---|
| 1 | T1, T2, T3, T4 | None |
| 2 | T5 | Every line in the spec's two lists is tested and has the answer shown there |
| 3 | T6 | The test was seen to notice real damage. **PAUSE:** the owner is asked to push, then both systems pass |

No two tasks in a wave change the same file. T1 and T2 agree through the word shape,
which both tasks state.

## How to run this plan

The main session hands out tasks, reads results, runs gates and commits. It does not
write the code.

1. Do step 0. Then run `npm ci`, `npm test` and `npm run lint`, to start from green.
2. Start every task in the wave together (`superpowers:dispatching-parallel-agents`).
   Give each subagent its task, "Rules for every task", "Choices made in this plan" and
   the spec's path.
3. **Subagents do not commit**, and do not run `npm test`, because it would see others'
   half-written files. They run their own test, coverage and lint. For T1:

   ```bash
   node --test test/safety/read-line.test.js
   node_modules/.bin/c8 --temp-directory="$(mktemp -d)" \
     --include=src/safety/read-line.js node --test test/safety/read-line.test.js
   node_modules/.bin/eslint src/safety/read-line.js test/safety/read-line.test.js
   ```

4. When all have finished, run the wave gate. Then commit each task separately with the
   message given, tick its boxes in the same commit, and start the next wave without
   asking.

**The gate for every wave**, run by the main session, in this order:

1. `npm test` and `npm run lint` succeed. The coverage table shows 100% in all four
   columns and lists every file in `src/safety/` made so far.
2. The extra gate from the table above.
3. `superpowers:requesting-code-review` on the wave. This replaces a separate review
   for each task. Fix real problems, each starting with a failing test, then rerun steps
   1 and 2.

If a gate fails, do not start the next wave. Find the cause with
`superpowers:systematic-debugging`, have a subagent fix it, and rerun the gate.

**Stop early only for:** step 0, a change to the spec or scope, a test that looks
wrong, a new dependency, a blocked permission, something that cannot be undone, or the
pause in wave 3.

---

## Wave 1

### Task T1: the reader

**Gives later tasks:** `readLine(line)`, which returns
`{ problem, commands, overwrites, symbols, appends }`.

- `problem`: `null` or `{ reason, piece }`. With a problem, the four lists are empty.
- `commands`: `[{ words, at }]`, in reading order, with no empty ones.
- A word: `{ text, quoted, pattern, at }`. `quoted` is also true when `\` was used.
  `pattern` is `'start'` if an unquoted `*` or `?` is the first character of `text`,
  `'later'` if one comes after that, otherwise `'none'`.
- `overwrites` and `symbols`: `[{ piece, at }]`. `appends`: a list of words.

**What stays in `words`:** only the command and its words. Left out are redirects,
their file names, a file number touching them (the `2` in `2>`), shell words before a
command (`if`, `do`, `{` and so on) and settings such as `X=1`. The last two are noted
as a `symbol` with the shell word or `=` as the piece.

**How to read redirects:** try the longest first, so `>>|` is never read as `>>`. The
piece is the whole redirect, such as `2>`, `&>` or `2>&1`. `>&` is `cannot-tell` only
before digits or `-`. Before anything else it overwrites. `>(` and `<(` are symbols
that start a command, not redirects.

- [x] **Step 1: words and quotes.** Write these, see them fail, then make each pass:

  ```js
  const word = (text, at, more = {}) => ({ text, quoted: false, pattern: 'none', at, ...more });
  const textsOf = (line) => readLine(line).commands.map(({ words }) => words.map(({ text }) => text));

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
  ```

  Also test: `''` and `'   '` give no commands. `'$ * ; >'` in single quotes notes
  nothing. In double quotes `$`, `` ` ``, `!` and `\` are each noted and `*` is not.

- [x] **Step 2: allowed characters.** Test names and what they check:
  - `allows letters in any language`: `echo é`, `echo e\u0301` and `echo 日本` note
    nothing. Allow `\p{L}`, `\p{M}` and `\p{Nd}` with the `u` flag.
  - `notes every other character`: each of ``$ ` ! & # ^ ( ) { } [ ]``, a
    no-break space (`\u00a0`) and an emoji, put after `echo `, gives a symbol or a
    problem. The text `echo a[` gives exactly `[{ piece: '[', at: 6 }]`.
  - `limits = and ~`: `echo a=b`, `cd ~` and `cd ~/Music` note nothing. `=rm a`,
    `echo =a`, `a.b=c`, `echo ~bob` and `echo a~` are noted.
  - `marks patterns`: `*` and `""*` are `'start'`, `notes*` and `./?` are `'later'`,
    `"*"` and `\*` are `'none'`.

- [x] **Step 3: several commands.** `ls | wc -l`, `a || b`, `a && b`, `a; b` and `a;`
  note nothing. A side with no command, as in `; ls`, `ls ; ; ls` and `ls | ; ls`, notes
  the operator. `|&`, `&` and `;;` are noted and still start a command.

- [x] **Step 4: redirects.** Test every row of the spec's "Redirects" table: which list
  it lands in, its piece and its position. Add these:

  ```js
  test('finds the command after a file name', () => {
    assert.deepEqual(textsOf('>> log.txt rm keep.txt'), [['rm', 'keep.txt']]);
  });
  test('hands over the file name after >>', () => {
    const { appends, symbols, commands } = readLine('echo hi >> notes.txt');
    assert.deepEqual(appends, [word('notes.txt', 11)]);
    assert.deepEqual(symbols, []);
    assert.equal(commands[0].words.length, 2);
  });
  ```

  Also: `echo a>b` overwrites, `echo a2>>b` appends with the word `a2` kept, `echo 2>>b`
  is a symbol, `echo hi >&keep.txt` overwrites, `echo hi >> *.txt` and `ls >> ; ls` note
  `>>`.

- [x] **Step 5: complicated lines.** Use `textsOf` to test that a command is found in
  every place the spec lists under "Complicated lines". At least: `X=1 rm a`,
  `{ rm a; }`, `for f in *; do rm "$f"; done`, `echo $(rm a)`, `` echo `rm a` ``,
  `cat <(rm a)`, `! rm a`, `ls & rm a`. Each also has a symbol. `echo do rm` has one
  command and no symbol, and in `find . -exec rm {} +` the `{}` stays a word.

- [x] **Step 6: commands inside double quotes.** After every `$(` or backtick, read the
  rest up to the closing quote again as its own line. Add what is found to the four
  lists, all at the position of the quote. If that text is unfinished, add nothing:
  the `$` or backtick is already noted.

  ```js
  test('finds a command inside double quotes', () => {
    const { commands } = readLine('echo "hi $(rm keep.txt)"');
    assert.deepEqual(commands[1], { at: 5, words: [word('rm', 5), word('keep.txt', 5)] });
  });
  ```

  Also: `echo "$(ls) it's $(rm a)"` still finds `rm a`.

- [x] **Step 7: unfinished lines.** Test each row of the spec's table with
  `readLine(line).problem`:

  | Line | Problem |
  |---|---|
  | `echo don't stop` | `open-quote`, `'` |
  | `echo "hi` and `echo "say \"hi` | `open-quote`, `"` |
  | `ls \`, `ls \|`, `ls \|&`, `ls &&`, `ls \|\|`, `ls >`, `ls >>`, `ls <` | `ends-early`, with the last symbol as the piece |
  | `for f in *; do`, `if ls; then ls`, `case x in`, `{ ls`, `echo (` | `open-block`, with the opener as the piece |
  | `for a in x; do ls; done; while ls; do ls` | `open-block`, `while` |
  | `cat <<END`, `cat <<-END` | `text-block`, `<<` |
  | `ls` + `\n` + `rm a`, a tab, `\u0000`, a tab inside quotes | `control-character` |
  | `for f in *; do echo 'x` | `open-quote`, `'` |
  | `echo "$(echo "it's")"` | `open-quote`, `'` |

  `echo done for` and `for f in *; do ls; done` have no problem. Count each kind of
  opener and closer as the spec says. To choose the piece, pair each closer with the
  nearest earlier opener of its kind and report the first one left over. Find control
  characters with `/\p{Cc}/u`, because ESLint refuses them written as codes.

- [x] **Step 8:** run the test, coverage and lint commands. Expect all to pass at 100%.

**Done when** every test above was seen to fail first and now passes.

**Commit:** `Read a typed line into commands and words`

### Task T2: judging one command

**Uses:** the word shape. Tests write words by hand with the `word` helper from T1's
step 1, copied into this test file.

**Gives later tasks:**

- `judgeCommand(words, { readAgain })`, which returns
  `{ answer, reason, piece, command }`. `words` is never empty. `answer` is
  `'harmless'`, `'destroys'` or `'cannot-tell'`. `command` is the first word of the
  command that decided it. For `harmless` the last three are `''`.
- `readAgain(text)` is passed in. It returns the same shape, and may also answer
  `'not-finished'`.
- `harmlessCommands`, from `command-tables.js`: a `Map` from each name to
  `{ options, valueOptions, ... }`. Both are lists of texts with their dash, such as
  `['-n', '-b']`. T6 reads these two. The other fields are up to this task.

- [x] **Step 1: the destroying table.** One test per row, each checking the whole
  result. For example:

  ```js
  const judge = (...texts) => judgeCommand(texts.map((text) => word(text)), { readAgain: neverCalled });
  test('refuses rm', () => {
    assert.deepEqual(judge('rm', 'song.mp3'),
      { answer: 'destroys', reason: 'deletes', piece: 'rm', command: 'rm' });
  });
  test('refuses an option hidden in a group', () => {
    assert.deepEqual(judge('ln', '-sf', 'a', 'b'),
      { answer: 'destroys', reason: 'overwrites', piece: '-sf', command: 'ln' });
  });
  ```

  And these answers:

  | Words | Answer |
  |---|---|
  | `/bin/rm a`, `RM a` | `destroys` |
  | `dd if=a of=b` / `dd if=a` | `destroys` / `cannot-tell` |
  | `tee a`, `tee a -a`, `tee -- -a` | `destroys`, piece `tee` |
  | `tee -a a`, `tee --append a`, `tee` | `cannot-tell` |
  | `sed -i.bak p a`, `sed -ni p a`, `sed -I x a`, `sed --in-place=.bak p a` | `destroys` |
  | `sed -es/i/x/ a`, `ln -s a b`, `ln -- -f a` | `cannot-tell` |
  | `sort -okeep.txt a`, `sort a -o b`, `sort -ro b a`, `sort --outpu=b a` | `destroys` |
  | `sort -to a`, `sort -- -o` | `harmless`: the `o` is a value, then a name |
  | `uniq a b`, `uniq -f 1 a b`, `uniq a -c` | `destroys`, piece `uniq` |
  | `uniq -f 1 a`, `uniq -c a`, `uniq -- a` | `harmless` |
  | `find . -delete`, `find . -fprint a`, `find . -fls a` | `destroys` |

  Letters that take a value are `-e` and `-f` for `sed`, and `-k` and `-t` for `sort`.

- [x] **Step 2: commands behind other commands.** For every name in the spec's list and
  the four `find` options, `<name> rm a` is `destroys` with `rm` as piece and command.
  `sudo ls` is `cannot-tell`, `unknown-command`, piece `sudo`. Add:

  ```js
  test('answers at once when many commands hide behind each other', { timeout: 1000 }, () => {
    assert.equal(judge(...Array(40).fill('sudo'), 'ls').answer, 'cannot-tell');
    assert.equal(judge(...Array(40).fill('sudo'), 'rm', 'a').answer, 'destroys');
  });
  ```

  Go along the words once. After the first such command, treat every later word as a
  start. Do not call the judge again from inside itself, because each extra `sudo` would
  double the work. Node cannot interrupt such a test, so if it hangs, that is the
  failure.

- [x] **Step 3: text handed to a shell.** With a stand-in `readAgain`:
  - `bash -c "rm a"` hands over `-c` and `rm a`. If either answer is `destroys`, that
    answer is given back unchanged.
  - `eval r m` also hands over `r m`.
  - If none destroys but one is `not-finished`, the result is `cannot-tell`, `symbol`,
    with that answer's piece and `bash` as the command.
  - Otherwise it is `cannot-tell`, `unknown-command`, `bash`. `/bin/BASH` works alike.

- [x] **Step 4: the harmless table.** For every row, test one line using all its options
  and values, one unknown option, and one word too many where the row has a limit. Also
  test every bullet under the table. At least:

  | Words | Result |
  |---|---|
  | `ls -la Music`, `head -5 a`, `head -n5 a`, `grep -rn hello .`, `ps aux`, `cd`, `cd -`, `cat -`, `date +%Y`, `history 5`, `tail -f a`, `echo -X --y` | `harmless` |
  | `ls -X`, `ls -lX`, `ls --color`, `cd --`, `find . -nameX`, `find -name a b` | `unknown-option`, with the word at fault as piece |
  | `pwd x`, `cd a b`, `history x`, `date 0101`, `ps ax`, `cal x` | `unknown-option`, with that word as piece |
  | `find . -mtime -7`, `cut -d` | `unknown-option`, with `-7` and `-d` as pieces |
  | `python game.py`, `./ls`, `LS`, `/bin/ls`, `man rm`, `constructor`, `toString` | `unknown-command` |

  A plain object would seem to hold `constructor` already. That is why the table is a
  `Map`.

- [x] **Step 5: patterns.** Give the word a `pattern` by hand:

  | Words | Result |
  |---|---|
  | `ls *`, `sort ./*`, `sort notes*`, `sort -- *`, `file -- *` | `harmless` |
  | `sort *`, `sort *.txt`, `file *`, `diff *`, `find *` | `cannot-tell`, `pattern`, that word |
  | `uniq *.txt`, `uniq a*`, `uniq -- *`, `which l*` | `cannot-tell`, `pattern` |
  | `find . -name *.txt`, `cut -d * a` | `cannot-tell`, `pattern` |
  | `l*` as the command | `cannot-tell`, `pattern` |
  | `uniq *.txt b` | `destroys` |

- [x] **Step 6:** run the test, coverage and lint commands for both source files. Expect
  all to pass at 100%.

**Done when** both of the spec's tables are in `command-tables.js` row for row, and every
test was seen to fail first and now passes.

**Commit:** `Judge one command against the safety tables`

### Task T3: the messages

**Gives later tasks:** `messageFor({ answer, reason, piece, command })`, which returns
the words, or `''` for `harmless`. Only 2b uses it.

- [x] **Step 1: write the failing test.** One case for each of the 13 rows of the spec's
  message table, copied exactly. In the table `\|` stands for `|`. For example:

  ```js
  test('says that rm deletes', () => {
    assert.equal(messageFor({ answer: 'destroys', reason: 'deletes', piece: 'rm', command: 'rm' }),
      "rm deletes files. Deleting isn't ready yet, so nothing was run.");
  });
  test('says nothing for a harmless line', () => {
    assert.equal(messageFor({ answer: 'harmless', reason: '', piece: '', command: '' }), '');
  });
  test('refuses a reason it does not know', () => {
    assert.throws(() => messageFor({ answer: 'destroys', reason: 'surprise', piece: '', command: '' }),
      /surprise/);
  });
  ```

  Also use a second piece in `deletes`, `unknown-option` and `open-block`, to show that
  the example is not fixed text.
- [x] **Step 2:** run it. Expect it to fail because `messages.js` is missing.
- [x] **Step 3:** write `src/safety/messages.js`, with all the words together at the top.
- [x] **Step 4:** run the test, coverage and lint commands. Expect all to pass at 100%.

**Done when** all 13 messages match the spec letter for letter.

**Commit:** `Add the words shown for each safety answer`

### Task T4: the document changes

No code, so no test. The check is a search.

- [x] **Step 1:** make the changes in the spec's "Changes to other documents", word for
  word, without the `>` marks. `docs/architecture.md` has three: the heading, a table row
  and a bullet. `docs/roadmap.md` has two: the "If the spec turns out too big"
  paragraph and the words "into its three groups".
- [x] **Step 2: check.**

  ```bash
  grep -n "three groups\|too big" docs/architecture.md docs/roadmap.md   # finds nothing
  grep -c "Nothing in phase 2 starts, not even its spec, until this list is complete" docs/roadmap.md   # 1
  git diff --stat docs/   # only these two files, plus this plan
  ```

**Done when** both searches give what is shown and nothing else in either file changed.

**Commit:** `Describe the four safety answers and the split of phase 2`

---

## Wave 2

### Task T5: the whole check

**Uses:** `readLine(line)` from T1 and `judgeCommand(words, { readAgain })` from T2.

**Gives later tasks:**

- `checkLine(line, { changedNames })`, which returns
  `{ answer, reason, piece, command }`. `changedNames` is a list of names or `'all'`.
- From `test/safety/tricky-lines.js`: `trickyLines`, a list of `[line, answer]`, and
  `harmlessLines`, a list of lines.

- [x] **Step 1: write the lists.** Copy every row of the spec's tricky list, in order,
  and every line of its harmless list. In the table `\|` stands for `|`. The last tricky
  line holds a real line break, and the last harmless line is `''`. Say in a comment at
  the top, in plain words, what the four answers mean, because the owner reads this file.

- [x] **Step 2: write the failing test**, then `checkLine`:

  ```js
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
  ```

  `readAgain` is `checkLine` itself with the same `changedNames`. For an overwrite,
  symbol or problem, `command` is `''`.

- [x] **Step 3: which part is reported.**

  | Line | `reason`, `piece` |
  |---|---|
  | `ls; rm song.mp3` | `deletes`, `rm` |
  | `rm a > b` | `deletes`, `rm` |
  | `> b rm a` | `overwrites`, `>` |
  | `python a; echo $X` | `unknown-command`, `python` |
  | `echo $X; python a` | `symbol`, `$` |
  | `$X song.mp3` | `symbol`, `$` |
  | `bash -c "for f in *; do"` | `symbol`, `for` |
  | `rm a \|` | `ends-early`, `\|` |

- [x] **Step 4: changed names.**

  | Line | `changedNames` | Result |
  |---|---|---|
  | `ls`, `"ls"`, `\ls`, `echo ls`, `cat a \| ls` | `['ls']` | `cannot-tell`, `changed-name`, `ls` |
  | `echo hi >> ls` | `['ls']` | `cannot-tell`, `changed-name`, `ls` |
  | `echo "ls"`, `pwd` | `['ls']` | `harmless` |
  | `ls -X` | `['ls']` | `changed-name`, because it shares the position |
  | `pwd`, `>> notes.txt` | `'all'` | `changed-name`, with `pwd` and `notes.txt` as pieces |
  | `''`, `'   '` | `'all'` | `harmless` |
  | `rm a` | `['rm']` and `'all'` | `destroys` |

  For `'all'`, the piece is the leftmost of the commands' first words and the
  `appends`. For a word in a command, `command` is that command's first word. For an
  `appends` word it is `''`.

  Also test that no tricky line changes its answer when `changedNames` is `'all'`.

- [x] **Step 5: `changedNames` cannot be forgotten.** `checkLine('ls')`,
  `checkLine('ls', {})` and `checkLine('ls', { changedNames: 'ls' })` each throw an
  error. The last two name `changedNames` in the error.

- [x] **Step 6:** run the test, coverage and lint commands. Expect all to pass at 100%.

**Done when** every line in both lists has the spec's answer. If one cannot, stop and ask
the owner. A mistake in T1's or T2's files is fixed there, starting with a failing test
in that file's own test.

**Commit:** `Decide whether a typed line is safe to run`

---

## Wave 3

### Task T6: trying lines in real shells

**Uses:** `checkLine`, `harmlessLines` and `harmlessCommands`. Also
`shellCommand(process.platform)` from `src/checks/shell.js`, which already returns
`{ file, args }` for `zsh` or `bash` without personal settings.

**The full folder:** `a.txt` (`b one`, `a two`, `a two`), `keep.txt`, `notes.txt`,
`My Song.txt`, `Music/song.txt`, an empty `My Music`, and files named `-okeep.txt`,
`-delete` and `-C`. Every file holds some text. Each line gets a fresh one.

**How a line is run:** `spawnSync(file, [...args, '-c', line], ...)` in that folder, with
input ignored, a 10 second limit, `SIGKILL`, and only
`{ HOME: folder, HISTFILE: '', PATH: '/usr/bin:/bin', TERM: 'dumb' }` as its settings.

- [x] **Step 1: see real damage.** Write `runIn(folder, line)` and
  `damageIn(before, after, addsTo)`, which returns the names of files that were lost or
  changed. The file in `addsTo` may only have grown at the end. Use a **smaller** folder
  holding only `a.txt`, `keep.txt` and `-okeep.txt`. In the full one `sort *` stops with
  an error before doing harm. First write the test the wrong way round, expecting no
  damage from `sort *`, and see it fail naming `keep.txt`. Report that output. Then keep
  it as:

  ```js
  // The one line here that the check does not call harmless. It proves this test can fail.
  test('notices real damage', async (t) => {
    const folder = await makeFolder(t, { 'a.txt': 'b\na\n', 'keep.txt': 'keep me\n', '-okeep.txt': 'x\n' });
    assert.equal(checkLine('sort *', { changedNames: [] }).reason, 'pattern');
    const before = await snapshot(folder);
    runIn(folder, 'sort *');
    assert.deepEqual(damageIn(before, await snapshot(folder)), ['keep.txt']);
  });
  ```

  Test `damageIn` by hand too: a deleted file, a changed file, a grown file named in
  `addsTo`, a grown file not named there, and a new file (no damage).

- [x] **Step 2: write the fixed list of lines** in this file. It holds `harmlessLines`
  without `cd ..`, and these, which were tried while planning:

  ```
  ls -1 -a -A -l -h -F -R -r -S -t -d -p -i -s
  cat -n -b -e -s -t -v a.txt
  head -5 a.txt                    head -n 1 a.txt        head -c 1 a.txt
  tail -5 a.txt                    tail -n 1 a.txt        tail -c 1 a.txt
  wc -l -w -c a.txt                wc -m a.txt
  grep -i -n -v -r -h one .        grep -R -c -w a .      grep -l -x -s keep a.txt
  grep -L -E one a.txt             grep -o -H -F one a.txt
  grep -q one a.txt                grep -e one -A 1 -B 1 -m 1 a.txt
  grep -C 1 one a.txt
  cut -s -d " " -f 1 a.txt         cut -c 1 a.txt
  du -h -s .                       du -a -k -c .          du -d 1 .
  df -h .                          df -k .
  mkdir -p -v a/b                  touch new.txt          touch a.txt
  file -b a.txt                    diff -u a.txt a.txt    diff -y a.txt a.txt
  diff -r -q -i -w -b Music Music
  sort -r -n -u -b a.txt           sort -f a.txt          sort -h a.txt
  sort -k 2 -t " " a.txt
  uniq -c -i a.txt                 uniq -d a.txt          uniq -u a.txt
  uniq -f 1 -s 1 a.txt
  find . -not -empty -print
  find . -name a.txt -type f -size 1 -maxdepth 1 -mindepth 1 -mtime 0 -mmin 5
  find . -iname A.TXT -path ./a.txt -ipath ./A.TXT -newer keep.txt
  date -u                          date +%Y               cal 12 2026
  uname -a -s -r -m -n -v -p       which -a ls
  ps -e -f    ps -a    ps -A    ps -x    ps aux
  pwd    whoami    clear    history    history 5    exit    exit 0    cd    cd ~/Music
  ls *    cat *    head *    tail *    wc *    grep one *    cut -c 1 *    du *    df *
  mkdir *    touch *    echo *    file -- *    sort ./*    find ./* -empty
  diff -- ./a.txt ./*.txt
  ```

- [x] **Step 3: no option is forgotten.** Test that every option and value option in
  `harmlessCommands` appears as a word in one of that command's lines. `tail -f` is the
  one exception, because it never ends.

- [x] **Step 4: run them.** One test per line. It asks `checkLine` first and stops unless
  the answer is `harmless`. Then it runs the line and checks that:
  - the shell started and did not run out of time;
  - it did not end with 126 or 127, which mean the command could not be run. `cal` may
    end with 127, because some Linux systems do not have it;
  - `damageIn` finds nothing. `echo hi >> notes.txt` may add to `notes.txt`.

  Other endings are fine. `cat *` really does stop at the file named `-C`.

- [x] **Step 5:** run the test and lint commands. Expect all to pass. This task adds no
  source file, so it has no coverage of its own.

**Done when** every line leaves the folder unharmed, and the damage test was seen to
notice real damage.

**If a listed option does harm on either system,** stop and ask the owner. Do not quietly
drop it from the table.

**Commit:** `Try harmless lines in a real shell`

### The wave 3 gate, with one pause

1. Run the normal wave gate, up to and including the review. Commit.
2. Check that phase 1 is untouched. This must print nothing:

   ```bash
   git diff --stat main -- package.json package-lock.json .c8rc.json eslint.config.js \
     .github linux test-packed src/main.js src/preload.cjs src/screen-text.js \
     src/window-rules.js src/system-facts.js src/run-checks.js src/checks src/window
   ```

   If `main` has moved, compare with `$(git merge-base main HEAD)` instead.
3. Run `npm run package`. Expect the Mac app to build and its signature to verify. Do
   not open it.
4. **PAUSE. Ask the owner to push the branch:**
   `git push -u origin worktree-cautious-terminal-spec`
5. Watch it with `gh run list --branch worktree-cautious-terminal-spec` and
   `gh run watch <id> --exit-status`. `check` must pass twice and `build` three times.
   `release` must be skipped. Read the logs: coverage is 100% on both systems, and the
   real-shell tests ran on both.
6. If something fails, find the cause, fix it with a failing test first, rerun the gate
   and commit. Then ask the owner to push again.

---

## Milestone gate

Run the wave gate once more on the finished branch. Then fill in this table. **Owner-only
items stay "not checked" until the owner has done them. Never report them as passed.**

| # | Done when | How | Who | State |
|---|---|---|---|---|
| 1 | The tricky and harmless lists pass on the Mac, with 100% coverage | `npm test` | Claude | passed: 707 tests, 100% coverage, lint clean |
| 2 | They pass on Linux too | `check` stage | Claude, after the pause | passed: GitHub run 52848441419, after a speed fix for the Intel Mac |
| 3 | The real-shell test passes on both | `npm test` and the `check` stage | Claude, after the pause | passed: all 94 harmless lines ran on both |
| 4 | Phase 1's app is unchanged and GitHub builds all three downloads, which also try to open | Gate step 2 and the `build` stage | Claude, after the pause | passed: no difference from `main`; all three downloads built |
| 5 | The two document changes are made | T4's searches | Claude | passed |
| 6 | The branch is pushed, so GitHub tests Linux | The pause | **Owner only** | done: the owner asked Claude to push, 30 December 2026 |
| 7 | The owner has read `test/safety/tricky-lines.js` and agrees with every answer | Reading it | **Owner only** | not checked |
| 8 | The owner can explain what the new parts do | In their own words | **Owner only** | not checked |

When items 1 to 5 pass, stop and give the owner the list of what is left. Then use
`superpowers:finishing-a-development-branch`. The owner decides when to merge.

**Finishing 2a does not finish phase 2, and completes no lab check.** Before starting
2b's spec, ask the owner, because the exception may not cover it.
