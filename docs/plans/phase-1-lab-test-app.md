# Phase 1 plan: lab test app

> **For Claude sessions running this plan:** use
> `superpowers:subagent-driven-development`, with the changes under "How to run
> this plan". Steps use checkboxes (`- [ ]`) so progress can be seen.

**Goal:** build a tiny app the owner can open on a lab computer to see, on one
screen, which of the things Mainframe depends on work there.

**How it is built:** each check is its own small file and is handed everything it
needs, such as the home folder and the trash. So tests can hand it a temporary
folder and a stand-in trash. Three thin files connect these parts to Electron and
the window, and make no decisions.

**Made with:** Electron 45.8.2, `node-pty` 1.1.0, plain JavaScript, Node's own test
runner, `c8`, ESLint, `@electron/packager` and GitHub Actions.

**Spec:** `docs/specs/phase-1-lab-test-app.md`. Read it with this plan. It explains
why. This plan says what to do and in which order.

**Status:** approved by the owner when committed.

## Where to work

- Worktree `.claude/worktrees/lab-test-spec`, branch `lab-test-spec`. All paths
  below start from that folder. Never edit `main`.
- **Never push, tag or merge.** Only the owner does.

## Rules for every task

- **Test first.** Write one small test, run it, see it fail for the right reason,
  then write the simplest code that passes. Report the failing output. If code came
  before its test, delete it and start again.
- **Tests touch only temporary folders they made**, with `fs.mkdtemp` inside
  `os.tmpdir()`, and remove them afterwards. Never the real home folder, project
  folder or trash. Use the stand-in trash.
- **Never open the app on the owner's computer.** No `npm start`, no `electron .`,
  no opening the packed app. Only the owner and GitHub's computers do that.
- **100% coverage** of lines, branches, functions and statements. Only
  `src/main.js`, `src/preload.cjs` and `src/window/window.js` are left out.
- **Never weaken, skip or delete a test** to make it pass. If one looks wrong, stop
  and ask the owner.
- **Only the dependencies in Task T1.** Ask the owner before adding any other.
- Plain JavaScript, small functions, names that say what they mean. Comments say
  why. Show errors clearly.
- Files are ES modules (`import`/`export`), except `src/preload.cjs`. Electron's
  sandbox needs that one to use `require`.
- No administrator rights, ever.

**The shape every check has.** A check is a function
`async ({ signal }) => ({ id, status, detail })`:

- `id`: `'shell'`, `'trash'`, `'practice-folder'` or `'saved-progress'`.
- `status`: `'passed'`, `'failed'` or `'not-checked'`.
- `detail`: a short plain sentence, or `''`.
- `signal`: an `AbortSignal`, triggered when time runs out. Its
  `signal.reason.message` is the sentence to show.

## Inputs most likely to catch us out

The spec only hints at these. Each has a named test in the task shown.

1. The trash never answers, as on a slow network drive. The screen must still name
   the leftover file (T3).
2. The app sits in a folder with spaces or accents in its name. It must still open
   (T9, T10a).
3. The shell's answer arrives in pieces, or the shell closes at once (T2).
4. The home folder cannot be written to. That is Failed, with a reason (T3, T4).
5. `/etc/os-release` is missing, or has no quotes round the name (T7).

## What was settled while planning

Tried on 28 December 2026 with the approved versions, in a scratch folder on an
Apple chip Mac. No window was opened.

| Question | Answer |
|---|---|
| Does `node-pty` load in Electron 45? | **On an Apple chip Mac, yes.** The packed Electron, run as plain Node, started `zsh`. Intel Mac and Linux are proved by T14c's Build stage |
| Does npm need permission to run `node-pty`'s install steps? | **Yes, record it.** Current npm 11 warns, and npm 12 blocks them. `package.json` gets `"allowScripts": {"node-pty@1.1.0": true}` |
| Does `c8` accept an extra entry for the reasons? | **Yes.** It also counts files no test loads, and fails below 100% |
| Does the window open on GitHub's Macs? | **Not known yet.** T14c's Build stage proves it. If it cannot, stop and ask the owner |
| Is the `spawn-helper` trap real? | **Yes.** Every shell failed with "posix_spawnp failed" until the permission was added |
| Is the shell history trap real? | **Yes.** `bash` wrote `.bash_history` when closed politely. With an empty `HISTFILE` it did not |
| Is the Mac signature trap real? | **Yes.** Straight after packaging the signature is broken. Signing fixed it, and it survived zipping and unzipping |
| Does packaging leave files unsqueezed by default? | **No, the spec was wrong.** Version 20.3.1 makes an `asar` archive unless told `--no-asar`. The owner approved correcting that phrase (T13) |

Also found:

- `npm install` does not fetch the Electron program. The packager fetches its own.
- `npm audit` lists 4 moderate warnings, all inside `c8`. They concern slow or wrong
  handling of file patterns, and `c8` is not in the app. The "fix" is an older `c8`,
  so leave it and never run `npm audit fix`.
- The owner's computer has Node 26 and GitHub will use Node 24. The trials worked on
  both. GitHub's result decides.

### Choices made in this plan (builder's call)

Approved by approving this plan.

- **One more tested file, `src/window-rules.js`.** Deciding which files the window
  may load is a decision, so it cannot live in `main.js`.
- **After 30 seconds a check gets one more second** to stop its shell and name any
  leftover file. The result is still Failed, whatever it answers.
- **The shell is stopped with a signal it cannot ignore** (`SIGKILL`). The empty
  `HISTFILE` stays as a second guard.
- **A file already using the test file's name** gives "Not checked", because the
  check could not be tried. The file is not touched.
- **"Lab test window is ready" is printed when the page asks for its facts.** That
  proves the page's code ran, not just that a window appeared.
- **Two small scripts in `test-packed/`** try the packed app on GitHub. They are
  tests, so `c8` does not measure them, but each is seen to fail first.

## Tasks and waves

