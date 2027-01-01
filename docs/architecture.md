# Mainframe: version one architecture

How version one is built, why, and what we decided against. What it must do is
in `docs/requirements.md`.

Decisions marked **(builder's call)** are smaller choices filled in while
writing this document. The owner approves them by approving this document.

## The short version

Mainframe is a desktop app built with Electron and plain JavaScript. You type
into Mainframe's own input line. When you press Enter, Mainframe works out what
the command would do, warns you if needed, and only then passes it to a real
shell. (A shell is the program that reads commands and carries them out.)
Deletes are done by Mainframe itself, which moves files to the trash.

## Goals and limits

- **For:** curious teens who are new to the terminal.
- **Goal:** they finish the missions and can then use the basic commands
  without help, and Mainframe looks good enough that they want to try it.
- **Goal:** the owner can explain how each main part works.
- **It would be a failure if** Mainframe lost someone's real file without
  warning, or if its warnings became so frequent that people stopped reading.
- **Not included:** everything under "Not in version one" in
  `docs/requirements.md`, plus automatic updates and Linux computers with ARM
  processors.

## The parts

```
 WINDOW (what you see and hear)
   input line · output · warnings · animations · music
        |  can only send a short list of requests
        v
 COORDINATOR (passes things along, decides nothing)
        |                          |
        v                          v
 RULES (only think)          HANDS (only do)
   translator                  real shell
   safety check                file look-ups and trash
   missions                    practice folder, saved progress
```

| Part | Its one job | It must never |
|---|---|---|
| **Window** | Show things, play sound, collect typing | Touch files, reach the shell or decide what is safe |
| **Coordinator** | Carry requests between the other parts | Contain rules of its own |
| **Translator** | Turn a friendly phrase into a real command, or say it does not understand | Run anything |
| **Safety check** | Decide whether a command is harmless, destructive or impossible to judge | Read files itself. It is given the facts |
| **Missions** | Decide whether a mission is complete and what comes next | Read files itself. It is given the facts |
| **Hands** | Run the shell, look up files, use the trash, save progress | Decide whether something is allowed |

**Why:** the rules take in facts and return an answer. That means tests can
cover them completely without opening a window. The window cannot skip the safety
check, because only the coordinator can reach the shell.

**Rejected:** putting the rules inside the window. It is slightly simpler, but a
bug in the window could then get around the safety check.

Everything except the window runs in Electron's main process, which is the half
of the app allowed to use the computer.

### What the window may ask for

This is the complete list. Anything else is refused.

- Preview this text, which returns the translation.
- Run this text. The coordinator translates and checks it again itself.
- Answer yes or no to the warning now showing.
- Send these keys to the running program. This works only while a program is
  running, so it cannot be used to type an unchecked command into the shell.
- Tell the shell the new window size.
- Start, leave or reset a mission.
- Read or save progress and sound settings.

### One command from start to finish

Maya types `delete song.mp3`.

1. The translator returns `rm song.mp3`, which appears under the input line.
2. She presses Enter. The hands look up `song.mp3`. The safety check is given
   the command and those facts, and answers "deletes 1 file, ask".
3. The window shows the file and asks. She says yes.
4. The hands look again. If anything changed since the warning, Mainframe shows
   a new warning instead of going ahead.
5. The hands move the file to the trash, and Mainframe says so.
6. In a mission, the window animates the change.

If the translation run at step 2 differs from the one she was shown, nothing
runs and the new one is shown.

## Decisions

### Built with Electron

Electron packs its own copy of the Chrome browser engine and runs JavaScript.

- **Why:** one language throughout, so there is less to learn and explain. The
  same drawing engine on Mac and Linux gives the best chance of the blur and
  frosted layers matching.
- **Cost:** a large download, probably over 100 MB, and more memory.
- **Rejected: Tauri.** It needs a second language, Rust, for commands and files.
  It uses the web engine already on each computer, so the look could differ, and
  there are reports of blur failing on some Linux graphics cards.
- **Rejected: a separate native app for each system.** We would build and
  maintain everything twice.

The window uses plain HTML, CSS and JavaScript with no framework, because one
screen does not need one.

### Commands run in one real shell

Mainframe keeps one shell running behind it, connected through `node-pty`, and
draws its output with `xterm.js`.

- **Why:** folder changes carry over between commands, and full-screen programs
  such as `nano` work. Normal commands work as typed.
- **Rejected: a fresh shell for each command.** `cd` would be forgotten each
  time and full-screen programs would not work.
- **Rejected: writing our own `ls`, `cp` and so on.** Only the commands we wrote
  would work, and learners would meet differences from the real thing.

**Which shell:** the one each system comes with, `zsh` on Mac and `bash` on
Linux.

**Personal settings are not loaded.** Aliases are personal shortcuts that change
what a word means. If someone's settings changed what `ls` does, the safety
check would be wrong about it. Mainframe does copy the list of folders where the
computer looks for programs, so installed tools such as `git` still work. To get
that list it starts the user's normal shell once, out of sight, at launch.

- If that fails or takes more than a few seconds, Mainframe uses the system's
  standard list and says so. **(builder's call)**
- **Rejected: loading everything.** It is familiar for people with customised
  terminals, but no command could then be trusted to mean what it says.

**Knowing when a command has finished:** Mainframe starts the shell with a small
settings file of its own. After each command, it makes the shell report that it
is ready, whether the command worked and which folder it is in. The report
carries a random code chosen at launch, so ordinary output cannot imitate it by
accident. **(builder's call)**

**Limit:** Mainframe checks only what goes through its input line. Once `nano`
or a script is running, keys go straight to that program.

### The safety check sorts every line into four groups

| Group | Example | What happens |
|---|---|---|
| Known to be harmless | `ls`, `cd Music` | Runs straight away |
| Known to delete or overwrite | `rm song.mp3` | Lists the affected files, then asks |
| Cannot tell | `python game.py` | Says it cannot protect you, then asks |
| Not finished | `echo don't stop` | Says what is missing. Nothing runs |

- A line that leaves a quote or a loop open is refused, because the shell would
  wait and join the next line onto it. **Rejected:** asking, because a "yes" would
  leave the shell stuck.
- A command is harmless only if it is on Mainframe's list **and** every option
  used is one Mainframe knows. Everything else is "cannot tell".
  **Rejected:** a list of dangerous commands only, because anything missing from
  it would slip past.
- The "cannot tell" question appears every time. It is one line, answered with
  one key. Delete and overwrite warnings look clearly different and list the
  files.
  **Rejected:** remembering a "yes", because a script can change between runs.
  **Rejected:** letting people trust commands for good, because that slowly
  switches the protection off.
- Protection cannot be switched off.
- If the user defines an alias or function while using Mainframe, defining it is
  "cannot tell". So is any later line that uses it.
- Mainframe works out simple file patterns such as `*.txt` itself, so it can
  list real names. If a line uses anything it cannot work out, such as `$NAME`,
  the line is not harmless. **(builder's call)**

**Hidden deletes are not run.** In `ls | grep old | xargs rm`, the files to
delete are only known while it is running, so they cannot be listed first.
Mainframe refuses the line and asks the user to delete as a separate command.
This applies whenever Mainframe can see that a line deletes or overwrites but
cannot list exactly what. `sudo rm` is one of these. Any other use of `sudo` is
"cannot tell". Mainframe itself never asks for administrator rights.
**(the `sudo` rule is the builder's call)**

### Deletes and overwrites go to the trash

- **Deleting:** Mainframe does not run `rm` or `rmdir`. After a "yes", it moves
  the files to the computer's normal trash and prints a note saying so. The user
  still types and learns the real command.
- If the real command would have failed, such as `rm` on a folder without `-r`,
  Mainframe deletes nothing and explains the same problem. **(builder's call)**
- **Overwriting:** for `cp`, `mv` and `>`, the old version goes to the trash
  first, and then the real command runs. If that command fails, Mainframe says
  that the old version is in the trash. Adding to the end of a file with `>>`
  does not overwrite, so it does not ask.
- **If the trash is unavailable**, such as on some network folders, Mainframe
  refuses and says why. It never erases for good instead.
- If only some files could be moved, Mainframe stops and lists what was and was
  not moved. **(builder's call)**
- **Rejected:** a warning alone for overwrites, because one hasty "yes" would
  lose the work.

The trash itself comes from Electron (`shell.trashItem`), which reports an error
if the move fails. On Linux it relies on tools that come with the desktop, so
the lab test must check it.

### Friendly words

- Pressing Enter runs the real command shown underneath, and the history shows
  that real command. **Rejected:** making the phrase only a hint, because it
  would make friendly words feel pointless.
- Version one has a small set of phrases, matched by written rules, with no
  internet.
- A line is friendly only if the **whole line** matches a phrase. This matters
  because words such as `find` and `make` are also real commands.
- If a line is neither a phrase nor starts with a real command, Mainframe says
  it does not understand and runs nothing.
- Translated commands go through the same safety check as typed ones.
- File names with spaces or symbols are quoted in the translation, so a name can
  never turn into part of a command. **(builder's call)**

The translator can be swapped because it has one fixed shape: text goes in, and
either a command or "not understood" comes out.

### Missions

- **Practice folder:** a visible folder in the user's home folder called
  `mainframe-practice`. Learners can open it in Finder or their file manager and
  see that their commands really worked. **Rejected:** a hidden folder, because
  missions would feel separate from the real computer.
- **Setup:** each mission has a subfolder. If it already exists, Mainframe asks,
  moves the old one to the trash and starts fresh.
- **Checking:** a mission is complete when the files end up right, not when one
  exact command was typed. "Where am I" and "list" change no files, so those
  check the command. A mission can also accept only the real command once it has
  been taught.
- **Animation:** Mainframe compares the practice folder before and after each
  command and animates what really changed. If nothing changed, nothing moves.
  Version one animates only in missions.
- **First set:** where am I, list, change folder, make a folder, copy, move,
  rename and delete.
- Warnings stay on during missions.
- Mission content is kept as data, separate from the code that checks it.
  **(builder's call)**
- Progress and sound settings are saved in one small file in the app's usual
  settings folder. If that file is damaged, Mainframe says so, keeps a copy and
  starts fresh. **(builder's call)**

### Look

- Colours, images, music choices and timing numbers live together in one theme
  folder, so they can be swapped later.
- Command text sits on a calm, nearly solid panel. Effects stay behind it.
- Animations are short and never block typing.
- If the computer is set to reduce motion, animations are replaced by a simple
  fade. **(builder's call)**
- Lettering uses a font whose licence allows it to be packed inside an app. The
  reference image is for mood only, and none of its artwork is used.

### Music

- **Source:** two or three ready-made tracks marked CC0, packed inside the app.
  CC0 means the musician has given up their rights, so anyone may use and share
  the track.
- **Off until the user turns it on**, because a lab computer suddenly playing
  music in class would be embarrassing. Mute and volume are then remembered.
- `CREDITS.md` lists each track's page, its licence and when that was checked.
- The owner picks the tracks by ear when sound is built. Starting points, not
  yet listened to:
  [Residual World](https://opengameart.org/content/residual-world-4-game-audio-samples-cc0),
  [Outer Space Loop](https://opengameart.org/content/outer-space-loop) and
  [Claimed by the Void](https://opengameart.org/content/claimed-by-the-void).
- **Rejected: music created by the app.** Making it sound good is a project of
  its own.
- **Rejected for now: music made for Mainframe.** The app would have to wait for
  it. It can replace these tracks later.
- **Rejected: sites with their own licence rules**, such as Pixabay, which limits
  passing its music on by itself.

### Installing without administrator rights

There is no installer. Users download, unpack and open. Mainframe never contacts
the internet, so updating means downloading a new copy.

| System | Download | First launch |
|---|---|---|
| Mac, Apple chip or Intel | One `.zip` for each | Allow it in System Settings > Privacy & Security, "Open Anyway" |
| Linux, 64-bit Intel or AMD | `.tar.gz` | Run the start file |

**Mac: we start without Apple's paid approval.** Apple blocks apps from
unregistered developers until the user allows them and enters a password.
Whether an ordinary lab account can do that is **unknown**, so the lab test must
check it. If it cannot, we register for about $99 a year, which needs a legal
adult as the account holder. The app itself would not need a redesign.

- **Rejected: registering from the start.** It costs money and adds steps before
  we know we need it.

**Linux: we use the sandbox where it is allowed.** The sandbox is a locked box
around the window. Recent Ubuntu versions stop downloaded apps from creating it
unless an administrator allows it. A small start file checks, and starts
Mainframe without the sandbox only where it is blocked. The About screen says
when it is off.

- **The risk:** the window shows text from commands and files, so a serious bug
  in the browser engine could do more harm with the sandbox off.
- **What limits it:** the window loads only files packed inside the app, has no
  internet access and can send only the requests listed above. These hold with
  or without the sandbox.
- **Rejected: insisting on the sandbox.** Mainframe would not open on those
  computers.
- **Rejected: AppImage**, a common single-file format. It can need an extra
  system component, and meets the same sandbox block.

### Building the downloads

GitHub's build computers (GitHub Actions) make the Mac and Linux versions when
the owner pushes. Each version is built on its own system, because `node-pty`
includes ready-made files for Mac but must be compiled for Linux. Linux is built
on the oldest version GitHub offers, because programs built on a new Linux often
will not open on an older one.

- **Rejected: building by hand on a Linux computer.** The steps would have to be
  repeated each time and that machine kept set up.

## Dependencies

The owner has approved these. Any other needs asking first.

| Name | Used | What it saves us writing |
|---|---|---|
| Electron | In the app | The window, drawing, sound and trash |
| `node-pty` | In the app | The connection to a real shell |
| `xterm.js` | In the app | Drawing terminal output and full-screen programs |
| `c8` | Building only | Measuring test coverage, including files no test loads |
| `@electron/packager` | Building only | Turning the code into apps for Mac and Linux |
| `eslint` | Building only | Spotting mistakes without running the code |
| `@eslint/js` | Building only | Spotting mistakes without running the code |

Tests use the runner built into Node, so that is not an extra dependency. The
lint tool (which spots mistakes without running the code) is ESLint, with its
recommended rules and no style rules.

## Testing

- **Rules:** tested by giving them facts and checking the answer. Time and
  randomness are passed in.
- **Hands:** tested against real files, only in temporary folders the test
  created. The trash is passed in, so tests use a stand-in and never fill the
  real trash.
- **Shell:** tested with a real shell started in a temporary folder.
- **Coordinator:** tested with stand-ins for the window, shell and trash.
- **Left out of coverage:** only thin files that must touch the window, sound or
  input, or call Electron directly. Each is named in the coverage settings with
  the reason. Coverage is 100% for everything else.
- The safety check also has a list of tricky lines that must never be called
  harmless, such as `ls > essay.txt` and `find . -delete`.

## The early lab test

The first thing built is a tiny test app, before any missions or artwork. The
owner runs it on one Mac and one Linux lab computer with an ordinary account. The
owner has already run some downloaded program on a lab computer, but that does not
prove ours will open.

1. It downloads, unpacks and opens without an administrator.
2. It runs `pwd` in a real shell.
3. A test file it created reaches the trash and can be put back.
4. It can make the practice folder and save progress.
5. Frosted blur and movement run smoothly.
6. Sound plays.

The screen shows each result as passed or failed, so the owner can take a photo.
It also shows the system version and whether the sandbox is on. The app can
check items 2 to 4 itself, except putting the file back. The owner judges the
rest.

If something fails, that part of this document is reconsidered before anything
is built on it.

## Not known yet

| Question | What settles it |
|---|---|
| Can an ordinary lab account open an unregistered Mac app? | Lab test, item 1 |
| Do the lab's Linux computers block the sandbox, and does our start file handle it? | Lab test, item 1 |
| Does the trash work with the lab's home folders? | Lab test, item 3 |
| Is the blur smooth on lab computers? | Lab test, item 5 |
| Which music tracks and font? | The owner chooses when look and sound are built |

## Suggested requirements now confirmed

The owner confirmed every line marked "(suggested)" in `docs/requirements.md`:
the two measures of success, the first missions, the practice folder, saved
progress, the small set of phrases, not guessing, normal commands working as
typed, protection that stays on, asking when unsure, never asking for
administrator rights, and short animations.
