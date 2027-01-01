# Mainframe: version one roadmap

The order version one is built in, and how we know each phase is finished. What
it must do is in `docs/requirements.md`. How it is built is in
`docs/architecture.md`. Each phase gets its own spec, plan and execute sessions,
as `CLAUDE.md` describes.

Smaller choices filled in while writing this are marked **(builder's call)**. The
owner approves them by approving this document.

## The short version

| Phase | What you have at the end | Needs first |
|---|---|---|
| 1. Lab test app | Proof that our kind of app works on the lab computers | Nothing |
| 2. Cautious terminal | A plain terminal you can use, which refuses to delete or overwrite | 1, run on both lab computers |
| 3. Safe deletes | Deleting and overwriting, with a warning and the trash | 2 |
| 4. Friendly words | Type `delete song.mp3` and see the real command | 2 |
| 5. Music | Background music with mute and volume | 2 |
| 6. The look | Mainframe looks like Gen X Soft Club | 3, 4 and 5 |
| 7. Missions | A new teen can learn the basic commands | 6 |
| 8. Mission animations | Moving a folder visibly moves it | 7 |
| 9. Finish | A version ready to share, proved with a new teen in the lab | 8 |

```
1 --> 2 --+--> 3 --+
          +--> 4 --+--> 6 --> 7 --> 8 --> 9
          +--> 5 --+
```

**At the same time:** only phases 3, 4 and 5 can overlap, each in its own
worktree. All three touch the window and the coordinator (the part that passes
requests along). So they are merged one at a time, and each later one takes in
the new `main` and passes its gate again before merging. Doing them one after
another is simpler and also fine. In that case, go 3, 4, 5.

## Rules for every phase

- **Safety first.** From phase 2 on, every line typed goes through the safety
  check. No phase may weaken it, even for a while. The phase 1 app has nowhere to
  type and runs only its own fixed checks.
- **"Done when" adds to the milestone gate** in `CLAUDE.md`. It does not replace
  it.
- **Checks marked (owner)** can only be done by the owner. They are reported as
  not checked until then, and the phase is not finished without them.
- **Tests run on both systems.** From phase 1, GitHub's build computers run all
  the tests on Mac and Linux. They start when the owner pushes.
  **(builder's call)**
- **The owner can explain it.** Every phase ends with the owner explaining, in
  their own words, what the new parts do. **(builder's call)**

## Phase 1: Lab test app

**At the end:** the owner can open a tiny app on a lab computer and see, on one
screen, which of the things Mainframe depends on work there.

**Included**
- Project setup: the test command, the 100% coverage rule and the lint choice.
- The app from "The early lab test" in `docs/architecture.md`. It shows passed or
  failed for each check, the system version and whether the sandbox is on.
- GitHub builds for Mac (Apple chip and Intel) and 64-bit Intel or AMD Linux.
- The Linux start file that copes with a blocked sandbox.
- A correction to `CLAUDE.md`. It says only files touching the window, sound or
  input may be left out of coverage. The architecture also allows thin files that
  call Electron directly, and the owner confirmed the architecture is right.
  Everything around those files is still tested at 100%.

**Left for later:** typing commands (phase 2), any artwork, real music (a simple
test sound is enough) and missions. The project setup, builds and start file are
kept. The test screen is not.

**The spec must settle:** how the owner gets the download onto a lab computer.
Downloads from GitHub's build pages may need a GitHub sign-in.

**Done when**
- The tests pass on both systems, with 100% coverage.
- GitHub produces all three downloads.
- The app never touches a file it did not create. If `mainframe-practice` already
  exists, it is left alone.
- **(owner)** The builds have been pushed to GitHub.
- **(owner)** On one Mac and one Linux lab computer, with an ordinary account, it
  downloads, unpacks and opens without an administrator.
- **(owner)** On both, the screen shows passed for the shell, the trash, the
  practice folder and saved progress. A photo is kept of each screen.
- **(owner)** On both, the test file can be put back from the trash.
- **(owner)** On both, the blur and movement look smooth and the sound plays.
- Any failure has followed "If the lab test goes badly" below, and the owner has
  approved the result.

**Nothing in phase 2 starts, not even its spec, until this list is complete.**

## Phase 2: Cautious terminal

**At the end:** anyone can use Mainframe as a plain terminal, anywhere their
account can reach. It cannot yet delete or overwrite.

**Included**
- The input line, the output and the real shell. Folder changes carry over, and
  full-screen programs such as `nano` work.
- The safety check, sorting every line into its groups:
  - `ls` runs straight away.
  - `python game.py` says Mainframe cannot protect you, then asks.
  - `rm song.mp3` is refused, with a message that deleting is not ready yet.
- `cp`, `mv` and `>` are refused every time in this phase, even when nothing would
  be overwritten. Looking up files to tell the difference comes in phase 3.
  **(builder's call)**
- The list of tricky lines that must never be called harmless.
- A plain About screen that says when the sandbox is off.

**Left for later:** listing affected files and the trash (3), friendly words (4),
and any styling beyond readable (6).

**Split in two.** Phase 2a is the safety check on its own
(`docs/specs/phase-2a-safety-check.md`). Phase 2b is the window and the shell, with
its own spec. 2a comes first. Phase 2 is finished when both are.

**Done when**
- Normal harmless commands work as typed, in `zsh` on Mac and `bash` on Linux.
- No line on the tricky list is called harmless.
- Every known delete or overwrite is refused, and the file is still there.
- "Cannot tell" lines ask every time, and there is no way to turn that off.
- Nothing runs until Enter is pressed.
- The window can send only the requests listed in the architecture.
- **(owner)** Typing, scrolling and `nano` feel right on the owner's computer.
- **(owner)** It opens and runs `ls` on a Linux lab computer. **(builder's call:
  an early check, because the two systems use different shells)**

## Phase 3: Safe deletes

**At the end:** a user can delete, copy, move and overwrite real files, and get
back anything they removed.

**Included**
- Looking up the affected files, including simple patterns such as `*.txt`.
- Warnings that list the files and look clearly different from the "cannot tell"
  question. Mainframe looks again after the "yes", in case something changed.
- Deletes go to the trash. The old version goes there before an overwrite.
- Refusing hidden deletes, `sudo rm` and anything on a drive without a trash.
- Clear messages when only some files could be moved.
- Only if the lab trash failed: Mainframe's own trash folder (see below).

**Left for later:** the warnings' final style (6) and mission wording (7).

**Done when**
- `rm`, `rmdir`, `cp`, `mv` and `>` list the right files and ask before deleting
  or overwriting. Answering no changes nothing.
- `cp` and `mv` run without asking when nothing would be overwritten.
- Tests cover a file changing after the warning, the trash failing and only some
  files moving. Nothing is ever erased for good.
- **(owner)** A file made for the check is deleted, seen in the real trash and put
  back, on Mac and on a Linux lab computer.
- **(owner)** The warnings are easy to understand.

## Phase 4: Friendly words

**At the end:** a user can type `delete song.mp3`, see `rm song.mp3` appear
underneath, and press Enter to run it.

**Included**
- The translator, as a separate part that can be swapped.
- A small set of phrases covering at least the eight mission commands.
- The live translation line, "I don't understand" messages and safe quoting of
  names with spaces or symbols.

**Left for later:** its final style (6) and missions that use it (7). If this
merges before phase 3, translated deletes are refused like typed ones.

**Done when**
- Each phrase gives the right command, and works without internet.
- A line that is not a whole phrase is never half-translated. Real commands such
  as `find` still work.
- Typing alone never runs anything.
- Translated commands get the same safety check as typed ones.
- If the translation differs from the one shown, nothing runs.
- **(owner)** The phrases feel like things a teen would type.

## Phase 5: Music

**At the end:** a user can turn on background music, mute it and set the volume,
and Mainframe remembers.

**Included**
- Two or three CC0 tracks (free for anyone to use and share), chosen by ear.
- Plain sound controls. Music is off until turned on.
- The theme folder, starting with the list of tracks.
- The small file that saves settings, including what happens if it is damaged.
  Phase 7 saves mission progress in the same file.
- `CREDITS.md`, with each track's page, licence and the date it was checked.

**Left for later:** the controls' final style (6).

**Done when**
- It is silent on first launch. Mute and volume survive a restart.
- A damaged settings file is reported and copied, and Mainframe still starts.
- Each track's page was checked and says CC0.
- **(owner)** The tracks are chosen, sound right for Mainframe and loop well.

## Phase 6: The look

**At the end:** Mainframe looks like Gen X Soft Club, so the owner can show it to
someone and see whether they want to try it.

**Included**
- Colours, frosted layers, soft blur, motion ghosting, thin white frames, grain,
  tiny background characters, and city and transit imagery.
- A wide, rounded font whose licence allows packing it inside an app.
- The style for everything so far: input, output, translation, warnings, sound
  controls and About.
- The colours, images and timing numbers join the music in the theme folder.
- A simple fade instead of movement when the computer is set to reduce motion.

**Left for later:** the mission screens, built in this style (7), and animated
files and folders (8).

**Done when**
- Every point under "Look and sound" in the requirements is visible.
- Colours, images and timing can be changed in the theme folder alone.
- Effects stay behind the command text and never delay typing.
- None of the reference image's artwork or lettering is used. The font and image
  licences are recorded in `CREDITS.md`.
- **(owner)** The font and images are chosen, and it matches the intended mood.
- **(owner)** Command text is sharp and easy to read.
- **(owner)** It runs smoothly on a Mac and a Linux lab computer.
- **(owner)** At least one person who has not seen it says they want to try it.

## Phase 7: Missions

**At the end:** a teen who has never used a terminal can work through eight
missions, close Mainframe and carry on later.

**Included**
- Missions for where am I, list, change folder, make a folder, copy, move, rename
  and delete, one idea at a time.
- The `mainframe-practice` folder, with a subfolder for each mission. Starting
  again asks first, then moves the old subfolder to the trash.
- Checking the result rather than the exact command, as the architecture says.
- Starting, leaving and resetting missions, with progress saved.
- Mission screens in the finished style. Nothing moves yet.
- The first try-out with teens.

**Left for later:** animations (8) and larger fixes from the try-out (9).

**Done when**
- All eight missions can be finished with typed commands, and with friendly words
  wherever the mission allows them.
- Every destructive command in the missions shows a warning, and the deleted file
  can be recovered.
- Missions change nothing outside `mainframe-practice`, except Mainframe's own
  saved progress.
- Progress survives a restart.
- **(owner)** One or two teens new to the terminal have tried the missions while
  the owner watched without helping. Where they got stuck is written down.

## Phase 8: Mission animations

**At the end:** in a mission, moving a folder visibly moves it on screen.

**Included**
- Comparing the practice folder before and after each command.
- Short animations for making, copying, moving, renaming and deleting, and for
  changing folder.
- The simple fade for people who reduce motion.

**Left for later:** animations outside missions are not in version one.

**Done when**
- The animation always matches what really changed. If nothing changed, nothing
  moves.
- Typing works during every animation.
- **(owner)** The animations are clear, short and smooth, including on a lab
  computer.

## Phase 9: Finish

**At the end:** the owner has a version one to share, and proof that a new teen
can learn from it.

**Included**
- Fixes for the places where teens got stuck in phase 7.
- Instructions for downloading and opening it on Mac and Linux.
- The final builds, and a last check of every line in the requirements.

**Left for later:** everything in `docs/ideas.md`.

**Done when**
- Each problem from the first try-out is fixed, or the owner chose to leave it.
- Every row in the requirements table below has been checked again.
- Mainframe makes no internet connections while it is used.
- **(owner)** The final download starts and runs on a Mac and a Linux lab computer
  with an ordinary account, following only the written instructions.
- **(owner)** A teen who has not seen Mainframe before finishes the missions
  without help, then uses the basic commands outside missions without help. If
  they get stuck, fix it and try again with another new teen.
- **(owner)** The owner has explained how each main part works to someone else.

## If the lab test goes badly

Each question in "Not known yet" in the architecture is settled here. Any change
to the architecture needs the owner's approval first.

| Question | Settled in | If the answer is bad |
|---|---|---|
| Can an ordinary lab account open an unregistered Mac app? | Phase 1 | Register with Apple for about $99 a year, with a legal adult as the account holder. Then run the lab test again before phase 2 |
| Do the lab's Linux computers block the sandbox, and does our start file handle it? | Phase 1 | Being blocked is fine if the start file copes. If it does not, fix it and test again. If it still will not open, stop: the owner chooses between asking the lab to allow it and changing how Linux is supported |
| Does the trash work with the lab's home folders? | Phase 1 | Phase 3 adds Mainframe's own visible trash folder in the user's home folder, used only where the normal trash fails. Mainframe says where each file went, so it can be dragged back. Nothing is erased |
| Is the blur smooth on lab computers? | Phase 1, and again in phase 6 with the real design | Use pictures blurred in advance and see-through layers, instead of blurring live. Reduce movement if needed |
| Which music tracks and font? | Tracks in phase 5, font in phase 6 | If no suggested track suits, look for other CC0 tracks. If none are found, ask the owner before using any other licence. If the font's licence does not allow packing, choose another |

The lab test also checks the shell, the practice folder, saved progress and sound.
If the shell, folder or saving fails, stop and reconsider that part of the
architecture with the owner. If only sound fails, find out whether that computer
has working sound at all. Mainframe must work fully without it.

## Where each requirement is met

"Finished in" is the phase that must prove it. Every line marked "(suggested)" in
the requirements is confirmed.

| Requirement | Finished in | Notes |
|---|---|---|
| **What success looks like** | | |
| A new teen finishes the missions, then uses the basic commands without help | 9 | First try-out in 7 |
| Distinctive enough that someone wants to try it | 6 | |
| The owner can explain how each main part works | 9 | A little in every phase |
| **Learn mode** | | |
| Short missions that teach one idea at a time | 7 | |
| The first set of eight missions | 7 | |
| Files and folders are animated | 8 | |
| A practice folder Mainframe creates | 7 | Phase 1 tests that it can be made |
| Progress is saved on the computer | 7 | Saving is built in 5 |
| **Friendly words and live translation** | | |
| A small set of phrases for real commands | 4 | |
| The real command appears as you type | 4 | |
| Written rules, without internet | 4 | |
| Says when it does not understand, and does not guess | 4 | |
| Nothing runs until you press Enter | 4 | Typed commands from 2 |
| The translator is separate and swappable | 4 | |
| **Using it as a terminal** | | |
| Works anywhere the user's account can reach | 3 | Without deleting or overwriting from 2 |
| Normal commands work as typed | 3 | Harmless and "cannot tell" ones from 2 |
| **Safety** | | |
| Shows what is affected and asks before deleting or overwriting | 3 | Refused in 2 |
| Deletes go to the trash | 3 | Phase 1 tests the trash |
| Protection cannot be switched off | 2 | Kept in every later phase |
| Says it cannot protect you, and asks, when it cannot tell | 2 | |
| Never asks for administrator rights | 2 | Kept in every later phase |
| **Look and sound** | | |
| Pale blue and lavender fading into teal and soft green, with white | 6 | |
| Frosted layers, soft blur and motion ghosting | 6 | Phase 1 tests smoothness |
| Wide, rounded lettering and thin white frames | 6 | |
| Faint grain and tiny background characters | 6 | |
| Calm city and transit imagery | 6 | |
| Command text stays sharp, and effects never cover it | 6 | Checked again in 8 |
| Free-to-use futuristic music, with mute and volume | 5 | |
| Animations are short and never make you wait to type | 8 | Background movement in 6 |
| One theme, with colours, images and music that can be swapped | 6 | Folder started in 5 |
| The reference image is for mood only | 6 | |
| **Where it runs** | | |
| Mac and Linux | 9 | Built and tested on both from 1 |
| Runs without administrator rights, tested early | 1 | Checked again in 9 |
| No account needed, and nothing typed is sent anywhere | 9 | True from 2, final check in 9 |
| **Not in version one** | | |
| AI translation, a full language, Windows, a browser version, extra themes, accounts | None | Kept in `docs/ideas.md` |
| **Still to decide** | | |
| What it is built with, and how it is installed | Settled | In the architecture, tested in 1 |
| Which music | 5 | The owner chooses |
| **Done when** | | |
| A new teen user completes the missions without help | 9 | First try-out in 7 |
| Every destructive command in the missions warns, and deleted files can be recovered | 7 | Built in 3 |
| It starts and runs on a lab computer | 9 | Test app in 1, early checks in 2 and 6 |

## Decisions behind this order

- **A cautious terminal before deleting works.** The safety check meets a real
  shell early, and there is something to use after phase 2. **Rejected:** building
  the safety check alone first. Its phases are smaller, but mistakes that only
  show up with a real shell would be found later.
- **The look before missions.** Mission screens are built straight into the
  finished style. **Rejected:** plain missions first, which would test the
  teaching sooner but leave Mainframe plain for longer. **Rejected:** both at
  once, because they change the same window files.
- **The look after safe deletes, friendly words and music.** Each of those screens
  is then styled once. **(builder's call)**
- **Two rounds with different teens.** Problems found in phase 7 can still be
  fixed, and the final check uses someone truly new. **Rejected:** one round at
  the end, when problems would be found last.
- **Mainframe's own trash folder as the backup plan.** The delete mission still
  works where the normal trash does not. **Rejected:** only refusing, which would
  make that mission impossible there.