T1 to T14 are the spec's tasks. T10 and T14 had several results, so each is split.

| Task | Its one result | Needs |
|---|---|---|
| T1 | A project whose tests, coverage and lint run | Nothing |
| T2 | The shell check | T1 |
| T3 | The trash check | T1 |
| T4 | The practice folder check | T1 |
| T5 | The saved progress check | T1 |
| T6 | The runner that starts the checks | T1 |
| T7 | The facts at the top | T1 |
| T8 | The words on the screen | T1 |
| T9 | The Linux start file | T1 |
| T10a | The rule for what the window may load | T1 |
| T11 | The lab instructions | T1 |
| T10b | The page | T8 |
| T10c | The connection to Electron | T2 to T7, T10a |
| T12 | The whole-app safety test | T2 to T6 |
| T13 | The packaging command | T9, T10b, T10c |
| T14a | A script that tries the packed shell | T2 |
| T14b | A script that tries the packed window | T1 |
| T14c | The GitHub workflow | T13, T14a, T14b |

| Wave | At the same time | Extra gate |
|---|---|---|
| 1 | T1 | `npm test` is shown to fail below 100% |
| 2 | T2, T3, T4, T5, T6, T7, T8, T9, T10a, T11 | None |
| 3 | T10b, T10c, T12 | The page is looked at in a browser |
| 4 | T13, T14a, T14b | The Mac app builds and its signature verifies |
| 5 | T14c | The owner pushes, and GitHub's stages pass |

No two tasks in a wave change the same file. T10b and T10c agree through the
`window.labTest` shape, which both tasks state.

## How to run this plan

The main session hands out tasks, reads results, runs gates and commits. It does not
write the code.

1. Start every task in the wave together
   (`superpowers:dispatching-parallel-agents`). Give each subagent its task, "Rules
   for every task" and the spec's path.
2. **Subagents do not commit**, and do not run `npm test`, because it would see
   others' half-written files. They run their own test, coverage and lint:

   ```bash
   node --test test/checks/trash.test.js
   node_modules/.bin/c8 --temp-directory="$(mktemp -d)" \
     --include=src/checks/trash.js node --test test/checks/trash.test.js
   node_modules/.bin/eslint src/checks/trash.js test/checks/trash.test.js
   ```

3. When all have finished, run the wave gate.
4. Commit each task separately with the message given, tick its boxes in the same
   commit, and start the next wave without asking.

**The gate for every wave**, run by the main session, in this order:

1. `npm ci`, `npm test` and `npm run lint` all succeed. The coverage table shows 100%
   in all four columns.
2. The extra gate from the table above.
3. `superpowers:requesting-code-review` on the wave. This replaces a separate review
   for each task. Fix real problems, each starting with a failing test, then rerun
   steps 1 and 2.

If a gate fails, do not start the next wave. Find the cause with
`superpowers:systematic-debugging`, have a subagent fix it, and rerun the gate.

**Stop early only for:** a change to the spec or scope, a test that looks wrong, a
new dependency, a blocked permission, something that cannot be undone, or a pause
marked **PAUSE** below.

---

## Wave 1

### Task T1: project setup

**Files:** create `package.json`, `package-lock.json`, `.c8rc.json`,
`eslint.config.js`, `test/coverage-settings.test.js`. Change `.gitignore`,
`CLAUDE.md`, `docs/architecture.md`.

**Gives later tasks:** `npm ci`, `npm test`, `npm run lint` and every dependency.

- [x] **Step 1: write `package.json`.** Use exact versions, with no `^`:

  ```json
  {
    "name": "mainframe-lab-test",
    "version": "0.1.0-lab-test-1",
    "private": true,
    "type": "module",
    "main": "src/main.js",
    "engines": { "node": ">=24" },
    "scripts": {
      "postinstall": "chmod +x node_modules/node-pty/prebuilds/darwin-*/spawn-helper",
      "test": "c8 node --test \"test/**/*.test.js\"",
      "lint": "eslint .",
      "start": "electron ."
    },
    "allowScripts": { "node-pty@1.1.0": true },
    "dependencies": { "node-pty": "1.1.0" },
    "devDependencies": {
      "@electron/packager": "20.3.1",
      "@eslint/js": "10.0.1",
      "c8": "12.0.0",
      "electron": "45.8.2",
      "eslint": "10.17.0"
    }
  }
  ```

  `postinstall` fixes the `spawn-helper` trap. It also works on Linux, because the
  Mac files are in every copy of the package.

- [x] **Step 2: install.** Run `npm install`, then `npm ci`. Expect both to succeed,
  no warning about install scripts, and `ls -l
  node_modules/node-pty/prebuilds/darwin-*/spawn-helper` to show `-rwxr-xr-x` twice.

- [x] **Step 3: write the failing test** in `test/coverage-settings.test.js`. It stops
  the left-out list from growing quietly:

  ```js
  const settings = JSON.parse(await readFile(new URL('../.c8rc.json', import.meta.url)));
  const leftOut = ['src/main.js', 'src/preload.cjs', 'src/window/window.js'];

  test('only the three named files are left out', () => {
    assert.deepEqual(settings.exclude, leftOut);
  });
  test('every left-out file has a reason', () => {
    assert.deepEqual(Object.keys(settings.reasonsForLeavingOut), leftOut);
    for (const reason of Object.values(settings.reasonsForLeavingOut)) assert.ok(reason.length > 20);
  });
  test('coverage must be 100% and count files no test loads', () => {
    assert.equal(settings.all, true);
    assert.equal(settings['check-coverage'], true);
    for (const kind of ['lines', 'branches', 'functions', 'statements']) assert.equal(settings[kind], 100);
  });
  ```

  Run `node --test test/coverage-settings.test.js`. Expect it to fail because
  `.c8rc.json` does not exist.

