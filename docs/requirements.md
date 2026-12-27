# Mainframe: version one requirements

What version one must do, and why. How it is built comes later, in the architecture document.
Items marked **(suggested)** were proposed by Claude and not discussed, so check those.

## What it is

A terminal that looks and sounds good, and teaches Linux commands. It runs on the computer itself and works on real files. It warns you before anything destructive.

## Who it is for

Curious teens who are new to the terminal. No computer science background assumed.

## What success looks like

- A teen who has never used a terminal finishes the missions and can then use the basic commands without help. **(suggested)**
- It looks distinctive enough that someone wants to try it.
- The owner can explain how each main part works. **(suggested)**

## Learn mode (the centre of version one)

- Short missions that teach one idea at a time.
- The first set covers: where am I, list, change folder, make a folder, copy, move, rename and delete. **(suggested)**
- Files and folders are animated, so moving a folder visibly moves it.
- Missions happen in a practice folder that Mainframe creates, so mistakes there cost nothing. **(suggested)**
- Progress is saved on the computer. **(suggested)**

## Friendly words and live translation

- A small set of intuitive phrases that map to real commands. **(suggested: small set)**
- As you type, the real command appears underneath.
- Version one translates using written rules. It works without internet.
- If it does not understand, it says so and does not guess. **(suggested)**
- Nothing runs until you press Enter.
- The translator is a separate, swappable part, so rules or AI can be added later.

## Using it as a terminal

- Outside missions, it works anywhere on the computer that the user's account can reach.
- Normal commands work as typed. **(suggested)**

## Safety

- Before a command deletes or overwrites something, it shows what will be affected and asks.
- Deletes go to the trash.
- Protection cannot be switched off in version one. **(suggested)**
- If Mainframe cannot tell what a command will do (such as a script), it says it cannot protect you and asks before running it. **(suggested)**
- Mainframe never asks for administrator rights. **(suggested)**

## Look and sound

Based on the owner's reference image, Gen X Soft Club:

- pale blue and lavender fading into teal and soft green, with lots of white
- frosted, see-through layers, soft blur and motion ghosting
- wide, rounded lettering and thin white frames
- faint grain and tiny characters in the background
- calm, everyday city and transit imagery

Also:

- Command text stays sharp and easy to read. Effects never cover it.
- Futuristic background music that is free to use publicly, with a mute button and volume control.
- Animations are short and never make you wait to type. **(suggested)**
- One theme in version one. Colours, images and music can be swapped later.
- The reference image is for mood only. Its artwork and lettering are not reused.

## Where it runs

- Mac and Linux.
- Runs without administrator rights, so it can be tried on lab computers. **This must be tested early.**
- No account needed, and nothing typed is sent anywhere.

## Not in version one

AI translation, a full custom language, Windows, a browser version, extra themes and a theme editor, accounts.

## Still to decide, in the architecture

- What it is built with.
- How it gets installed.
- Which music.

## Done when

- A new teen user completes the missions without help.
- Every destructive command in the missions shows a warning, and deleted files can be recovered.
- It starts and runs on a lab computer.
