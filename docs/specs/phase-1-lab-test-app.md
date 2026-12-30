# Phase 1 spec: lab test app

What the lab test app does, how it is built, and how we know phase 1 is finished.
It follows `docs/architecture.md` ("The early lab test") and `docs/roadmap.md`
("Phase 1: Lab test app").

**Status:** approved by the owner when committed.

Decisions marked **(owner)** were made by the owner while this was designed.
Smaller choices marked **(builder's call)** are approved by approving this
document.

## The short version

This is a tiny app the owner opens on one Mac and one Linux lab computer. One
screen shows whether the things Mainframe depends on work there: a real shell,
the trash, making folders, saving, smooth blur and sound.

**Why:** if a lab computer blocks one of these, we want to know before building
Mainframe on top of it.

**Goals**
- A clear answer for each thing we depend on, recorded in one photo.
- A project setup, GitHub builds and a Linux start file that Mainframe keeps.

**Not included:** typing commands, artwork, real music, missions, a warning
system or `xterm.js`, which nothing here needs. The test screen and its checks
are thrown away after this phase.

**It would be a failure if** the app changed a file it did not create, or showed
"Passed" for something that did not work.

## What the owner sees

```
 MAINFRAME LAB TEST   version 0.1.0-lab-test-1
 macOS 15.3 · Apple chip build · sandbox ON · 14 Jan 2027, 14:05
 ----------------------------------------------------------
 This makes a test file and a mainframe-practice folder in
 your home folder. It changes nothing already there.
 [ Start checks ]

 Shell runs pwd              PASSED
 Test file reaches trash     PASSED   mainframe-lab-test-7f3a9c21.txt
 Practice folder             PASSED   made, then removed
 Saved progress              PASSED

 Can you put the test file back?      [Yes] [No]
 Is the moving blur smooth?           [Yes] [No]
 Did you hear the sound? [Play]       [Yes] [No]
```

1. The app opens and shows the facts at the top. No check has run yet.
2. The owner presses **Start checks**. The button is switched off and says
   "Checking…". The four automatic checks run one after another, then all four
   results appear.
3. The owner answers the last three. An unanswered one says "Waiting for you".
   Yes shows PASSED and No shows FAILED. An answer can be changed.
4. The owner takes a photo. Answers are not saved anywhere else.

- Everything fits in one window without scrolling, so one photo is enough.
- To run the checks again, close the app and open it again.
- "Can you put the test file back?" can be answered only if the file reached the
  trash. Otherwise it says "Not checked: the file did not reach the trash".
- **The blur:** soft coloured shapes drift slowly behind three frosted panels, one
  of them behind the results. Text sits on a nearly solid panel. The colours are
  placeholders, not the final look.
- **The sound:** a quiet one-second tone the app makes itself, only when Play is
  pressed. **Rejected:** a sound file, because there would be a licence to track.
- **The computer's "reduce motion" setting is ignored here**, because movement is
  what is being tested. **(builder's call)**

**Rejected: running the checks as soon as the app opens.** The owner should see
what will be created first.
**Rejected: showing a measured frame rate.** The owner judges smoothness, and the
backup plan does not depend on a number. **(builder's call)**

## The checks

Every check gives one of three results:

| Result | Meaning |
|---|---|
| Passed | It was done, and looking afterwards proved it |
| Failed | It did not work. The reason is shown beside it |
| Not checked | It could not be tried. The reason is shown beside it. **This never counts as passed** |

One failure never stops the others. Each check has 30 seconds, then fails with
"did not finish in 30 seconds". Any part of the home folder's path in a message
is shown as `~`, so a photo does not reveal the account name.
**(builder's call)**

### 1. Shell runs `pwd`

Shows that Mainframe can start and talk to a real shell.

- Make a new empty folder in the system's temporary folder.
- Start the system's shell there through `node-pty`, without personal settings:
  `/bin/zsh -f` on Mac, `/bin/bash --noprofile --norc` on Linux.
- Send the fixed text `pwd`. Pass if a whole line of the output is that folder's
  real path. (On a Mac the temporary folder is reached through a link, so compare
  the path after following links.)
- Stop the shell, then remove the temporary folder. This also happens when the
  check fails or runs out of time.
- **Trap:** an interactive `bash` writes to `~/.bash_history` when it closes, even
  without personal settings. That is a file we did not create. So the shell gets
  the temporary folder as its `HOME`, and an empty `HISTFILE`, which turns history
  off. This was tried and confirmed. A test must prove the home folder it is given
  stays unchanged.
- **Rejected:** `bash -c pwd`. Mainframe will use a shell that stays open, so the
  test must too.

### 2. The test file reaches the trash

Shows that deletes can be undone on lab accounts, whose home folders may be on a
network drive.

- Create `mainframe-lab-test-<8 random characters>.txt` directly in the home
  folder. Use the "create only if nothing has this name" way of opening it.
- Its text says what it is and that it is safe to delete.
- Move it with Electron's `shell.trashItem`. Pass if that reports success **and**
  the file is no longer in the home folder.
- If the trash fails, leave the file where it is and show its name, so the owner
  can delete it. Never erase it instead.
- **Rejected:** using a temporary folder. It may be on a different drive from the
  home folder, so it could pass where the home folder fails.

On Linux, Electron asks a desktop tool to do this (`gio`, or `kioclient` on KDE).
If that tool is missing, the check fails, which is what we want to learn.

### 3. The practice folder can be made

- Make `mainframe-practice` in the home folder, in the way that fails if anything
  already has that name.
- **If something is already there:** change nothing, do not look inside, and show
  "Not checked: mainframe-practice was already here". **(owner)**
- Otherwise look to confirm it is a folder, then remove it with an operation that
  works only on an empty folder. Show "made, then removed". **(owner)**
- If it cannot be removed, for example because something was put inside, leave it.
  Show Passed with "made, but still there".
- **Rejected:** leaving it there. A second run could not test anything, and a
  shared computer would keep a leftover.

### 4. Progress can be saved

- Write a small file with a random name in the app's own settings folder, read it
  back, compare, then remove it.
- Pass only if what was read is exactly what was written.
- **Limit:** this does not show whether the lab wipes accounts at logout.

### Facts at the top

- App version, date and time, and which build it is: "Apple chip", "Intel Mac" or
  "64-bit Linux".
- System name and version. On Linux this is `PRETTY_NAME` from
  `/etc/os-release`. If that cannot be read, say "Linux, version unknown".
- **Sandbox:** OFF if the app was started with `--no-sandbox`, otherwise ON.
  Without that switch, the browser engine refuses to open a window when it cannot
  make its sandbox, so an open window means it is on.

## What the app may touch

| What | Where | Afterwards |
|---|---|---|
| Test file | Home folder | In the trash. The owner puts it back, then deletes it |
| `mainframe-practice` | Home folder | Removed by the app, if the app made it |
| Settings folder `mainframe-lab-test`, made by Electron on opening | The system's usual place for app settings | Stays. The owner deletes it |
| Saved progress file | That settings folder | Removed by the app |
| Shell folder | The system's temporary folder | Removed by the app |
| Small Mac files named `com.electron.mainframe-lab-test` | `~/Library/Preferences`, and the Mac's recent documents lists | Stay. The owner deletes any that are there |
| Linux font and graphics caches | `~/.cache/fontconfig` and `~/.cache/mesa_shader_cache` | Stay. Other programs share them, so leave them alone |

Our own code touches nothing else. The last two rows are not made by our code. They
appeared when GitHub's computers first opened the app, and the owner approved listing
them on 29 December 2026. A system may also note in its own records that an app was
opened, as it can for any app. The settings folder has its own name so it never mixes
with the real Mainframe's.

### Limits on the window

- It can ask for only two things: the facts at the top, and "start the checks".
  Neither carries any text, so there is nowhere to type or send a command.
- The checks can be started once each time the app is opened. A second request is
  refused.
- It loads only files packed inside the app. Going to other pages, opening new
  windows, permission requests and all internet requests are refused.
- It keeps Electron's safe defaults: the page is separated from the computer
  (`contextIsolation` and `sandbox` on, `nodeIntegration` off).

These hold whether the sandbox is on or off.

## Changes to `CLAUDE.md`

Both are made during this phase, in the project setup task.

**1. The coverage rule (owner).** The architecture lets thin files that call
Electron directly be left out of coverage. `CLAUDE.md` does not say so yet.
Replace the bullet starting "Only files that must touch the window, sound or
input may be left out" with:

> - Only thin files that must touch the window, sound or input, or that call
>   Electron directly, may be left out. Name each one in the coverage settings,
>   with the reason. Everything around them is still tested at 100%.

**2. The home folder (owner).** The rule says tests and checks never touch the
home folder, but this app exists to try exactly that. Add under "Safety", after
the first bullet:

> - One exception: when a person opens the lab test app, it may create its own
>   test file and `mainframe-practice` in the home folder, and its own settings
>   folder. It never changes anything already there. Automated tests still use
>   only temporary folders.

Claude does not open the real app on the owner's computer. The owner may, and
GitHub's throwaway build computers do. **(owner)**

**Rejected:** keeping the rule unchanged and using only temporary folders. That
would not show whether the lab's home folders work.

## How it is built

### Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen by the owner)** | Each check is a separate file, given what it needs. Thin files connect them to Electron | More files, but every decision is tested and no test can reach real files |
| B | Everything in one main file | Quickest, but cannot be tested without opening the app, which breaks the coverage rule |
| C | Start the real Mainframe and put the checks inside | Builds phase 2 before we know the lab allows it |

### The parts

File names are the builder's call. The plan may adjust them.

| File | Its one job | Tested |
|---|---|---|
| `src/checks/shell.js` | Check 1. Given the shell starter and temporary folder location | 100% |
| `src/checks/trash.js` | Check 2. Given the home folder, trash and random name | 100% |
| `src/checks/practice-folder.js` | Check 3. Given the home folder | 100% |
| `src/checks/saved-progress.js` | Check 4. Given the settings folder and random name | 100% |
| `src/run-checks.js` | Run them in order, once, with the time limit. Turn unexpected errors into Failed. Hide the home path | 100% |
| `src/system-facts.js` | Work out the facts at the top from values it is given | 100% |
| `src/screen-text.js` | Turn results and answers into the words shown | 100% |
| `src/main.js` | Open the window, connect the parts | Left out: calls Electron directly |
| `src/preload.cjs` | Pass the two allowed requests to the window | Left out: calls Electron directly |
| `src/window/window.js` | Put words on the page, buttons, tone | Left out: touches the window, sound and input |
| `src/window/index.html`, `window.css` | The page | Not code c8 can measure |
| `linux/start-mainframe-lab-test` | Start with or without the sandbox | Every path tested by running it. c8 cannot measure shell scripts |

**The shape passed between parts:** a check is a function that takes
`{ signal }` and gives back a promise of
`{ id, status, detail }`.
- `id` is `shell`, `trash`, `practice-folder` or `saved-progress`.
- `status` is `passed`, `failed` or `not-checked`.
- `detail` is a short plain sentence, or empty.
- `signal` is a standard `AbortSignal`. `run-checks.js` triggers it when time runs
  out, and the shell check uses it to stop its shell.

`node-pty` is loaded inside the shell check's starter, not when the app opens. If
it cannot load, the screen shows Failed with the reason instead of the app
failing to open.

### Tools and versions

Checked against npm and the official documents while writing this:

| Name | Version | Used for |
|---|---|---|
| Electron | 45.8.2 | In the app. Needs macOS 13 or newer |
| `node-pty` | 1.1.0 | In the app |
| `c8` | 12.0.0 | Building only |
| `@electron/packager` | 20.3.1 | Building only |
| `eslint` | 10.17.0 | Building only. New, approved **(owner)** |
| `@eslint/js` | 10.0.1 | Building only. New, approved **(owner)** |

Exact versions are recorded so every build is the same. Building uses Node 24, the
version inside Electron 45. No other dependency is approved.

**Lint: ESLint with its recommended rules and no style rules.** It is long
established, and each rule has a page explaining the mistake. **Rejected:**
Oxlint, because its main strength is speed, which a small project does not need.
**Rejected:** Biome, because it also brings a layout tool nobody asked for. Add
both ESLint packages to the dependency table in `docs/architecture.md`, and
replace its sentence saying the lint tool is not chosen.

### Commands

The setup adds these, and `CLAUDE.md` lists them under "Commands":

| Command | Does |
|---|---|
| `npm ci` | Install exactly the recorded versions |
| `npm test` | Run all tests with coverage. Fails below 100% for lines, branches, functions or statements, and counts files no test loads |
| `npm run lint` | Run ESLint |
| `npm start` | Open the app. The owner only |
| `npm run package` | Build the app for the current computer |

The coverage settings name the three left-out files with their reasons. They are
JSON, which has no comments, so the reasons go in an extra entry beside the list.
If `c8` rejects that, a small test holds the reasons and fails when a left-out
file has none.

### Packaging

Packaging turns the code into an app someone can download and open.

- `@electron/packager` runs from an npm command, so there is no build code of our
  own to test.
- The app's files are not squeezed into one archive (`asar` is switched off with
  `--no-asar`), because the shell helper must be a real file. **(builder's call)**
- **Trap (Mac):** `node-pty` 1.1.0 ships its `spawn-helper` without permission to
  run. The install step must add it, or no shell will start.
- **Trap (Linux):** `node-pty` has no ready-made Linux files, so it is compiled
  during install. It needs Python and a C++ compiler.
- **Mac signature:** after packaging, sign with a free local signature
  (`codesign --sign -`) and verify it. This is not Apple's paid approval. We
  believe an app with a broken signature may be called "damaged" with no "Open
  Anyway" button. The owner's rehearsal checks this.

| Download | Name |
|---|---|
| Mac, Apple chip | `mainframe-lab-test-mac-apple.zip` |
| Mac, Intel | `mainframe-lab-test-mac-intel.zip` |
| Linux, 64-bit Intel or AMD | `mainframe-lab-test-linux.tar.gz` |

Archives must keep links and run permissions, so use `ditto` for Mac and `tar` for
Linux.

### The Linux start file

Some Linux systems stop downloaded apps from making a sandbox, and the app then
refuses to open. The start file looks at three system settings and decides.

| Setting, under `/proc/sys` | Blocked when |
|---|---|
| `kernel/apparmor_restrict_unprivileged_userns` | `1` (recent Ubuntu) |
| `kernel/unprivileged_userns_clone` | `0` (some Debian systems) |
| `user/max_user_namespaces` | `0` |

- If any is blocked, start with `--no-sandbox`. Otherwise start normally. A
  missing setting is not a block.
- It finds the app beside itself, so it works from any folder.
- If the app closes with an error, print a plain message with the error number.
- It never asks for administrator rights or changes a setting.
- Tests run it in a temporary folder beside a stand-in app, with a stand-in
  settings folder.
- **Rejected:** trying a small sandbox with the `unshare` tool. A system can allow
  that tool and still block our app. **(builder's call)**
- **Rejected:** always using `--no-sandbox`. The architecture keeps the sandbox
  wherever it is allowed.

### GitHub builds

One workflow (a list of steps GitHub runs) starts on every push.

| Stage | Runs on | Does | Needs |
|---|---|---|---|
| Check | `ubuntu-22.04`, `macos-26-intel` | Install, lint, tests with coverage | Nothing |
| Build | `ubuntu-22.04`, `macos-26`, `macos-26-intel` | Package, try the packed app, keep the download | Check, on both |
| Release | `ubuntu-22.04` | Publish the three downloads | Build, all three, and a `lab-test-*` tag |

**The Mac check runs on an Intel Mac**, changed with the owner's approval on
29 December 2026. GitHub was short of Apple-chip Macs: four tries at the check each
gave up after 15 minutes without starting, which also blocked every build. The
Apple-chip download is still built and tried on an Apple-chip Mac before release, but
the tests no longer run on one at GitHub. They run on the owner's Apple-chip Mac.
- **Rejected:** `macos-15`. GitHub says its Apple-chip Macs have the same shortage.
- **Rejected:** only trying again. Every try blocked the other two downloads too.

**Trying the packed app** on GitHub's throwaway computers:
1. Use the packed Electron and packed `node-pty` to run the shell check, and
   require Passed. Setting `ELECTRON_RUN_AS_NODE` lets the app run a script
   without a window.
2. Open the app and wait for it to print "Lab test window is ready". On Linux, go
   through the start file and use `xvfb`, a pretend screen already on that
   computer.

**The release** is marked "pre-release" and says it is a test, not Mainframe. Only
that stage may write to the repository. It uses GitHub's own `gh` tool. The
workflow uses only GitHub's official actions, such as `actions/checkout`.

**Version and tag must match.** For tag `lab-test-1`, `package.json` says
`0.1.0-lab-test-1`. If they differ, the release stops. This makes each photo
traceable to one build. A repeat test uses `lab-test-2`, and so on.

**Known limit:** GitHub retires `ubuntu-22.04` on 17 April 2027, with planned
failures on some days from 23 March. Phase 1 can use it. If a later phase is still
building then, the oldest choice becomes Ubuntu 24.04, and computers on 22.04 may
stop working. The owner should decide what to do before then.

## Getting it onto a lab computer

**The owner downloads it from a GitHub Release (owner).** The repository is
public, so a release needs no sign-in. Both were tried without an account while
writing this: a release file downloaded, and a build-page file was refused.

- **Rejected: GitHub's build pages.** They would mean signing in on a shared
  computer.
- **Rejected as the main way: a USB stick.** Macs mark files downloaded by a
  browser, which triggers Apple's block. A file from a USB stick may not carry the
  mark, so the test could pass where a real download fails.
- **Unknown:** whether the lab can open github.com. If not, use a USB stick to
  learn about the other checks, but record the download as **failed**.

### Lab instructions

This phase writes `docs/lab-test.md` with these steps and a results table for each
computer.

**Rehearse first,** on the owner's Mac with a real release download. It catches
our own mistakes before the lab visit. It does not count as a lab result.

1. **Check the version (owner).** Mac: Apple menu > About This Mac, and note the
   chip. Linux: `cat /etc/os-release` and `uname -m`. We need macOS 13 or newer, or
   Ubuntu 22.04 or a system of similar age, with `x86_64`. If it is older, record
   "too old for this build", stop on that computer and ask what to do.
2. Use an ordinary account. Never type an administrator's password.
3. Open the release page in the browser and download the right file.
4. Unpack it and open it. On Mac, try once, then use System Settings > Privacy &
   Security > Open Anyway. If it asks for a password, use only your own. Write down
   the exact words of any refusal. On Linux, run `./start-mainframe-lab-test` in a
   terminal.
5. Press Start checks. Then put the test file back from the trash, watch the blur
   and play the sound. Answer Yes or No to each.
6. Take a photo of the whole screen.
7. Clean up: delete the test file, the download, the unpacked app and the
   `mainframe-lab-test` settings folder. It is in `~/Library/Application Support`
   on Mac and `~/.config` on Linux. On a Mac, also delete the small files named
   `com.electron.mainframe-lab-test`, if they are there.

The owner keeps the photos. They need not go in the public repository.

## If a result is bad

A bad result is still a useful result, and the roadmap's backup plans apply. Any
change to the architecture needs the owner's approval first.

| Result | Stops the project? | What happens next |
|---|---|---|
| github.com is blocked | Not by itself | Record as failed. The owner decides how lab users would get Mainframe |
| The system is too old | **Yes, until decided** | The owner chooses another lab computer or a change to what we support |
| An ordinary Mac account cannot open it | **Yes, until fixed** | Register with Apple for about $99 a year, with a legal adult as account holder. Then run the lab test again |
| Linux blocks the sandbox, but it opens | No | This is expected. The screen says sandbox OFF |
| Linux will not open it | **Yes, until fixed** | Fix the start file and test again. If it still will not open, the owner chooses between asking the lab to allow it and changing Linux support |
| Shell, practice folder or saving fails | **Yes** | Stop. Reconsider that part of the architecture with the owner |
| Practice folder is "not checked" | **Yes, until checked** | Use an account without that folder, or the owner moves it first. Then run again |
| The trash fails, or the file cannot be put back | No | Phase 3 adds Mainframe's own visible trash folder, used only where the normal trash fails |
| The blur is not smooth | No | Phase 6 uses pictures blurred in advance, and less movement if needed |
| Only the sound fails | No | Find out whether that computer has working sound at all. Mainframe must work without it |

"Stops the project" means phase 2 does not start, not even its spec.

## Done when

Every phase 1 item in the roadmap, turned into a check. Items marked **owner only**
are reported as "not checked" until the owner has done them.

| # | Roadmap item | How it is checked | Who |
|---|---|---|---|
| 1 | Tests pass on both systems, with 100% coverage | The Check stage passes on Mac and Linux. Coverage lists only the three left-out files | Claude, after the owner pushes |
| 2 | GitHub produces all three downloads | The Build stage passes three times, and the release page has three files | Claude, after the owner pushes the branch and tag |
| 3 | The app never touches a file it did not create, and an existing `mainframe-practice` is left alone | Tests fill a temporary home folder with files, a `.bash_history` and a `mainframe-practice` with contents. After all checks, everything there is unchanged except the new test file. Tests also cover a file already using the test file's name | Claude |
| 4 | The builds have been pushed to GitHub | The branch and the `lab-test-1` tag are on GitHub | **Owner only** |
| 5 | It downloads, unpacks and opens on one Mac and one Linux lab computer, with an ordinary account | Lab instructions, steps 1 to 4 | **Owner only** |
| 6 | Shell, trash, practice folder and saved progress say Passed on both, with a photo of each | Steps 5 and 6. "Not checked" is not a pass | **Owner only** |
| 7 | The test file can be put back on both | Step 5 | **Owner only** |
| 8 | Blur and movement look smooth and the sound plays on both | Step 5 | **Owner only** |
| 9 | Any failure followed the table above, and the owner approved the result | The results table in `docs/lab-test.md` is filled in and approved | **Owner only** |
| 10 | The owner can explain what the new parts do (a rule for every phase) | The owner explains it in their own words | **Owner only** |

The milestone also needs the gates in `CLAUDE.md`. "The packed app builds and
opens" is met by the Build stage, because Claude does not open the real app on the
owner's computer.

## What the plan needs

- **Test-driven development is required.** Each test is written first and seen to
  fail for the right reason. Use the test runner built into Node.
- **100% coverage** of lines, branches, functions and statements, except the three
  named files. Both the Mac and Linux branches of a decision are tested on both
  systems, by passing the system name in.
- **Tests use only temporary folders they made**, a stand-in trash, and passed-in
  random names and times. The shell check also runs against the real system shell,
  in a temporary folder.
- **The three left-out files make no decisions.** Any choice moves to a tested
  file.

### What depends on what

| Task | Needs | Main files |
|---|---|---|
| T1 Project setup, lint, coverage and the document changes above | Nothing | `package.json`, lint and coverage settings, `CLAUDE.md`, `docs/architecture.md` |
| T2 Shell check | T1 | `src/checks/shell.js` |
| T3 Trash check | T1 | `src/checks/trash.js` |
| T4 Practice folder check | T1 | `src/checks/practice-folder.js` |
| T5 Saved progress check | T1 | `src/checks/saved-progress.js` |
| T6 Running the checks | T1 | `src/run-checks.js` |
| T7 System facts | T1 | `src/system-facts.js` |
| T8 Screen words | T1 | `src/screen-text.js` |
| T9 Linux start file | T1 | `linux/start-mainframe-lab-test` |
| T10 The window and connections | T2 to T8 | `src/main.js`, `src/preload.cjs`, `src/window/` |
| T11 Lab instructions | T1 | `docs/lab-test.md` |
| T12 Whole-app safety test (item 3) | T2 to T6 | One test file |
| T13 Packaging command | T9, T10 | `package.json` |
| T14 GitHub workflow | T13 | `.github/workflows/` |

| Wave | At the same time | Extra gate, besides the wave gate in `CLAUDE.md` |
|---|---|---|
| 1 | T1 | Tests and lint run, and `npm test` is shown to fail below 100% |
| 2 | T2, T3, T4, T5, T6, T7, T8, T9, T11 | None |
| 3 | T10, T12 | The page is looked at in a normal browser with made-up results, as below |
| 4 | T13 | The Mac app builds on the owner's computer and its signature verifies. It is not opened |
| 5 | T14 | The owner pushes, and all stages pass |

- T2 to T9 can run together because the shape above is fixed here, and each
  changes different files. T1 adds every dependency, so only T13 changes
  `package.json` again.
- **Looking at the page:** the main session opens the page in a browser with a
  stand-in for the two requests. It checks passed, failed, not checked and waiting,
  the frosted movement, and that everything fits. Smoothness and sound are left to
  the owner.
- **Pauses for the owner:** after T14, the owner pushes the branch, then the tag.
  Nobody else pushes.

### To confirm while planning

These are likely but not proved. Settle each before relying on it.

- `node-pty` compiled for Node 24 also loads in Electron 45. It uses an interface
  meant to stay the same between versions, and the Build stage proves it.
- npm may need permission to run `node-pty`'s install steps.
- `c8` accepts an extra entry for the reasons.
- The window opens on GitHub's Mac computers.

## Sources

- [Electron platform support](https://github.com/electron/electron/blob/v45.8.2/README.md#platform-support),
  [`shell.trashItem`](https://github.com/electron/electron/blob/v45.8.2/docs/api/shell.md),
  [trash tools on Linux](https://github.com/electron/electron/blob/v45.8.2/docs/api/environment-variables.md) and
  [sandbox](https://github.com/electron/electron/blob/v45.8.2/docs/tutorial/sandbox.md)
- [`node-pty` 1.1.0](https://github.com/microsoft/node-pty/tree/v1.1.0) and the
  contents of its npm package
- [`@electron/packager`](https://github.com/electron/packager) and
  [`c8`](https://github.com/bcoe/c8)
- [GitHub build computers](https://docs.github.com/en/actions/reference/runners/github-hosted-runners),
  [Ubuntu 22.04 retirement](https://github.com/actions/runner-images/issues/14254) and
  [releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)
- [Ubuntu's sandbox restriction, from Chromium](https://chromium.googlesource.com/chromium/src/+/main/docs/security/apparmor-userns-restrictions.md)
- [Opening apps safely on a Mac, from Apple](https://support.apple.com/en-us/102445)