- [x] **Step 4: write `.c8rc.json`** with `"all": true`, `"src": ["src"]`,
  `"include": ["src/**"]`, the `exclude` list above, `"check-coverage": true`, the four
  100s, `"reporter": ["text"]` and these reasons:

  | File | Reason |
  |---|---|
  | `src/main.js` | Calls Electron directly to open the window and connect the parts. |
  | `src/preload.cjs` | Calls Electron directly to pass the two allowed requests. |
  | `src/window/window.js` | Touches the window, sound and input. |

- [x] **Step 5: write `eslint.config.js`.** Ignore `out/` and `coverage/`. Use
  `js.configs.recommended` and no style rules. Name only the globals each place uses:
  `console`, `process`, `URL`, `setTimeout`, `clearTimeout`, `AbortController` for
  Node files, and `window`, `document`, `AudioContext` for `src/window/**`.

- [x] **Step 6: see the gate fail on purpose.** Create `src/unloaded.js` containing
  `export const pick = (yes) => (yes ? 1 : 2);`. `npm test` must fail with
  "does not meet global threshold (100%)" and list `unloaded.js`. Add an unused
  variable. `npm run lint` must fail with `no-unused-vars`. Delete the file. Both must
  now succeed. Record all four outputs.

- [x] **Step 7: update the documents.**
  - `CLAUDE.md`: make both changes in the spec's "Changes to `CLAUDE.md`", word for
    word. Under "Commands", replace "None yet…" with `npm ci`, `npm test`,
    `npm run lint` and `npm start` (owner only), and what each does. T13 adds the
    packaging command.
  - `docs/architecture.md`: add `eslint` and `@eslint/js` to the dependency table
    ("Building only", "Spotting mistakes without running the code"). Replace the
    sentence saying the lint tool is not chosen with: "The lint tool (which spots
    mistakes without running the code) is ESLint, with its recommended rules and no
    style rules."
  - `.gitignore`: add `/mainframe-lab-test-*.zip` and `/mainframe-lab-test-*.tar.gz`.
    `out` and `coverage` are already there.

**Done when:** Step 6 has been seen both ways and the documents match.
**Commit:** `Set up the project with tests, coverage and lint`

---

## Wave 2

Each task here creates only the files it lists.

### Task T2: the shell check

**Files:** `src/checks/start-shell.js`, `src/checks/shell.js`,
`test/checks/shell.test.js`

**Gives later tasks:**
- `startShell(file, args, options)` gives a promise of a `node-pty` terminal. It
  loads `node-pty` with `await import('node-pty')` **inside** the function, so a
  broken `node-pty` gives a Failed result instead of an app that will not open.
- `shellCommand(platform)` gives `{ file, args }`: `/bin/zsh`, `['-f']` for
  `'darwin'`, and `/bin/bash`, `['--noprofile', '--norc']` for `'linux'`.
- `createShellCheck({ startShell, tempFolder, platform })` gives a check.

**What it does:**
1. Make a folder `mainframe-lab-test-XXXXXX` in `tempFolder` with `mkdtemp`, and get
   its real path with `realpath`. On a Mac the temporary folder is reached by a link.
2. Start the shell there with only these environment values: `HOME` (that folder),
   `HISTFILE` (`''`), `PATH` (`/usr/bin:/bin`) and `TERM` (`dumb`).
3. Send `pwd\r`. Join the pieces of output, split on `/[\r\n]+/`, and ignore the last
   piece, because it may be unfinished. Pass if any line equals the real path.
4. Always, in a `finally`: if the shell has not closed, stop it with
   `kill('SIGKILL')` and wait for `onExit`. Then remove the folder.

- [x] **Step 1: write these tests, one at a time.** Most use a stand-in terminal with
  `onData`, `onExit`, `write` and `kill`. Those marked "real" use `startShell` and
  `process.platform`.

  | Test | Must be true |
  |---|---|
  | chooses `zsh` on Mac and `bash` on Linux | Both answers above, on either system |
  | passes when the real shell answers (real) | `{ id: 'shell', status: 'passed', detail: '' }` |
  | leaves the home folder unchanged (real) | `HOME` given to the shell is the new folder. A stand-in home holding `.bash_history` and `.zsh_history` is unchanged, even with `process.env.HOME` pointing at it during the test |
  | keeps no history even when closed politely (real) | Start `/bin/bash` with the environment the check passed, send `pwd\r`, close it with `SIGHUP`. No `.bash_history` appears |
  | passes when the path arrives in pieces | Half the path, then the rest and `\r\n`. Passed |
  | does not accept the path inside a longer line | `echo <path>` as a line, then the shell closes. Failed |
  | says when the shell closes at once | Failed, "the shell closed before it answered" |
  | says when the shell cannot start | `startShell` throws `posix_spawnp failed.` Failed, "the shell did not start: posix_spawnp failed." |
  | stops the shell when time runs out | Abort with `new Error('did not finish in 30 seconds')`. Failed with that sentence, and `kill` was called once |
  | leaves nothing behind | After pass, fail and time-out, `tempFolder` is empty |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Done when:** the real shell on this computer passes, and no shell is left running.
**Commit:** `Add the shell check`

### Task T3: the trash check

**Files:** `src/checks/trash.js`, `test/checks/trash.test.js`

**Gives later tasks:** `createTrashCheck({ homeFolder, trashItem, randomText })`
gives a check. `trashItem(path)` gives a promise. `randomText()` gives 8 characters.

**What it does:**
- The file is `mainframe-lab-test-<randomText()>.txt`, directly in `homeFolder`,
  written with the flag `wx` ("only if nothing has this name"). Its text is:
  "This file was made by the Mainframe lab test. It is safe to delete."
- Passed needs both: `trashItem` succeeded **and** `lstat` says the file is gone.
- It stops waiting for `trashItem` when `signal` is triggered.
- **It never deletes the file itself.** The code contains no `rm` or `unlink`.

