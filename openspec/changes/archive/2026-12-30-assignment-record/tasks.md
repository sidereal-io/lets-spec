## 1. Shared contracts

- [x] 1.1 [medium] Declare the assignment record's contract in `lets/src/delegate/assignment-record.ts`: the event types of design D-1, the pointer `{ goal, record }`, the assignment object and its four states as `lets go assignments` prints them, and the signatures of the pointer read and write, the append and `fold`; add `appendFile(path, text)`, `pid()` and `processStart(pid)` to `Io` in `lets/src/io.ts`, with the real implementations of design D-4 (verify: pnpm check) (✓ pnpm check passed; contracts in 7a235ad5)

## 2. The lets go assignments command [depends-on: 1]

- [x] 2.1 [medium] `lets go assignments <goal>` prints the record as one JSON line with the keys `goal`, `record`, `state`, `assignments`, `running` and `handed-back`, matches each event to its `start` by `session` and `pid` whatever the line order, prints a `running` assignment as `lost` when its pid is not alive or, with a recorded `processStart`, the live process has another start time, writes nothing, and exits 2 on a bad goal or a bad set of options and 4 outside a Git repository; `lets go assignments --help` names each key, state, option and exit code (verify: node --test tests/go/assignments.test.ts) (✓ node --test tests/go/assignments.test.ts passed)
- [x] 2.2 [medium] `lets go assignments <goal> --start` writes a fresh open record when there is none or it is closed, keeps an open record and records as `lost` each `handed-back` assignment and each running one whose process is gone, and writes the pointer `.workspace/lets-go/goal.json`, rewriting a pointer that names another goal and leaving that goal's record unchanged (verify: node --test tests/go/assignments.test.ts) (✓ node --test tests/go/assignments.test.ts passed)
- [x] 2.3 [easy] `lets go assignments <goal> --wait [--timeout-minutes <n>]` returns once nothing runs and exits 6 with the running sessions on stderr when the limit passes; `--end` closes an open record and writes nothing for a missing or closed one (verify: node --test tests/go/assignments.test.ts) (✓ node --test tests/go/assignments.test.ts passed)

## 3. The writers [depends-on: 2]

- [x] 3.1 [parallel] [complex] `lets delegate step run` in a checkout whose pointer names an open record records the session's start, with its pid and `processStart`, and its end, records `handed-back` at exit 3, exits 2 and starts no session for a `--name` that is `running` or `handed-back`, but starts one when the recorded pid now has another start time, and, when run with `--exit-file`, makes no check and records only the end; with no pointer it writes nothing (verify: node --test tests/delegate/assignments.test.ts) (✓ node --test tests/delegate/assignments.test.ts passed)
- [x] 3.2 [parallel] [medium] `lets delegate step start` refuses a `--name` that is `running` or `handed-back` in the record, records the start with the background process's id and start time, and copies the pointer into the `--checkout` root (verify: node --test tests/delegate/background.test.ts) (✓ node --test tests/delegate/background.test.ts passed)
- [x] 3.3 [parallel] [easy] `lets delegate step read` records the end of the one `handed-back` assignment of its checkout, with the report's outcome, and records nothing when there are none or several (verify: node --test tests/delegate/read.test.ts) (✓ node --test tests/delegate/read.test.ts passed)
- [x] 3.4 [parallel] [medium] `lets go records <name>` gives each `steps` entry a `settled` key after `line`, true only for a step whose last session ended `done` and was confirmed, appends the confirmation on the first call after such an end, and names `settled` and the assignment record in its help (verify: node --test tests/go/records.test.ts) (✓ node --test tests/go/records.test.ts passed)
- [x] 3.5 [parallel] [easy] `lets go epic settle <parent> <story>` records the end of the story's `handed-back` `<story-name>-story` assignment, and gives the same line with or without a record (verify: node --test tests/go/epic.test.ts) (✓ node --test tests/go/epic.test.ts passed)

## 4. The lets-go skill [depends-on: 2]

- [x] 4.1 [medium] `skills/lets-go/SKILL.md` starts the record in *Read the request* outside a story run's child, with the `--wait` loop, passes over a `settled` entry in *Give out the work*, closes the record at the end of *End of the run*, and gains a `<goal>` row under `## Placeholders`; `references/terms.md` gains an *Assignment record* entry that links the glossary (verify: node --test tests/contracts/lets-go-text.test.ts tests/contracts/placeholders.test.ts) (✓ node --test tests/contracts/lets-go-text.test.ts tests/contracts/placeholders.test.ts passed for 4.1's tests)
- [x] 4.2 [medium] `skills/lets-go/references/epic-run.md` reads the running and handed-back children from `lets go assignments '<goal>'` in *Wait for the wave*, and no file of `lets-go` names `epic-<parent>-children.txt` or holds its `: >`, `grep`, `echo` or `mv` commands (verify: node --test tests/contracts/lets-go-text.test.ts) (✓ node --test tests/contracts/lets-go-text.test.ts passed)

## 5. Integration [depends-on: 3, 4]

- [x] 5.1 [medium] Every requirement in this change's specs has at least one black-box or invariant test, and the project's checks pass (verify: pnpm test && nix flake check && mise run check) (✓ pnpm test, 2116 tests, nix flake check and mise run check passed; every requirement has a test, the help of lets go records by the build's own test)

## Deviations Ledger

- The help of lets go assignments (task 2.1) and the settled part of lets go records --help (task 3.4) are committed now as usage text, so a help test can pass before the code round.
- assignment-record.ts also exports recordPath, readLines, confirmation and processAlive, and the lists EVENTS, RECORD_STATES and ASSIGNMENT_STATES, so every reader and writer shares one rule.
- fold returns { state, assignments, handedBack }; lets go assignments takes running from assignments.
- StepEntry in walk.ts gains settled in the code round of task 3.4, not here: steps() would need a value for it.
- The fake Io's appendFile, pid and processStart throw "not in this fake"; a test that needs one passes its own.
- lets go assignments takes [words...], and --timeout-minutes as a string, so run makes every usage error with exit 2.
- The `handle` of an end event and of an assignment is the record line's handle object, `Handle | null`, not `string | null` as the contracts typed it: the spec takes it from the record line, which prints an object.
- assignment-record.ts also exports writeWhole, openRecord and isoAt: the file written through a rename, the open record a writer appends to, and the time of an event.
- Tasks 2.1, 2.2 and 2.3 are one commit: all three are the one run function of lets/src/go/assignments.ts.
- The end that step read records keeps the exit code of the step run that handed the session back, 3; only the end that epic settle records holds no exit code, as its spec says.
- The requirement *The help says what each record holds* got its own test, `lets go records --help names settled, ...`, as the test commit's `No test:` line left it to the build. It passed when written, because the contracts commit 7a235ad5 had already added that help text.
- tests/contracts/terms.test.ts listed the twelve terms of terms.md; task 4.1 adds *Assignment record*, so its list and title now name thirteen.
- *End of the run* closes the record in every run that reaches it, but a run outside an epic run whose loop ended on a failed step, as the spec's *A stop* scenario says.
