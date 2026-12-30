# Lab test instructions

How to try the Mainframe lab test app on a computer, and where to write down what
happened. The app is a small test, not Mainframe. It shows whether the things
Mainframe needs work on that computer.

## Which file to download

The release page is <https://github.com/ericyao1030/mainframe/releases>. A
release is a set of files put up for download. Open the one called `lab-test-1`.
You do not need to sign in to GitHub.

| Your computer | Download this file |
|---|---|
| Mac with an Apple chip | `mainframe-lab-test-mac-apple.zip` |
| Mac with an Intel chip | `mainframe-lab-test-mac-intel.zip` |
| Linux, 64-bit Intel or AMD | `mainframe-lab-test-linux.tar.gz` |

The chip is the computer's main processor. Step 1 shows how to find it.

## Rehearse first

Before the lab visit, do all seven steps on your own Mac, with a real download
from the release page. This catches our own mistakes early.

**The rehearsal is not a lab result.** Write it in the rehearsal table only.

Watch for this in particular: if the Mac says the app is "damaged" and shows no
"Open Anyway" button, write down the exact words. It may mean the app was not
signed properly (a signature is a seal that shows the app was not changed after
it was built).

## The seven steps

Do them on one Mac and one Linux lab computer.

### 1. Check the version

- **Mac:** choose Apple menu > About This Mac. Write down the macOS version and
  the chip. You need macOS 13 or newer.
- **Linux:** open a terminal (a window where you type commands) and type:

  ```
  cat /etc/os-release
  uname -m
  ```

  The first shows the system name and version. The second shows the kind of chip.
  You need Ubuntu 22.04 or a system of similar age, and `x86_64` from the second
  command.

If the computer is older than this, write "too old for this build" in its table.
Stop on that computer and ask what to do.

### 2. Use an ordinary account

An ordinary account is one without administrator rights (the power to change the
whole computer). Never type an administrator's password.

### 3. Download