- [x] **Step 1: write these tests, one at a time.** The stand-in trash renames the
  file into a second temporary folder. `NAME` is `mainframe-lab-test-7f3a9c21.txt`.

  | Test | Must be true |
  |---|---|
  | moves its file to the trash | Passed, `detail` is `NAME`. The trash holds it with the text above. Home is empty |
  | leaves a file with the same name alone | Not checked, "NAME was already here". Contents unchanged, `trashItem` never called |
  | keeps the file when the trash fails | Failed, "the trash did not work: no gio. NAME may still be in your home folder". The file is still there |
  | does not believe a false success | `trashItem` succeeds but moves nothing. Failed, "NAME is still in your home folder" |
  | names the file when the trash never answers | Abort. Failed, "did not finish in 30 seconds. NAME may still be in your home folder" |
  | fails when the home folder cannot be written to | `homeFolder` does not exist. Failed, starting "could not make NAME: " |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Add the trash check`

### Task T4: the practice folder check

**Files:** `src/checks/practice-folder.js`, `test/checks/practice-folder.test.js`

**Gives later tasks:** `createPracticeFolderCheck({ homeFolder, files })` gives a
check. `files` is optional and defaults to `node:fs/promises`. Tests pass a changed
copy to cause problems at an exact moment.

**What it does:** `mkdir` without `recursive`, so it fails if anything has the name.
Confirm with `lstat` that it is a folder. Remove it with `rmdir`, which works only on
an empty folder. **Never use `rm`.**

- [x] **Step 1: write these tests, one at a time.**

  | Test | Must be true |
  |---|---|
  | makes the folder, then removes it | Passed, "made, then removed". Home is empty |
  | leaves an existing folder alone | It holds `notes.txt`. Not checked, "mainframe-practice was already here". Contents unchanged, and `readdir` was never called on it |
  | leaves an existing file or broken link alone | Same answer. The file and link are unchanged |
  | keeps the folder if something was put inside | `rmdir` adds a file, then calls the real one. Passed, "made, but still there". The file is still there |
  | fails if what was made is not a folder | `lstat` says so. Failed, "mainframe-practice is not a folder" |
  | fails when the home folder cannot be written to | `homeFolder` does not exist. Failed, starting "could not make mainframe-practice: " |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Add the practice folder check`

### Task T5: the saved progress check

**Files:** `src/checks/saved-progress.js`, `test/checks/saved-progress.test.js`

**Gives later tasks:**
`createSavedProgressCheck({ settingsFolder, randomText, files })` gives a check.
`files` is optional, as in T4.

**What it does:** make sure `settingsFolder` exists (`mkdir` with `recursive`). Call
`randomText()` once and use that text twice: write `saved-progress-<text>.json` with
the flag `wx`, containing `{"savedProgress":"<text>"}`. Read it back and compare exactly. Remove it in a
`finally`, but only if this check made it.

- [x] **Step 1: write these tests, one at a time.**

  | Test | Must be true |
  |---|---|
  | saves and reads back | Passed, `''`. The folder is empty afterwards |
  | makes the settings folder if it is missing | Passed |
  | fails when the text comes back different | `readFile` gives other text. Failed, "what was read back was different". File removed |
  | leaves a file with the same name alone | Failed, starting "could not save: ". That file is unchanged |
  | says when it cannot save | `settingsFolder` is inside a file. Failed, starting "could not save: " |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Add the saved progress check`

### Task T6: running the checks

**Files:** `src/run-checks.js`, `test/run-checks.test.js`

**Gives later tasks:** `createCheckRunner({ checks, homeFolder })` gives
`{ start }`. `checks` is a list of `{ id, run }`, where `run` is a check.
`start()` gives a promise of the results in the same order. The file also exports
`TIME_LIMIT_MS = 30_000` and `GRACE_MS = 1_000`.

**When time runs out:** trigger the signal with
`new Error('did not finish in 30 seconds')`. Wait up to `GRACE_MS` for the check's own
answer. If that answer is Failed, use it, because it may name a leftover file.
Otherwise say Failed, "did not finish in 30 seconds". Clear every timer.

- [x] **Step 1: write these tests, one at a time.** Use `t.mock.timers`, so no test
  waits 30 seconds.

  | Test | Must be true |
  |---|---|
  | runs the checks one after another, in order | The second starts only after the first ends |
  | carries on after a failure | The first throws `Error('broken')`. `[failed "broken", passed]`, with the first `id` right |
  | fails a check that never answers | After 31 seconds: Failed, "did not finish in 30 seconds". The next check still runs |
  | keeps the check's own words when time runs out | It answers Failed, "did not finish in 30 seconds. X may still be here" on abort. That is shown |
  | never passes a late check | It answers Passed after the abort. Still Failed |
  | hides the home folder | Home is `/home/maya`. "cannot open /home/maya/a and /home/maya/b" becomes "cannot open ~/a and ~/b", for returned and thrown messages |
  | runs only once | A second `start()`, during or after the first, is refused with "The checks have already been started". No check runs again |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Run the checks in order with a time limit`

### Task T7: the facts at the top

**Files:** `src/system-facts.js`, `test/system-facts.test.js`

**Gives later tasks:**
`systemFacts({ appVersion, platform, arch, macVersion, readOsRelease, noSandbox, now })`
gives a promise of `{ appVersion, system, build, sandbox, when }`, all text.
`readOsRelease()` gives a promise of the text of `/etc/os-release`.

- [x] **Step 1: write these tests, one at a time.**

  | Test | Must be true |
  |---|---|
  | names the Mac version | `system` is `macOS 15.3`. `readOsRelease` is never called |
  | names the Linux version | `PRETTY_NAME="Ubuntu 22.04.5 LTS"` gives `Ubuntu 22.04.5 LTS`, with or without the quotes |
  | says when Linux cannot be named | Reading fails, or there is no `PRETTY_NAME`: `Linux, version unknown` |
  | names the build | `darwin arm64`: `Apple chip`. `darwin x64`: `Intel Mac`. `linux x64`: `64-bit Linux`. Anything else: the two values, such as `linux arm64` |
  | says if the sandbox is on | `noSandbox` true gives `OFF`, false gives `ON` |
  | writes the date and time | `new Date(2027, 0, 14, 14, 5)` gives `14 Jan 2027, 14:05`, and `new Date(2027, 8, 3, 9, 7)` gives `3 Sep 2027, 09:07` |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.
  Use a fixed list of month names, so the computer's language makes no difference.

