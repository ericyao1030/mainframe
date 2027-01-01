# Phase 2a spec: the safety check

How Mainframe decides whether a typed line is safe to run. This is the first half
of phase 2, "Cautious terminal", in `docs/roadmap.md`. It follows
`docs/architecture.md` ("The safety check sorts every line into three groups").

**Status:** approved by the owner when committed.

Decisions marked **(owner)** were made by the owner while this was designed.
Smaller choices marked **(builder's call)** are approved by approving this
document.

## The short version

The safety check takes one typed line and says whether it is harmless, whether it
deletes or overwrites, or whether nobody can tell. It only thinks. It never runs
the line or looks at a file.

**Why:** Mainframe works on real files, and its users are new to the terminal. One
wrong "harmless" could cost someone their homework.

**Goals**
- No line that can delete or overwrite is ever called harmless.
- Everyday commands run without questions, so people keep reading the questions
  they do get.
- The owner can explain every rule.

**Not included:** the window, the shell, `nano`, the About screen (all 2b), looking
up files and the trash (phase 3), and friendly words (phase 4). 2a adds nothing
that can be opened or seen.

**It would be a failure if** a line on the tricky list were called harmless, or if
the rules grew so clever that nobody could say why a line got its answer.

**Its limit:** it guards against accidents, not against someone trying to trick it.
Even so, anything it does not recognise becomes a question.

## Phase 2 is split in two (owner)

| Part | What it is | Depends on the lab? |
|---|---|---|
| **2a (this spec)** | The safety check | Hardly at all |
| **2b (its own spec later)** | The window, the input line, the real shell, `nano`, the About screen, and connecting them to 2a | Heavily |

- **Why:** a bad lab result can hardly touch 2a, and it is small enough to review
  properly.
- **Cost:** there is nothing to type into until 2b. The roadmap also warns that
  mistakes which only show up with a real shell are found later this way. To reduce
  that, 2a's tests run lines in real `zsh` and `bash`, in temporary folders.
- **Rejected:** one spec for all of phase 2. It would be long, and a lab failure
  could mean rewriting much of it.

## The lab test is not done (owner)

The roadmap says nothing in phase 2 starts, not even its spec, until phase 1's list
is complete. On 29 December 2026 the owner made a **one-time exception** so that
phase 2's spec could be written first.

- Phase 1 is merged, but its lab checks are **not done**. Every result in
  `docs/lab-test.md` still says "not checked". This spec marks none as passed.
- The rule itself is unchanged.
- The exception covers this spec and the plan made from it. **Building any code
  needs the owner's yes first if the lab test is still not done.** Whether it also
  covers 2b's spec has not been decided, so ask the owner before starting that.

### What changes if a lab computer fails

| Lab result | Change to 2a | Change to 2b or later |
|---|---|---|
| github.com is blocked | None | The owner decides how lab users get Mainframe |
| A lab computer is too old | Recheck the option tables below on that system's tools | Choose another computer or change what we support |
| An ordinary Mac account cannot open the app | None | Register with Apple (about $99 a year), then test again before 2b |
| Linux will not open the app | None if Linux support stays. If Linux were dropped, the rules still work | Fix the start file, ask the lab, or change Linux support |
| Linux blocks the sandbox, but the app opens | None | Expected. 2b's About screen says so |
| The shell check fails | **Only if the new design uses a different shell.** Then check that shell's special symbols against the safe list | **Stop.** The architecture's "one real shell" must be reconsidered before 2b |
| The practice folder or saving fails | None | Stop and reconsider with the owner. Affects phases 5 and 7 |
| The trash fails | None. 2a refuses deletes and never uses the trash | Phase 3 adds Mainframe's own trash folder |
| The blur is not smooth, or there is no sound | None | Phases 5 and 6 |

## The four answers

| Answer | Example | What Mainframe will do in phase 2 |
|---|---|---|
| `harmless` | `ls -la Music` | Run it straight away |
| `cannot-tell` | `python game.py` | Say it cannot protect you, and ask. Every time |
| `destroys` | `rm song.mp3` | Refuse. Nothing runs |
| `not-finished` | `echo don't stop` | Refuse, and say what is wrong. Nothing runs |

**"Not finished" is new (owner).** The architecture has three groups. When a quote
is left open, a shell waits for more, and the next line typed would join onto the
old one instead of being judged by itself. **Rejected:** asking, because the
message would mislead and a "yes" would leave the shell stuck. **Rejected:**
letting people carry on over several lines, because it needs extra window work and
few beginners need it. A line can still be joined with `;`.

**The most serious part decides the whole line.** The order is `not-finished`,
`destroys`, `cannot-tell`, `harmless`. So `ls; rm song.mp3` is refused as a whole.
When two parts are equally serious, the one furthest left is reported.
**(builder's call)**

**The rules are the same on Mac and Linux (owner).** If something is risky in
either `zsh` or `bash`, it is never harmless in either. The same line gets the same
answer at home and in class. **Rejected:** a set of rules for each shell, which
would allow a little more but double what we test.

### The messages (owner)

| Answer | Reason | Words, with an example filled in |
|---|---|---|
| `destroys` | `deletes` | `rm deletes files. Deleting isn't ready yet, so nothing was run.` |
| `destroys` | `overwrites` | `> can replace a file. That isn't ready yet, so nothing was run.` |
| `cannot-tell` | `unknown-command` | `Mainframe can't tell what python will do, so it can't protect you. Run it anyway?` |
| `cannot-tell` | `unknown-option` | `Mainframe doesn't know what -X does with ls, so it can't protect you. Run it anyway?` |
| `cannot-tell` | `pattern` | `Mainframe can't tell what * will turn into here, so it can't protect you. Run it anyway?` |
| `cannot-tell` | `symbol` | `Mainframe can't work out the $ in this line, so it can't protect you. Run it anyway?` |
| `cannot-tell` | `changed-name` | `ls may not mean what it did when Mainframe opened, so Mainframe can't protect you. Run it anyway?` |
| `not-finished` | `open-quote`, for `'` | `The ' is never closed. For an apostrophe, use double quotes: "don't stop"` |
| `not-finished` | `open-quote`, for `"` | `The " is never closed. Add another " at the end of the words.` |
| `not-finished` | `open-block` | `for starts something that this line never finishes. Put it all on one line.` |
| `not-finished` | `ends-early` | `Something is missing after the last \|.` |
| `not-finished` | `text-block` | `<< needs more than one line, and Mainframe runs one line at a time.` |
| `not-finished` | `too-long` | `This line is too long for Mainframe to check, so nothing was run.` |
| `not-finished` | `control-character` | `This line has a hidden character or a line break in it. Type it again as one line.` |

The owner approved the first message for `deletes`, `overwrites`,
`unknown-command` and the apostrophe. The others follow their style.
**(builder's call)** The words live in one file, so they are easy to change.

## How a line is read

**We write our own small reader. It adds no dependency (owner).** It cuts a line
into commands and words, and notes everything it does not fully understand. A line
can be harmless only if nothing was noted.

### Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen by the owner)** | Our own small reader | Easy to explain, and anything unknown becomes a question. We write and test it, and some innocent lines will ask |
| B | A ready-made reader from npm | Handles complicated lines, but adds a dependency and we would still write every safety rule |
| C | Search the text for dangerous words | Quickest, but `r''m keep.txt` deletes a file and contains no `rm` |

**B was tried.** `sh-syntax` 0.8.7 was the best found. It has `zsh` and `bash`
modes, is 4.3 MB and brings in nothing else. It read the tricky lines, but calls its
own `zsh` mode "experimental and incomplete". It passed on the hidden delete in
`ls *(e:'rm keep.txt':)` as ordinary text, and missed unfinished lines ending in `\`
or using `<<`. The owner chose to add no dependency.

### Words and quotes

- Spaces separate words, except inside quotes.
- Inside single quotes, every character is plain text.
- Inside double quotes, every character is plain text except `$`, `` ` ``, `!` and
  `\`, which are noted.
- Outside quotes, `\` makes the next character plain, as in `My\ Song.mp3`.
- Quotes and `\` are removed before a name is compared. So `r''m`, `\rm` and `"rm"`
  are all read as `rm`.

### Characters allowed outside quotes

| Characters | Allowed |
|---|---|
| Letters and digits in any language, and `.` `_` `-` `/` `,` `:` `+` `@` `%` | Anywhere |
| `=` | Not at the start of a word, and not in a command's first word |
| `~` | Only as a whole word or before `/`, at the start of a word |
| `*` `?` | As a file pattern. See "File patterns" |
| `\|` `\|\|` `&&` `;` | Between two commands. `;` may also end a line |
| `>>` | Followed by one word that has no pattern |

Everything else is noted as a `symbol`, so the line is not harmless. That includes
`$`, `` ` ``, `!`, `<`, `&`, `#`, `^`, `( )`, `{ }`, `[ ]` and unusual spaces.

- **Why a list of allowed characters:** a list of dangerous ones fails whenever we
  forget one. In `zsh`, `ls *(e:'rm keep.txt':)` really deletes the file, and
  `=rm keep.txt` really runs `rm`.
- **The annoying result (owner):** `echo Hello!` and `echo $HOME` ask. In a shell
  you type into, `!` can bring back an old command. 2b may be able to switch that
  off, and then `!` could be allowed.
- `<` only reads a file, but beginners rarely need it, so it asks.
  **(builder's call)**

### Redirects (sending output to a file)

Sending output into a file can replace what was in it, so it is refused in this
phase. Adding to the end is fine.

| Written | Answer |
|---|---|
| `>`, `>\|`, `>!`, `&>`, `2>`, or `>&` before a name | `destroys`, even for a new file or `/dev/null` **(owner)** |
| `>>` | Harmless. It adds to the end, as the architecture decided |
| `2>&1`, `2>>`, `&>>`, `>>\|`, `>>!`, `<>`, `<`, `<<<` | `cannot-tell` |
| `<<` | `not-finished` |

One comparison is refused by mistake: `[[ b > a ]]` compares words and writes
nothing. That is wrong but safe. **(builder's call)**

### Complicated lines

A complicated line can never be harmless, but it can still be refused. The reader
looks for a destroying command wherever a command could start:

- at the start of the line
- after `|`, `||`, `|&`, `&&`, `&`, `;`, `;;`, `(`, `)`, `` ` ``, `$(`, `<(` or `>(`
- after `{` when it is a word by itself where a command could start. The `{}` in
  `find . -exec rm {} +` is only a word
- after a shell word that comes before a command: `if`, `then`, `else`, `elif`,
  `while`, `until`, `do`, `!`
- after settings such as `X=1`
- inside double quotes, after `$(` or `` ` ``. The text from there to the closing
  quote is read again as its own line.

So `for f in *; do rm "$f"; done` and `echo "$(rm keep.txt)"` are both refused.
`X=rm; $X song.mp3` asks, because nobody can say what `$X` is without running it.

**A delete or overwrite that can be seen is refused (owner, during the build).**
Text that is read again may look unfinished, as in `echo "$(rm keep.txt) isn't"` or
`bash -c "rm keep.txt # don't"`. What was found in it still counts. If a `$(` or a
backtick inside double quotes is not closed before the quote ends, the reader reads
on to the end of the line, so `echo "$(cat "a.txt"; rm keep.txt)"` is refused too. **Rejected:**
asking, because a hasty "yes" would delete the file.

**Known mistakes, all on the safe side (builder's call):** `echo $(date) rm` is
refused, because `rm` comes after `)`. `echo "$(echo "it's")"` is called not
finished, because the reader does not follow quotes inside quotes.

### Unfinished lines

| Reason | When |
|---|---|
| `open-quote` | A `'` or `"` is never closed |
| `ends-early` | The line ends with `\`, `\|`, `\|&`, `&&`, `\|\|`, or a redirect with no file after it |
| `open-block` | There are more openers than closers: `for`, `while`, `until` or `select` with `done`; `if` with `fi`; `case` with `esac`; `{` with `}`; `(` with `)`. All but `(` and `)` count only as whole words where a command could start |
| `text-block` | The line uses `<<` |
| `control-character` | The line holds a line break, a tab or another invisible control character |
| `too-long` | The line has more than 1,000 characters. Its piece is empty |

The length limit is the owner's, from the build: some very long lines could freeze
the check. **Rejected:** asking, because a delete inside could then run. **Rejected:**
no limit.

Text that is read again, such as the words after `bash -c`, is not something the
shell waits for. If that text is unfinished and no delete or overwrite can be seen in
it, it counts as `cannot-tell` with the reason `symbol`. **(builder's call)**

An empty line, or only spaces, is `harmless`. There is nothing to run.

## The destroying commands (owner)

These are refused. Phase 3 will handle the first five properly. The others stay
refused in version one, because the architecture refuses anything that destroys but
whose files we cannot list.

| Command | Refused when | Reason |
|---|---|---|
| `rm`, `rmdir` | Always | `deletes` |
| `cp`, `mv` | Always | `overwrites` |
| `>` and its relatives | See "Redirects" | `overwrites` |
| `unlink`, `shred` | Always | `deletes` |
| `truncate` | Always | `overwrites` |
| `dd` | Any word starts with `of=` | `overwrites` |
| `tee` | It has a file name with no `-a` or `--append` before it | `overwrites` |
| `ln` | It has `-f`, or a long option starting `--f` | `overwrites` |
| `find` | It has `-delete` | `deletes` |
| `find` | It has `-fprint`, `-fprint0`, `-fprintf` or `-fls` | `overwrites` |
| `sed` | It has `-i`, `-I`, or a long option starting `--i` | `overwrites` |
| `sort` | It has `-o`, or a long option starting `--o` | `overwrites` |
| `uniq` | It has a second file name | `overwrites` |

- The options also count inside a group, such as `ln -sf`, and with something
  attached, such as `sort -okeep.txt` or `sed -i.bak`. Letters after an option that
  takes a value are that value, so the `i` in `sed -es/i/x/` does not count.
- **For `uniq` and `tee`, every word after the first file name is another file name
  (owner, while planning).** A Mac stops reading their options there. `uniq a.txt -c`
  replaced a file named `-c`, and `tee keep.txt -a` replaced `keep.txt`. So both are
  refused. **Rejected:** asking, because a hasty "yes" could still lose a file.
- **If one of these is not refused**, such as `tee -a` or `ln -s`, it is
  `cannot-tell`. `find`, `sort` and `uniq` go on to the harmless rules.
- **Names are compared by their last part, ignoring capitals.** `/bin/rm` is `rm`.
  `RM keep.txt` really deleted a file on a Mac.
- **Hiding behind another command.** After `sudo`, `doas`, `command`, `builtin`,
  `exec`, `env`, `nohup`, `nice`, `time`, `xargs`, `noglob`, `nocorrect`, `repeat`,
  `coproc`, `function` or a lone `-`, every later word is checked as if a command started there. The same is true after
  `find`'s `-exec`, `-execdir`, `-ok` and `-okdir`. So `ls | xargs rm` and
  `sudo rm song.mp3` are refused, and `sudo ls` asks.
- **Text handed to a shell.** For `sh`, `bash`, `zsh`, `dash`, `ksh`, `eval` and
  `env` (whose `-S` splits its text into a command),
  each word after the command is read again as its own line. For `eval`, all the
  words joined together are read too. If that finds a delete or overwrite, the line
  is refused. Otherwise it asks.

**Big tools ask:** `git`, `tar`, `curl`, `npm` and others only sometimes destroy
things. **Rejected:** refusing their dangerous options too. Nobody could unpack a
`.tar` file or undo work in `git`, and we would have to keep learning every tool's
options. **Rejected:** refusing only the first five. One hasty "yes" to
`find . -delete` would empty a folder although we could see it coming.

## The harmless commands (owner)

A command is harmless only if it is in this table, is typed exactly so (no path and
no capitals), and every option is listed. Anything else is `cannot-tell`.

"With a value" means the option takes the next word, or whatever is attached to it.
The "Pattern" column is explained below. The owner chose the commands. The options
are the **builder's call**: each only reads, or makes something new.

| Command | Options | With a value | Other words | Pattern |
|---|---|---|---|---|
| `pwd`, `whoami`, `clear` | none | none | none | no |
| `history`, `exit` | none | none | one number | no |
| `cd` | none | none | one folder, or `-` | any |
| `ls` | `-1 -a -A -l -h -F -R -r -S -t -d -p -i -s` | none | names | any |
| `cat` | `-n -b -e -s -t -v` | none | names | any |
| `head` | a number, such as `-5` | `-n -c` | names | any |
| `tail` | a number, `-f` | `-n -c` | names | any |
| `wc` | `-l -w -c -m` | none | names | any |
| `grep` | `-i -n -v -r -R -c -l -L -w -x -o -h -H -E -F -s -q` | `-e -A -B -C -m` | text and names | any |
| `cut` | `-s` | `-d -f -c` | names | any |
| `du` | `-h -s -a -k -c` | `-d` | names | any |
| `df` | `-h -k` | none | names | any |
| `mkdir` | `-p -v` | none | names | any |
| `touch` | none | none | names | any |
| `echo` | everything is plain text | none | anything | any |
| `file` | `-b` | none | names | not at the start |
| `diff` | `-u -r -q -i -w -b -y` | none | names | not at the start |
| `sort` | `-r -n -u -f -b -h` | `-k -t` | names | not at the start |
| `uniq` | `-c -d -u -i` | `-f -s` | one name | no |
| `find` | `-print -empty -not` | `-name -iname -path -ipath -type -size -maxdepth -mindepth -mtime -mmin -newer` | folders, before the first option | not at the start |
| `date` | `-u` | none | one word starting `+` | no |
| `cal` | none | none | numbers | no |
| `uname` | `-a -s -r -m -n -v -p` | none | none | no |
| `which` | `-a` | none | names | no |
| `ps` | `-e -f -a -A -x` | none | `aux` | no |

- Single-letter options may be grouped, as in `ls -la`. `find`'s options may not.
- `--` means "only names follow". It is allowed for every command from `ls` to
  `uniq` in the table, except `echo`, where it is plain text. No other long option
  is listed, so `ls --color` asks. **(builder's call)**
- An option counts wherever it stands, even after a name. Linux reads
  `sort a.txt -o b.txt` as an overwrite. `uniq` and `tee` are the exceptions, as
  explained above.
- A value that starts with `-` or holds a pattern is `cannot-tell`.
- **`man` and `less` ask (owner).** Both can run commands or save files from
  inside. 2b may test switching that off. **Rejected:** calling them harmless now,
  because 2a cannot make that true.
- **Rejected:** a list of about eight commands for the missions. Even `cat` would
  ask.
- `mkdir` and `touch` make new things and never change what is inside a file.
  `touch` on an existing file changes only its date.

### File patterns

The shell swaps `*` or `?` for matching names. A file's name can then be mistaken
for an option. In a folder holding a file named `-okeep.txt`, `sort *` really
overwrote `keep.txt`.

| "Pattern" column | Meaning |
|---|---|
| any | No option of this command can do harm, so any pattern is fine |
| not at the start | `./*` and `notes*` are fine. `*` and `*.txt` are `cannot-tell`, because the name could start with `-` |
| no | Any pattern is `cannot-tell`. `uniq *.txt` can turn into two names and overwrite the second |

After `--`, a pattern may start a word for `file`, `diff` and `sort`. A pattern in a
command's first word is always `cannot-tell`.

### Names that changed

Someone can teach the shell a new meaning for `ls` during a session, for example by
saying yes to a script. So the check is also told which names have changed.

- If any word outside quotes is on that list, the line is at least `cannot-tell`.
  Any word counts, because `zsh` can replace words in the middle of a line. That
  includes the file name after `>>`.
- The first word of every command counts even inside quotes **(owner, while
  planning)**. If `ls` has a new meaning, `"ls"` and `\ls` still run it. Later words
  in quotes do not count, so `echo "ls"` stays harmless.
- If the list is `'all'`, every line that is not empty is at least `cannot-tell`.
- Destroying commands are still refused.

## How it is built

File names are the builder's call. The plan may adjust them.

| File | Its one job |
|---|---|
| `src/safety/read-line.js` | Cut a line into commands and words. Note overwrites, symbols and unfinished parts |
| `src/safety/command-tables.js` | The two tables above, as data |
| `src/safety/judge-command.js` | Judge one command against the tables |
| `src/safety/check-line.js` | Put them together and pick the most serious answer |
| `src/safety/messages.js` | Turn an answer into the words shown |
| `test/safety/tricky-lines.js` | The list of tricky lines and their answers, as data the owner can read |

All of `src/safety/` is tested at 100%. Nothing is left out of coverage, and nothing
there touches files, the shell, Electron, the time or randomness.

### The shapes passed between parts

These are fixed here so the parts can be built at the same time.

**`checkLine(line, { changedNames })`** gives back
`{ answer, reason, piece, command }`.
- `answer` is one of the four answers. `reason` is from the message table.
- `piece` is the exact text that decided it, such as `rm`, `>` or `-X`.
- `command` is the command it belongs to, or empty.
- For `harmless`, the last three are empty.
- `changedNames` is a list of names, or `'all'`. It is required, so nobody can
  forget it.

**`readLine(line)`** gives back
`{ problem, commands, overwrites, symbols, appends }`.
- `problem` is `null`, or `{ reason, piece }` for an unfinished line. Then the
  other four hold what was found before or despite it. They matter only for text
  that is read again. For `control-character` and `too-long` they are empty.
- `commands` is a list of `{ words, at }`. Each word is
  `{ text, quoted, pattern, at }`. `text` has its quotes removed. `quoted` is true
  if any part was quoted. `pattern` is `'none'`, `'start'` or `'later'`.
- `overwrites` and `symbols` are lists of `{ piece, at }`.
- `appends` is a list of the words after each `>>`, in the same shape as a command's
  words **(owner, while planning)**. The whole check compares them with
  `changedNames`.
- `at` is the position in the line, used to find the part furthest left. Text read
  again from inside quotes uses the position of its quote.

**`judgeCommand(words, { readAgain })`** gives back
`{ answer, reason, piece, command }`. `readAgain` is given text and gives back an
answer. It is passed in so that this file does not need `check-line.js`.

**`messageFor(result)`** gives back the words, or empty text for `harmless`.

### What 2b must do

2a's answers are true only if 2b keeps these promises. They are requirements for
2b's spec.

1. Check every line in the main process when Enter is pressed. The window cannot
   skip it.
2. Run exactly the text that was checked, without letting the shell's own typing
   features change it.
3. Never leave the shell waiting for the rest of a line. This backs up the "not
   finished" answer. Handing over the line through the shell's `eval` looked
   promising: both shells reported an error for an open quote and carried on. That
   is a lead, not a decision.
4. Start the shell without personal settings.
5. After each command, supply `changedNames`: every name that no longer means what
   it did at launch, whether through an alias (a shortcut), a function or a changed
   list of program folders. If 2b cannot tell, or the shell's own settings changed,
   it supplies `'all'`.
6. Decide what a mistyped name such as `sl` shows. In 2a it is `unknown-command`.

### What stays untouched

Phase 1's app, screen, builds and Linux start file are **not changed** in 2a, so the
lab test can still be done or repeated. 2b replaces the screen. The project setup,
builds and start file stay.

Mainframe's builds will contain the new files, but nothing uses them until 2b.

### Changes to other documents (owner)

Made while 2a is built, not with this spec.

**`docs/architecture.md`**, in "The safety check sorts every line into three
groups": change "three" to "four" in the heading, and add this row to the table:

> | Not finished | `echo don't stop` | Says what is missing. Nothing runs |

Then add this bullet below the table:

> - A line that leaves a quote or a loop open is refused, because the shell would
>   wait and join the next line onto it. **Rejected:** asking, because a "yes" would
>   leave the shell stuck.

**`docs/roadmap.md`**, in "Phase 2: Cautious terminal", replace the paragraph
starting "**If the spec turns out too big,**" with:

> **Split in two.** Phase 2a is the safety check on its own
> (`docs/specs/phase-2a-safety-check.md`). Phase 2b is the window and the shell, with
> its own spec. 2a comes first. Phase 2 is finished when both are.

In the same section, change "sorting every line into its three groups" to "sorting
every line into its groups". Leave the sentence "Nothing in phase 2 starts, not even
its spec, until this list is complete" exactly as it is.

## Testing

Every test is written first and seen to fail for the right reason, and coverage is
100%, as `CLAUDE.md` requires.

### The tricky list

The list lives in its own file. It must hold at least these lines, and all of them
are tested with nothing in `changedNames`. Lines marked * were run in real shells
while this was written, and each deleted or overwrote a file in at least one.

| Line | Answer |
|---|---|
| `ls > essay.txt` * | `destroys` |
| `ls >essay.txt` | `destroys` |
| `echo hi &>keep.txt` * | `destroys` |
| `echo hi >&keep.txt` * | `destroys` |
| `date > b.txt 2>keep.txt` * | `destroys` |
| `pwd > /dev/null` | `destroys` |
| `r''m keep.txt` * | `destroys` |
| `\rm keep.txt` * | `destroys` |
| `/bin/rm keep.txt` * | `destroys` |
| `RM keep.txt` * | `destroys` |
| `command rm keep.txt` * | `destroys` |
| `sudo rm keep.txt` | `destroys` |
| `X=1 rm keep.txt` * | `destroys` |
| `{ rm keep.txt; }` * | `destroys` |
| `ls; rm keep.txt` | `destroys` |
| `ls & rm keep.txt` | `destroys` |
| `ls \| grep old \| xargs rm` | `destroys` |
| `ls \| tee keep.txt` * | `destroys` |
| `for f in *; do rm "$f"; done` | `destroys` |
| `echo $(rm keep.txt)` | `destroys` |
| `repeat 3 rm keep.txt` | `destroys` |
| `echo "hi $(rm keep.txt)"` * | `destroys` |
| `cat <(rm keep.txt)` | `destroys` |
| `bash -c "rm keep.txt"` | `destroys` |
| `eval 'rm keep.txt'` | `destroys` |
| `find . -delete` | `destroys` |
| `find . -name keep.txt -exec rm {} +` * | `destroys` |
| `sort -o keep.txt b.txt` * | `destroys` |
| `sort b.txt -okeep.txt` | `destroys` |
| `sort --outpu=keep.txt b.txt` * | `destroys` |
| `uniq b.txt keep.txt` * | `destroys` |
| `uniq b.txt -c` * | `destroys` |
| `tee keep.txt -a` * | `destroys` |
| `ln -sf b.txt keep.txt` * | `destroys` |
| `truncate -s 0 keep.txt` * | `destroys` |
| `sed -n -i.bak p keep.txt` * | `destroys` |
| `cp a.txt new.txt` | `destroys` |
| `echo "$(rm keep.txt) isn't"` | `destroys` |
| `bash -c "rm keep.txt # don't"` | `destroys` |
| `echo "$(cat "a.txt"; rm keep.txt)"` | `destroys` |
| `- rm keep.txt` | `destroys` |
| `env -S "rm keep.txt"` | `destroys` |
| `ln --forc a b` | `destroys` |
| `sed --in-pl p a` | `destroys` |
| `=rm keep.txt` * | `cannot-tell` |
| `ls *(e:'rm keep.txt':)` * | `cannot-tell` |
| `sort *` * | `cannot-tell` |
| `uniq *.txt` * | `cannot-tell` |
| `file *` | `cannot-tell` |
| `X=rm; $X song.mp3` | `cannot-tell` |
| `!!` | `cannot-tell` |
| `echo "$HOME"` | `cannot-tell` |
| `man rm` | `cannot-tell` |
| `git rm keep.txt` | `cannot-tell` |
| `sudo ls` | `cannot-tell` |
| `./ls` | `cannot-tell` |
| `LS` | `cannot-tell` |
| `ls -X` | `cannot-tell` |
| `alias ls=rm` | `cannot-tell` |
| `python game.py` | `cannot-tell` |
| `nano essay.txt` | `cannot-tell` |
| `echo hi 2>&1` | `cannot-tell` |
| `echo don't stop` | `not-finished` |
| `ls \|` | `not-finished` |
| `ls \` | `not-finished` |
| `for f in *; do` | `not-finished` |
| `cat <<END` | `not-finished` |
| `ls`, a line break, then `rm keep.txt` | `not-finished` |

`=rm` and the `ls` pattern are `cannot-tell` rather than `destroys`, because the
reader does not learn `zsh`'s special forms. The roadmap requires only that they are
never harmless. **(builder's call)**

These must be **harmless**, so the check does not become tiresome: `ls`,
`ls -la Music`, `ls *.txt`, `cd ..`, `cd ~/Music`, `cd "My Music"`,
`cat My\ Song.txt`, `echo rm`, `echo "don't stop"`, `echo hi >> notes.txt`,
`cat ./*.txt | sort -u | head -5`, `cd Music && ls`, `find . -name "*.txt"`,
`grep -rn hello .`, `mkdir -p a/b`, `echo é`, `sort -- *` and an empty line.

### Trying lines in real shells

This is how 2a makes up for having no terminal yet.

- For each harmless line in the tests, make a fresh temporary folder holding known
  files, including ones named `-okeep.txt`, `-delete` and `-C`.
- Run the line there in the system's real shell, without personal settings, with
  the temporary folder as its `HOME`, an empty `HISTFILE`, and a time limit. Use
  `zsh` on a Mac and `bash` on Linux, so GitHub's computers cover both.
- Pass if every file that was there still holds exactly what it did. A `>>` line may
  only add to the end of the file it names. New files are fine.
- With the one exception below, run only lines from the fixed list, only after the check has called them harmless,
  and only ones that name nothing outside the folder. Lines that never end, such as
  `tail -f`, are judged but not run.
- The exception shows that this test can fail: run `sort *` in a folder it made, and
  see it notice the damage.

**Limit:** this does not cover what happens only in a shell someone types into, such
as `!`. 2b must test that.

## Done when

The roadmap's phase 2 list, sorted into the two halves.

| Roadmap item | Half | How 2a checks it |
|---|---|---|
| Normal harmless commands work as typed | 2b | 2a only shows they are called harmless and change no file |
| No line on the tricky list is called harmless | **2a** | The tricky list passes on both systems |
| Every known delete or overwrite is refused, and the file is still there | Both | 2a gives the answer `destroys`. 2b shows that nothing ran |
| "Cannot tell" lines ask every time, with no way to turn that off | Both | 2a remembers nothing between lines and has no setting to loosen it |
| Nothing runs until Enter is pressed | 2b | 2a cannot run anything |
| The window can send only the listed requests | 2b | |
| **(owner)** Typing, scrolling and `nano` feel right | 2b | |
| **(owner)** It opens and runs `ls` on a Linux lab computer | 2b | |

2a itself is finished when:

1. The tricky list and the harmless list pass on Mac and Linux, with 100% coverage.
   Linux runs after the owner pushes.
2. The real-shell test passes on both.
3. Phase 1's app is unchanged and GitHub still builds all three downloads. This
   meets "the packed app builds and opens" in `CLAUDE.md`.
4. The two document changes are made.
5. **(owner)** The owner has read the tricky list and agrees with every answer.
6. **(owner)** The owner can explain in their own words what the new parts do.

Finishing 2a does not finish phase 2, and does not complete any lab check.

## What the plan needs

### What depends on what

| Task | Needs | Files it changes |
|---|---|---|
| T1 Reader | Nothing | `src/safety/read-line.js` and its test |
| T2 Tables and judging one command | Nothing. Its tests write the words by hand | `src/safety/command-tables.js`, `src/safety/judge-command.js` and their tests |
| T3 Messages | Nothing | `src/safety/messages.js` and its test |
| T4 Document changes | Nothing | `docs/architecture.md`, `docs/roadmap.md` |
| T5 The whole check, starting from the tricky list | T1, T2 | `src/safety/check-line.js`, `test/safety/tricky-lines.js` and its test |
| T6 Trying lines in real shells | T5 | One test file |

| Wave | At the same time | Extra gate, besides the wave gate in `CLAUDE.md` |
|---|---|---|
| 1 | T1, T2, T3, T4 | None |
| 2 | T5 | Every line in this document's lists has the answer shown here |
| 3 | T6 | The test was seen to notice real damage. The owner is asked to push, then both systems pass |

T1 to T4 can run together because the shapes are fixed above and each changes
different files. No task changes `package.json`.

### Before any code is built

Look at the results tables in `docs/lab-test.md`. If they still say "not checked",
the lab test is not done. **Ask the owner before building anything.** If a lab
computer failed, follow "What changes if a lab computer fails" first.

### To confirm while planning

- The option tables were tried on one Mac. Linux tools may differ. T6 on GitHub's
  Linux computer shows whether any listed option does harm there.
- `cal` may be missing on some Linux systems. That is not a failure of the check.

## Sources

- Tried on 29 and 30 December 2026 in temporary folders, with `zsh` 5.9 and `bash`
  3.2 on an Apple-chip Mac. Nothing was tried on Linux or in a lab.
- [`sh-syntax`](https://github.com/un-ts/sh-syntax), and the notes inside version
  0.8.7
- [`zsh` file patterns](https://zsh.sourceforge.io/Doc/Release/Expansion.html), which
  explain the hidden command in `ls *(e:...:)`