Open the [release page](https://github.com/ericyao1030/mainframe/releases) in the
browser and download the right file from the table above.

If the lab cannot open github.com, bring the file on a USB stick so you can still
learn about the other checks. But write the download down as **failed**. A file
from a USB stick may not get the mark that makes a Mac block downloads, so it
could open when a real download would not.

### 4. Unpack it and open it

To unpack means to take the files out of the download.

**Mac:**

1. Double-click the `.zip` file. You get `mainframe-lab-test.app`.
2. Double-click the app to open it. Try this once.
3. If the Mac refuses, go to System Settings > Privacy & Security > Open Anyway.
4. If it asks for a password, use only your own.

**Linux:** in a terminal, go to the folder where the file was saved (often
`Downloads`), then type:

```
tar -xzf mainframe-lab-test-linux.tar.gz
cd mainframe-lab-test-linux
./start-mainframe-lab-test
```

On either system, if something refuses, write down the **exact words**.

### 5. Run the checks

The app makes a test file and a `mainframe-practice` folder in your home folder
(your account's own folder). It changes nothing that was already there.

1. Press **Start checks** and wait for all four results. You can run them only
   once. To run them again, close the app and open it again.
2. Put the test file back from the trash. The screen shows its name, which starts
   with `mainframe-lab-test-`. On a Mac, open the Trash, right-click the file and
   choose Put Back. If Put Back is missing, drag the file from the Trash to
   your home folder instead. On Linux, open the trash and restore the file.
3. Watch the moving blur (the soft shapes behind the frosted panels).
4. Press **Play** and listen for a quiet one-second tone.
5. Answer Yes or No to each of the three questions. You can change an answer.

What the results mean:

| Result | Meaning |
|---|---|
| Passed | It was done, and looking afterwards proved it |
| Failed | It did not work. The reason is shown beside it |
| Not checked | It could not be tried. The reason is shown beside it. **This never counts as passed** |

If the file did not reach the trash, you cannot answer the question about putting
it back. That is expected.

The top of the screen also says **sandbox ON** or **sandbox OFF**. The sandbox
is a wall that limits what the app's window can do to the computer.

### 6. Take a photo

Take one photo of the whole screen. Your answers are not saved anywhere else.
Keep the photos yourself. They do not need to go in the public repository (the
project's online folder).

### 7. Clean up

Delete all of these:

- [ ] The test file (`mainframe-lab-test-....txt`). If you put it back, it is in
      your home folder. If the trash did not work, it is still there too. If you
      could not put it back, it is still in the trash: delete only that one file
      there. Never empty the whole trash.
- [ ] The download (the `.zip` or `.tar.gz` file).
- [ ] The unpacked app (`mainframe-lab-test.app`, or the
      `mainframe-lab-test-linux` folder).
- [ ] The settings folder `mainframe-lab-test`:
  - Mac: `~/Library/Application Support/mainframe-lab-test` (in Finder, choose
    Go > Go to Folder and type `~/Library/Application Support`)
  - Linux: `~/.config/mainframe-lab-test`
- [ ] **Mac only:** two small files the Mac may make when the app opens. Either
      one may be missing, which is fine. In Finder, choose Go > Go to Folder and
      type the folder's name. Delete only the file named here:
  - `com.electron.mainframe-lab-test.plist` in `~/Library/Preferences`
  - `com.electron.mainframe-lab-test.sfl4` (the ending may differ) in
    `~/Library/Application Support/com.apple.sharedfilelist/com.apple.LSSharedFileList.ApplicationRecentDocuments`

`~` means your home folder.

On Linux, opening the app may also add to `~/.cache/fontconfig` and
`~/.cache/mesa_shader_cache`. Other programs share those folders, so leave them.

If the app says a check "did not finish in 30 seconds" and something "may
still be in your home folder", look in your home folder:

- A `mainframe-lab-test-....txt` file the message names: delete it.
- `mainframe-practice`: delete it only if the message said it may still be there
  **and** the folder is empty. If anything is inside, leave it and write that
  down.

The app removes `mainframe-practice` itself, if it made it. If the screen said
"made, but still there", it is still in your home folder. If it said
"mainframe-practice was already here", leave that folder alone: the app did not
make it.

## If a result is bad

A bad result is still a useful result. The backup plans in `docs/roadmap.md`
apply. Any change to the architecture (the plan for how Mainframe is built) needs
the owner's approval first.

"Stops the project" means phase 2 (the next stage of work) does not start, not
even its spec (the written design).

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

## Results

Replace "not checked" only with what you saw yourself. For the shell, trash,
practice folder and saved progress, copy the word on the screen and any reason.

### Rehearsal (your own Mac, not a lab result)

| What | Result |
|---|---|
| System version | not checked |
| Downloaded from the release | not checked |
| Opened with an ordinary account | not checked |
| Sandbox | not checked |
| Shell | not checked |
| Trash | not checked |
| Practice folder | not checked |
| Saved progress | not checked |
| Test file put back | not checked |
| Blur smooth | not checked |
| Sound heard | not checked |
| Photo taken | not checked |
| Cleaned up | not checked |
| Exact words of any refusal | not checked |

### Lab Mac

| What | Result |
|---|---|
| System version | not checked |
| Downloaded from the release | not checked |
| Opened with an ordinary account | not checked |
| Sandbox | not checked |
| Shell | not checked |
| Trash | not checked |
| Practice folder | not checked |
| Saved progress | not checked |
| Test file put back | not checked |
| Blur smooth | not checked |
| Sound heard | not checked |
| Photo taken | not checked |
| Cleaned up | not checked |
| Exact words of any refusal | not checked |

### Lab Linux

| What | Result |
|---|---|
| System version | not checked |
| Downloaded from the release | not checked |
| Opened with an ordinary account | not checked |
| Sandbox | not checked |
| Shell | not checked |
| Trash | not checked |
| Practice folder | not checked |
| Saved progress | not checked |
| Test file put back | not checked |
| Blur smooth | not checked |
| Sound heard | not checked |
| Photo taken | not checked |
| Cleaned up | not checked |
| Exact words of any refusal | not checked |

## Owner's approval

The owner has read the results above and approves them: **not checked**