**Commit:** `Work out the facts shown at the top`

### Task T8: the words on the screen

**Files:** `src/screen-text.js`, `test/screen-text.test.js`

**Gives later tasks:** four functions and one sentence. `stage` is `'ready'`,
`'checking'` or `'done'`. `answers` is `{ 'put-back', blur, sound }`, each `'yes'`,
`'no'` or missing. `results` is T6's list, or `[]` before then. This file imports
nothing, because it also runs in the page.

| Function | Gives |
|---|---|
| `headerText(facts)` | `{ title, version, facts }`, from T7's shape |
| `startButton(stage)` | `{ text, disabled }` |
| `checkRows(results)` | Four of `{ id, label, status, word, detail }` |
| `questionRows({ stage, results, answers })` | Three of `{ id, label, status, word, detail, canAnswer }` |
| `startErrorText(message)` | One sentence |
| `INTRODUCTION` | "This makes a test file and a mainframe-practice folder in your home folder. It changes nothing already there." |

`status` is one of the three check results, or `'waiting'`. The page uses it to choose
a colour. Labels are exactly those in the spec's "What the owner sees".

- [x] **Step 1: write these tests, one at a time.**

  | Test | Must be true |
  |---|---|
  | writes the header | `MAINFRAME LAB TEST`, `version 0.1.0-lab-test-1` and `macOS 15.3 · Apple chip build · sandbox ON · 14 Jan 2027, 14:05` |
  | labels the button | ready: `Start checks`, on. checking: `Checking…`, off. done: `Checks finished`, off |
  | shows empty rows before results | Four rows in order, `status` waiting, `word` and `detail` empty |
  | shows each result | `PASSED`, `FAILED` and `NOT CHECKED`, with the details |
  | waits for answers | blur and sound: `Waiting for you`, `canAnswer` true, at every stage |
  | shows answers | yes gives passed and `PASSED`. no gives failed and `FAILED`. `canAnswer` stays true, so it can be changed |
  | asks about the test file only if it reached the trash | Before done: `Waiting for the checks`, `canAnswer` false. Trash passed: `Waiting for you`, true. Otherwise: not-checked, `NOT CHECKED`, "the file did not reach the trash", false |
  | explains a start error | `startErrorText('broken')` is "The checks could not run: broken" |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Turn results into the words on the screen`

### Task T9: the Linux start file

**Files:** `linux/start-mainframe-lab-test` (with run permission),
`test/linux-start-file.test.js`

**What it does:** a plain `#!/bin/sh` script. It reads the three settings in the
spec's table under `${MAINFRAME_SETTINGS_FOLDER:-/proc/sys}`. The variable is there so
tests can use a stand-in. It starts `mainframe-lab-test` from its own folder, adding
`--no-sandbox` only if a setting says blocked. If the app closes with an error, it
prints "The Mainframe lab test closed with an error (number N)." and ends with the
same number. It never uses `sudo` or changes a setting.

- [x] **Step 1: write these tests, one at a time.** Each copies the script into a
  temporary folder beside a stand-in app, which writes down what it was given and
  ends with a chosen number. They run on Mac and Linux.

  | Test | Must be true |
  |---|---|
  | starts normally when nothing blocks | Settings `0`, `1` and `1000`. Nothing passed to the app |
  | starts normally when settings are missing | Empty folder. Nothing passed |
  | turns the sandbox off for each block | Three cases, each with one setting blocked. `--no-sandbox` passed |
  | works from any folder | Started from elsewhere, in a folder called `Maya's downloads é` |
  | explains an error | The app ends with 7. The message above with 7, and the script ends with 7 |
  | says nothing when all is well | The app ends with 0. No output |
  | can be run | The file in the project has run permission |

- [x] **Step 2: see each fail, then write the script** until all pass.

**Commit:** `Add the Linux start file`

### Task T10a: what the window may load

**Files:** `src/window-rules.js`, `test/window-rules.test.js`

**Gives later tasks:** `isAllowedUrl(url, appFolder)` gives true or false.

- [x] **Step 1: write these tests, one at a time.** `appFolder` is
  `/Apps/Maya's é/app/src`. Build good addresses with `pathToFileURL`.

  | Test | Must be true |
  |---|---|
  | allows the app's own files | `window/index.html` inside `appFolder`: true |
  | refuses other files | `/etc/passwd`, `/Apps/Maya's é/app/src-other/x.js`, and a path using `..` or `%2e%2e` to get out: false |
  | refuses everything else | `https://example.com`, `http://localhost`, `ws://x`, `data:text/html,x`, `blob:x`, `file://server/x`, `not an address`, `''`: false, without throwing |

- [x] **Step 2: see each fail, then write the code** until all pass at 100% coverage.

**Commit:** `Decide what the window may load`

### Task T11: the lab instructions

**Files:** `docs/lab-test.md`

Written for the owner standing at a lab computer. No code, so no test.

- [x] **Step 1: write it** from the spec's "Lab instructions" and "If a result is
  bad", in this order:
  1. Which file to download for which computer, using the three names from the spec.
  2. "Rehearse first" on the owner's Mac, marked as not a lab result.
  3. The spec's seven steps, with exact words, commands and folders.
  4. What to do about a bad result: the spec's table.
  5. A results table for each computer (rehearsal, lab Mac, lab Linux). Every cell
     starts as "not checked". Rows: system version, downloaded from the release,
     opened with an ordinary account, sandbox, shell, trash, practice folder, saved
     progress, test file put back, blur smooth, sound heard, photo taken, cleaned up,
     exact words of any refusal.
  6. A line for the owner's approval, also "not checked".

