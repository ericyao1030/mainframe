# Mainframe

A desktop terminal for Mac and Linux that teaches teens Linux commands, with a
Gen X Soft Club look and futuristic music. It works on real files.
What it must do is in `docs/requirements.md`.

**Version one:** learn mode, friendly words with rule-based live translation,
normal terminal use, protection against destructive commands, one theme.
Ask before adding anything beyond that. Put other ideas in `docs/ideas.md`.

## Safety
Mainframe can delete real files, so these rules come first.

- Tests and checks only touch a temporary folder they created. Never the home
  folder, the project folder or any real file.
- One exception: when a person opens the lab test app, it may create its own
  test file and `mainframe-practice` in the home folder, and its own settings
  folder. It never changes anything already there. Automated tests still use
  only temporary folders.
- While developing, never try a destructive command on anything you did not
  create for that check.
- Every command that deletes or overwrites shows what is affected and asks first.
  Deletes go to the trash.
- If the effect of a command cannot be known, say so and ask. Never guess.
- Live translation never runs anything. Only the user's Enter does.
- Never require administrator rights.

## Code
- Choose the simplest code that works. Add no option or layer until needed.
- Use plain JavaScript, small functions and names that say what they mean.
- Keep the rules (translation, safety checks, missions) separate from drawing,
  sound, input and file access, so they can be tested on their own.
- Keep the translator a separate, swappable part.
- Keep tuning numbers and theme colours together.
- Pass time and randomness into the rules, so tests always repeat.
- Ask before adding a dependency. Say what it saves us writing.
- Show errors clearly. Never hide them.

## Explaining decisions
- Use plain language. Define any technical term the first time.
- For each significant choice, say what you chose, why, and what you rejected.
- Comments explain why, not what.

## Testing
Test-driven development (TDD) is required: write the test before the code it
checks. For every feature and bug fix, use `superpowers:test-driven-development`.

1. **Red:** write one small test. Run it and see it fail for the right reason.
2. **Green:** write the simplest code that makes it pass.
3. **Tidy:** clean up while all tests stay green.

- No logic without a failing test first. If code came first, delete it and start
  again from the test.
- A bug fix starts with a test that reproduces the bug.
- Never weaken, skip or delete a test to make it pass. If a test looks wrong,
  stop and ask.

### Coverage must be 100%
Coverage is the share of code that the tests run.

- It applies to lines, branches and functions in all code that can run without
  opening the app window.
- The test command must fail below 100%, and must count files no test loads.
- Only thin files that must touch the window, sound or input, or that call
  Electron directly, may be left out. Name each one in the coverage settings,
  with the reason. Everything around them is still tested at 100%.
- File operations are not left out. Test them in temporary folders.
- Never leave out code just to reach 100%. Every test must check a result.

### Checking by hand and reporting
- For visuals, sound and controls, run the app and check.
- Say what you checked and what you did not. Before saying something passes, run
  it and read the result.
- When debugging, call a cause a guess until the code or a test proves it.

## Workflow
- One goal per session. Agree it at the start, and stop when it is done.
- Work in a separate worktree, never directly on `main`. Create it before the
  first edit.
- Make small commits, with all tests passing. Never push. The owner does that.
- Update docs in the same commit as the code they describe.
- Use project-relative paths in files.
- Reviews report only real, verified problems.
- Small fixes need no spec or plan, but still need TDD and 100% coverage.

## Big features: spec, plan, execute
Each phase in `docs/roadmap.md` goes through three steps. Each step has its own
session, with `/clear` in between.

| Step | Use | Finished when |
|---|---|---|
| 1. Spec | `superpowers:brainstorming` | The owner approves the design, committed in `docs/specs/` |
| 2. Plan | `superpowers:writing-plans` | Tasks, waves and gates are committed in `docs/plans/` |
| 3. Execute | `superpowers:subagent-driven-development` | Every wave and the milestone gate pass |

- **Spec:** ask every question whose answer would change the design, one at a
  time, each with a recommended answer. Never record a guess as a decision.
- Specs and plans must stand alone. Include the decisions, reasons and what was
  rejected.
- **Execute:** the main session hands each task to a subagent (a helper with its
  own fresh memory), reads the results and runs the gates. It does not write the
  code itself.
- Start all tasks in a wave together, using
  `superpowers:dispatching-parallel-agents`. Subagents do not commit. The main
  session commits each task once the wave gate passes.

### Tasks and waves
A **task** is one small piece of work for one subagent. A **wave** is a group of
tasks that can be done at the same time. A **gate** is a set of checks that must
pass before moving on. A **milestone** is a finished roadmap phase.

- Each task has one result, its own tests and one commit. If it needs "and" to
  describe it, split it.
- Each task lists the files it changes, the tasks it needs first, the tests to
  write first and how we know it is done.
- Tasks share a wave only if neither needs the other and they change different
  files.
- Shared things, such as project setup or the shape of data passed between
  parts, go in an early wave.
- The plan shows which task needs which, lists the waves in order and names the
  exact gate for each wave and the milestone.

### Gates
| When | What must pass |
|---|---|
| After each task | The new tests failed first and now pass, as do the task's other tests |
| After each wave | All tests, 100% coverage and lint (once chosen), run by the main session. Then `superpowers:requesting-code-review` on the wave, real problems fixed and checks rerun. Check anything the user sees or hears in the running app |
| At the milestone | The wave gate again, the packed app builds and opens, and every "Done when" item for the phase is checked |

- If a gate fails, do not start the next wave. Find the cause with
  `superpowers:systematic-debugging`, have a subagent fix it, then rerun the gate.
- If a gate passes, commit and go on without asking.
- Stop early only for an owner decision: a change to spec or scope, a test that
  looks wrong, a new dependency, a blocked permission or anything that cannot be
  undone.
- Checks only the owner can do (such as "it feels good" or a lab computer) are
  listed as not checked, never as passed. The milestone needs them done.
- After the milestone gate, use `superpowers:finishing-a-development-branch`.
  The owner decides when to merge.

## Handoff prompts
End every step with a prompt the owner can paste after `/clear`, in its own code
block, without being asked. Say which effort level to use: high for spec and
plan, medium for execute.

| After | Give a prompt that |
|---|---|
| Spec | Writes the plan from that spec |
| Plan | Executes every wave, then the milestone gate. Also give a resume prompt that starts at the first unfinished wave |
| Execute | Starts the next roadmap phase once this one is merged. Put the owner's remaining checks above it |
| Stopping early | Resumes the work. Say why it stopped and what the owner must decide |

Every prompt must make sense to a session that remembers nothing: include the
worktree, paths to the spec and plan, the one goal, the gates and when to ask.

## Commands
| Command | Does |
|---|---|
| `npm ci` | Install exactly the recorded versions |
| `npm test` | Run all tests with coverage. Fails below 100% for lines, branches, functions or statements, and counts files no test loads |
| `npm run lint` | Run ESLint, which spots mistakes without running the code |
| `npm start` | Open the app. The owner only |
| `npm run package` | Build the app for this computer into `out/`, and on a Mac sign it. Does not open it |