**Done when:** every step and row of those two spec sections can be found in it.
**Commit:** `Write the lab instructions`

---

## Wave 3

### Task T10b: the page

**Files:** `src/window/index.html`, `src/window/window.css`, `src/window/window.js`

**Uses:** everything T8 gives, imported from `../screen-text.js`, and
`window.labTest`, made by T10c: `getFacts()` gives a promise of T7's facts, and
`startChecks()` gives a promise of T6's results.

`window.js` is left out of coverage, so it must make no decisions. It asks
`screen-text.js` for words and puts them on the page. If a choice turns up, move it to
`screen-text.js` with a failing test first. The browser gate below checks this task.

- [x] **Step 1: write the page.**
  - Everything fits in 900 × 640 without scrolling, with long details included.
  - A `Content-Security-Policy` line in the page (a list of what it may load):
    `default-src 'none'; script-src 'self'; style-src 'self'`. So no code or styles
    written inside the HTML.
  - Load `window.js` as a module. Put words on the page with `textContent`, never
    `innerHTML`, because details can contain any text.
  - There is nowhere to type.
- [x] **Step 2: write the look.** Soft coloured shapes drift slowly, for ever, behind
  three panels with `backdrop-filter: blur(...)`. One panel is behind the results.
  Text sits on a nearly solid panel. Keep colours and timings together as named values
  at the top of `window.css`. Ignore the "reduce motion" setting, with a comment
  saying why.
- [x] **Step 3: write the buttons.** Start, Yes and No for each question, and Play. If
  `getFacts` or `startChecks` fails, show `startErrorText(error.message)`.
- [x] **Step 4: write the tone.** Only when Play is pressed: one second, 440 Hz, volume
  0.1, fading in and out to avoid clicks, made with `AudioContext`. Keep the numbers
  together at the top.
- [x] **Step 5:** `node_modules/.bin/eslint src/window` succeeds.

**Commit:** `Add the lab test page`

### Task T10c: the connection to Electron

**Files:** `src/main.js`, `src/preload.cjs`

**Uses:** T2 to T7 and T10a, with the names given there.
**Gives T10b:** `window.labTest`, as described there.

Both files are left out of coverage, so they make no decisions.

- [x] **Step 1: write `src/preload.cjs`.** Use `contextBridge.exposeInMainWorld` to
  offer `labTest` with only `getFacts` and `startChecks`. They call
  `ipcRenderer.invoke` with `'get-facts'` and `'start-checks'`, and pass nothing on.
- [x] **Step 2: write `src/main.js`.** It must:
  - Set the settings folder to `mainframe-lab-test` inside `app.getPath('appData')`,
    before the app is ready.
  - Build the runner once, with checks in the order shell, trash, practice folder,
    saved progress. Give them `os.homedir()`, `os.tmpdir()`, `process.platform`,
    `app.getPath('userData')`, `shell.trashItem` and
    `() => randomBytes(4).toString('hex')`.
  - Answer `'start-checks'` with `runner.start()`, ignoring anything sent with it.
  - Answer `'get-facts'` with `systemFacts(...)`, then print
    `Lab test window is ready`. Take `noSandbox` from
    `app.commandLine.hasSwitch('no-sandbox')`, and `macVersion` from
    `process.getSystemVersion()`.
  - Open one window, 900 × 640 inside, with `contextIsolation: true`,
    `sandbox: true`, `nodeIntegration: false` and the preload file.
  - Before loading the page: cancel every request that fails
    `isAllowedUrl(details.url, import.meta.dirname)`, using
    `webRequest.onBeforeRequest`. Refuse all permissions with both
    `setPermissionRequestHandler` and `setPermissionCheckHandler`. Refuse new windows
    with `setWindowOpenHandler`. Stop every `will-navigate`.
  - Load the page with `loadFile`, using a path built from `import.meta.dirname`, so
    it matches the folder in the rule above.
  - Close the app when its window closes.
- [x] **Step 3:** `node_modules/.bin/eslint src/main.js src/preload.cjs` and
  `node --check` on both succeed. Do **not** open the app. T14c's Build stage does.

**Done when:** a reader can match every line above, and every line of the spec's
"Limits on the window", to the code. The wave's review checks this.
**Commit:** `Connect the checks to the window`

### Task T12: the whole-app safety test

**Files:** `test/whole-app-safety.test.js`

This is the proof that the app never changes a file it did not make. It joins the
real T2 to T6 parts, with a temporary home folder, settings folder, temporary folder
and stand-in trash, and the real shell.

- [x] **Step 1: write these tests.** Compare every name, content, size and changed
  time before and after.

  | Test | Must be true |
  |---|---|
  | leaves a full home folder alone | Home holds `essay.txt`, `.bash_history`, `.zsh_history`, `Photos/cat.jpg` and `mainframe-practice/notes.txt`. All unchanged. Statuses: passed, passed, not-checked, passed. The trash holds only the test file |
  | leaves an empty home folder empty | All four pass. Home, settings and temporary folders are empty |
  | leaves only its own file when the trash fails | One new thing in home: the named test file |
  | leaves a file with the test file's name alone | Unchanged. The trash check is not-checked. The other three pass |

- [x] **Step 2: prove the tests can fail.** The parts already exist, so these may pass
  first time. In a temporary copy of the project, make the trash check overwrite an
  existing file, and see the last test fail. Report the output. Never do this in the
  worktree.

**Commit:** `Prove the app leaves other files alone`

### Extra gate for wave 3: look at the page

The main session does this. It is a normal browser with made-up results, not the app.

1. Serve only the app's source, only to this computer:
   `python3 -m http.server 8123 --bind 127.0.0.1 --directory src`
2. In the Playwright browser at 900 × 640, add a stand-in `window.labTest` before the
   page loads (`page.addInitScript`), then open
   `http://127.0.0.1:8123/window/index.html`.
3. Look at screenshots of each: before starting, checking, all passed, a mixture of
   failed and not checked with long details, trash failed (the put-back question
   cannot be answered), and `startChecks` refused.
4. Check that nothing scrolls or is cut off, Start works once, answers can be changed,
   Play causes no error, the shapes move between two screenshots, the panels are
   frosted, and the console shows no errors.
5. Stop the server.

Report "is the blur smooth" and "does the sound play" as **not checked: owner only**.

---

## Wave 4

### Task T13: the packaging command

**Files:** change `package.json`, `CLAUDE.md` and
`docs/specs/phase-1-lab-test-app.md`

- [x] **Step 1: see it fail.** `npm run package` says the script is missing.
- [x] **Step 2: add two scripts:**

  ```json
  "package": "electron-packager . mainframe-lab-test --out=out --overwrite --no-asar --ignore='^/(?!(src|node_modules)(/|$)|package\\.json$)' --ignore='^/node_modules/node-pty/(prebuilds/win32|third_party|deps)' && cp linux/start-mainframe-lab-test out/mainframe-lab-test-*/",
  "postpackage": "[ \"$(uname)\" != Darwin ] || (codesign --force --deep --sign - out/mainframe-lab-test-darwin-*/mainframe-lab-test.app && codesign --verify --deep --strict out/mainframe-lab-test-darwin-*/mainframe-lab-test.app)"
  ```

  - `--no-asar` keeps the shell helper a real file.
  - The first `--ignore` packs only `src`, `node_modules` and `package.json`. The
    second leaves out about 60 MB of Windows files.
  - Building tools are left out by the packager itself.
  - On a Mac, the copied start file sits beside the app and is not put in the zip.
- [x] **Step 3: run `rm -rf out && npm run package`** on the owner's Mac. Expect
  success, then check without opening the app:
  - `codesign --verify --deep --strict --verbose=2` on the app says
    `valid on disk` and `satisfies its Designated Requirement`.
  - `Contents/Resources/app` holds only `src`, `node_modules` and `package.json`, and
    there is no `app.asar`.
  - Both `spawn-helper` files have run permission.
  - Inside its `node_modules`, only `node-pty` and `node-addon-api` hold any files.
    The packager also leaves some empty folders starting with `@`. They are harmless.
- [x] **Step 4: update the documents.** Add `npm run package` to "Commands" in
  `CLAUDE.md`. In the spec's "Packaging", change only "(`asar` stays off, its
  default)" to "(`asar` is switched off with `--no-asar`)". The owner approved this.

**Commit:** `Add the packaging command`

### Task T14a: try the packed shell

**Files:** `test-packed/shell.js`

**Used as:** `node test-packed/shell.js <folder holding the app's files>`. T14c runs
it with the packed Electron in place of `node`.

**What it does:** import `src/checks/start-shell.js` and `src/checks/shell.js` **from
the folder given**, so the packed `node-pty` is the one tried. Run the shell check
with the system's temporary folder. Print `process.versions.electron` and the result.
End with 0 only if it Passed, otherwise 1.

- [x] **Step 1: see it fail.** Write only the import. Give it an empty temporary
  folder, and expect an error naming the missing file and a non-zero ending.
- [x] **Step 2: finish it.** Given `.`, it prints a passed result and ends with 0.
  Given the empty folder, it still ends with 1.

**Commit:** `Add a script that tries the packed shell`

### Task T14b: try the packed window

**Files:** `test-packed/window.js`

**Used as:** `node test-packed/window.js <command that opens the app>`

**What it does:** start the command in its own process group (`detached: true`) and
copy its output to the screen. When a line is exactly `Lab test window is ready`,
stop the whole group with `process.kill(-child.pid, 'SIGKILL')` and end with 0. End
with 1, with a reason, if the command closes first, cannot start, or takes more than
60 seconds. Stop the group then too. The limit can be changed with the environment
value `WINDOW_LIMIT_MS`, so it can be tried quickly.

- [x] **Step 1: see each case, using stand-in shell scripts in a temporary folder.**
  Never use the real app.

  | Stand-in | Must happen |
  |---|---|
  | Prints the line, then sleeps with a child process | Ends with 0. Both processes are gone |
  | Prints something else and closes | Ends with 1, "closed before it was ready" |
  | Prints nothing, with a limit of 500 | Ends with 1, "was not ready in time". Process gone |
  | Does not exist | Ends with 1, with the reason |

  Run the first case against an empty script to see it fail before writing the code.

**Commit:** `Add a script that tries the packed window`

---

## Wave 5

### Task T14c: the GitHub workflow

**Files:** `.github/workflows/build.yml`

Action versions checked on 28 December 2026: `actions/checkout@v7`,
`actions/setup-node@v7`, `actions/upload-artifact@v7` and
`actions/download-artifact@v8`. Use no others.

- [x] **Step 1: write the workflow.** It runs `on: push`, for branches and tags. At
  the top: `permissions: contents: read`. Every job has `timeout-minutes: 20`, and
  every checkout has `persist-credentials: false`. Use Node `24`.

  **`check`**, on `ubuntu-22.04` and `macos-26-intel`, with `fail-fast: false`:
  `npm ci`, `npm run lint`, `npm test`. On Linux, `npm ci` compiles `node-pty` using
  the Python and C++ compiler already on that computer.

  **`build`**, with `needs: check` and `fail-fast: false`:

  | Runs on | Archive |
  |---|---|
  | `macos-26` | `mainframe-lab-test-mac-apple.zip` |
  | `macos-26-intel` | `mainframe-lab-test-mac-intel.zip` |
  | `ubuntu-22.04` | `mainframe-lab-test-linux.tar.gz` |

  Steps: `npm ci`, `npm run package`, then the commands below for that system. They
  try the **unpacked download**, not the build folder, so a lost permission or link is
  caught. Then keep the archive with `upload-artifact`, using its file name as the
  name, `if-no-files-found: error` and `compression-level: 0`.

  ```bash
  # Mac. ARCHIVE is the name in the table.
  TRY="$RUNNER_TEMP/try"; mkdir "$TRY"
  ditto -c -k --keepParent out/mainframe-lab-test-darwin-*/mainframe-lab-test.app "$ARCHIVE"
  ditto -x -k "$ARCHIVE" "$TRY"
  codesign --verify --deep --strict "$TRY/mainframe-lab-test.app"
  APP="$TRY/mainframe-lab-test.app/Contents/MacOS/mainframe-lab-test"
  ELECTRON_RUN_AS_NODE=1 "$APP" test-packed/shell.js "$TRY/mainframe-lab-test.app/Contents/Resources/app"
  touch "$RUNNER_TEMP/before"
  node test-packed/window.js "$APP"

  # Linux
  TRY="$RUNNER_TEMP/try"; mkdir "$TRY"
  mv out/mainframe-lab-test-linux-x64 out/mainframe-lab-test-linux
  tar -czf "$ARCHIVE" -C out mainframe-lab-test-linux
  tar -xzf "$ARCHIVE" -C "$TRY"
  APP="$TRY/mainframe-lab-test-linux"
  ELECTRON_RUN_AS_NODE=1 "$APP/mainframe-lab-test" test-packed/shell.js "$APP/resources/app"
  touch "$RUNNER_TEMP/before"
  xvfb-run -a node test-packed/window.js "$APP/start-mainframe-lab-test"
  ```

  Last step, for information only and never failing the build: list files in the home
  folder made while the window was open, leaving out GitHub's own `work` folder.
  `find "$HOME" -path "$HOME/work" -prune -o -newer "$RUNNER_TEMP/before" -type f -print 2>/dev/null || true`

  **`release`**, on `ubuntu-22.04`, with `needs: build`,
  `if: startsWith(github.ref, 'refs/tags/lab-test-')`, and the only job with
  `permissions: contents: write`:
  1. Check out. Stop with a clear message unless `0.1.0-$GITHUB_REF_NAME` equals
     `jq -r .version package.json`.
  2. `download-artifact` with `path: downloads` and `merge-multiple: true`. Stop
     unless all three named files are there.
  3. With `GH_TOKEN: ${{ github.token }}`:
     `gh release create "$GITHUB_REF_NAME" downloads/* --verify-tag --prerelease
     --title "Mainframe lab test: $GITHUB_REF_NAME"
     --notes "This is a small test app, not Mainframe. Follow docs/lab-test.md."`

- [x] **Step 2: check what can be checked here.** The file is valid YAML
  (`ruby -ryaml -e 'YAML.load_file(".github/workflows/build.yml")'`). Run the Mac
  commands up to and including `codesign --verify` in a temporary folder. Do **not**
  run `window.js` with the real app. Check the version comparison with `lab-test-1`
  (matches) and `lab-test-2` (stops).

**Commit:** `Build and try the downloads on GitHub`

### The wave 5 gate, with two pauses

1. Run the normal wave gate, up to and including the review. Commit.
2. **PAUSE 1. The owner pushes the branch:** `git push -u origin lab-test-spec`
3. Watch it with `gh run list --branch lab-test-spec` and
   `gh run watch <id> --exit-status`. `check` must pass twice and `build` three times.
   `release` must be skipped. Read the logs and confirm:
   - The coverage table shows 100% on both systems.
   - `test-packed/shell.js` printed Electron 45.8.2 and Passed on all three. This
     proves `node-pty` on Linux and Intel.
   - The ready line appeared on all three. This proves the window opens on Macs.
   - The list of files made while the window was open. If there are any outside the
     settings folder, tell the owner. The spec says it touches nothing else, so the
     owner decides whether to change the app, or the spec and cleaning-up steps.
4. If something fails, find the cause, fix it with a failing test first where a test
   can catch it, rerun the gate and commit. Then ask the owner to push again.
5. **PAUSE 2. The owner makes and pushes the tag**, only once step 3 has passed:
   `git tag lab-test-1 && git push origin lab-test-1`
6. Watch that run. All stages must pass, including `release`. Check
   `gh release view lab-test-1`: it is a pre-release with exactly the three files.
7. If the tagged build turns out wrong, never move the tag. Fix it, set the version to
   `0.1.0-lab-test-2`, and repeat both pauses with `lab-test-2`.

---

## Milestone gate

Run the wave gate once more on the finished branch. "The packed app builds and opens"
is met by the Build stage. Then fill in this table. **Owner-only items stay "not
checked" until the owner has done them. Never report them as passed.**

| # | Done when | How | Who | State |
|---|---|---|---|---|
| 1 | Tests pass on both systems with 100% coverage, and only three files left out | `check` stage | Claude, after pause 1 | not checked |
| 2 | GitHub produces all three downloads | `build` stage and the release page | Claude, after pause 2 | not checked |
| 3 | The app never touches a file it did not make | T12, T3 and T4 tests | Claude | not checked |
| 4 | The branch and `lab-test-1` are on GitHub | Both pauses | **Owner only** | not checked |
| 5 | It downloads, unpacks and opens on one Mac and one Linux lab computer, with an ordinary account | `docs/lab-test.md`, steps 1 to 4 | **Owner only** | not checked |
| 6 | Shell, trash, practice folder and saved progress say Passed on both, with a photo of each | Steps 5 and 6 | **Owner only** | not checked |
| 7 | The test file can be put back on both | Step 5 | **Owner only** | not checked |
| 8 | The blur looks smooth and the sound plays on both | Step 5 | **Owner only** | not checked |
| 9 | Any failure followed the spec's table, and the owner approved the result | The results table | **Owner only** | not checked |
| 10 | The owner can explain what the new parts do | In their own words | **Owner only** | not checked |

The rehearsal on the owner's Mac comes before item 5 and is also **owner only**.

When items 1 to 3 pass, stop and give the owner the list of what is left. Phase 2 does
not start, not even its spec, until all ten are done. Then use
`superpowers:finishing-a-development-branch`. The owner decides when to merge.
