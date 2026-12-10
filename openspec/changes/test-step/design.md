## Context

- `lets-go` walks one step table: `plan`, `review-plan`, `build`,
  `review-build`. `lets go records <name>` decides each row's done
  answer and prints its record. The walk reads nothing else
  (`lets/src/go/records.ts`, `lets/src/go/walk.ts`).
- Each row runs one fresh session through `lets delegate step run`. The
  prompt comes from `lets go step-prompt`, which already accepts
  `--for test` and names the `lets-test` skill (#373). The skill does
  not exist yet.
- `lets delegate step run --for build` and `--for test` both add an
  `## Author` section, so every commit those sessions make carries
  `Co-Authored-By: <model>` (ADR-044).
- The `lets-standard` apply instruction builds in three phases: every
  task's contracts, then every task's failing tests in one `test:`
  commit, then the code task by task (#372). It already resumes past
  contracts and failing tests that are committed.
- #355 would have split the build into rounds that `lets-go` runs. It
  was closed, so this change adds the one extra round it needs (D1).
- `lets-go` and `lets` ship together in one release, so the shape of
  `lets go records` output can change in step with the skill.

## Goals / Non-Goals

**Goals:**

- On `lets-standard`, `lets-go` runs the build's contracts round, then
  the test step, then the build's code round, each in its own session.
- A rerun of `lets-go` finds where it stopped from Git and the pull
  request alone, as for every other row.
- The test writer runs in a session of its own, on a model chosen like
  any step's, and the record names that model.
- Changes planned or built before this ships go on without a new round.

**Non-Goals:**

- `lets-minimal`, the require setting, the check on the builder's
  commits, and the dispute round. Each is its own story under #370.
- Any change to what `lets-build` does when someone runs it alone (D10).
- Tests for behavior the builder adds mid-build.

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`. It runs
  `lets go records` in a temporary git repository with a stand-in `gh`
  and a stand-in `openspec`. The new records, done answers and
  disagreement rules are all observable there. The new tests' names
  start with what they check, `the build-contracts record`, `the test
  record` or `the build-contracts and test done answer`, so each task
  before the last runs only its own tests with `--test-name-pattern`.
- **Existing seams reused:**
  - `tests/go/step-prompt.test.ts` for the contracts round's prompt and
    the help text.
  - `tests/contracts/skills.test.ts` and `tests/release/build.test.ts`
    for shipping `lets-test` in the standard flow only. The skills test
    fails when `lets-go` names `lets-test` and the minimal flow leaves it
    out, unless a schema names the skill; the `lets-standard` apply
    instruction names it (decision 8).
- **New seam:** `tests/contracts/test-step-lines.test.ts`, modelled on
  `tests/contracts/review-plan-rule.test.ts`. It checks that
  `lets-build`, `lets-test` and the `lets-standard` apply instruction
  hold each **Tests** line start that `lets go records` reads, so a
  rename on one side fails a test. It also checks that the apply
  instruction holds `- **Held deviation:** `, the line `lets-build`
  writes and the apply instruction reads, and that
  `skills/lets-go/SKILL.md` holds the eight new `Done` and `Skipped`
  lines: no contract test checks `lets-go`'s fixed lines today. It has
  one test per file, named for the file, so each task in tasks.md runs
  only its own test with `--test-name-pattern`.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds a record format that two sessions
  write and `lets go records` reads, and it changes the order of
  `lets-go`'s walk.
- **Blast radius:** `lets go records` and `lets go step-prompt`; the
  `lets-go`, `lets-build` and new `lets-test` skills; the `lets-standard`
  apply instruction; `flows.json`; the README. `lets delegate`, the
  backlog commands and `lets-minimal` are untouched.

## Decisions

### 1. Two build rows, one `--for` value

ADR-045 records why `lets-go` itself runs the test step between two build
rounds, rather than the build step starting the test writer (D1).

The step table gets six rows: `plan`, `review-plan`, `build-contracts`,
`test`, `build`, `review-build` (D2). `build-contracts` and `build` are
two rounds of the build step. Both run `lets delegate step run --for
build`, so both read `delegate.build.guidance` and both credit the build
model. Their session labels differ: `<name>-build-contracts` and
`<name>-build`. Printed lines name the first round "build contracts".

`lets go step-prompt` accepts `--for build-contracts`. It takes the same
flags as `build`. Its first line names `build-contracts`, and its
`## What to run` says to invoke `lets-build` "in its contracts round".
`build-contracts` is a step-prompt value only. It is not a
`lets delegate` intent, so no resolver, guidance key or time limit
changes.

*Alternative:* a new `--for build-contracts` intent in `lets delegate`.
It would add a guidance key, a resolver entry and a time limit for what
is still the build step, and let the two rounds run different models by
configuration.

### 2. `lets-build` owns the contracts round's rules

Under ADR-029, a step skill owns its rules, so the prompt only names the
round. `lets-build` gains a section, *The contracts round*, that applies
only when the prompt says so:

1. Run the apply as usual, but stop after Phase 1, and tick no task,
   not even a shared-contracts task.
2. Commit the contracts in one commit. When Phase 1 changes no file,
   make that commit empty (`git commit --allow-empty`), with a message
   that says the specs are the only contracts.
3. Push the branch, so the commit it names is on the remote.
4. Write the `Contracts:` line of the pull request's **Tests** section
   (decision 3), and stop with a `done` report. When it replaces an
   older `Contracts:` line, it also removes the test step's two lines,
   because tests written against the old contracts are not the change's
   tests, and every `- **Held deviation:** ` line, because those notes
   belong to the older round. It removes them before it writes a held
   note of its own.

The apply instruction holds a Phase 1 `## Deviations Ledger` note out of
tasks.md until the first Phase 3 commit, because before a task is
ticked `lets-go` reads an edit to tasks.md as a change to the plan. The
contracts round ends before Phase 3, in a session that ends, so it
writes such a note into the **Tests** section as a
`- **Held deviation:** <note>` line.

The code round's first commit that ticks a task ticks the
shared-contracts tasks, moves each held note into the ledger, and
removes its line from the section. A resumed code round that finds a
held line whose note is already in the ledger removes the line: the
session that moved the note stopped before it edited the pull request
body. That commit is its first Phase 3
commit that holds a task's code, or a commit of its own when every task
is a shared-contracts task. Until then, the code round commits no edit
to tasks.md. A `test:` commit for a user-approved change to a test
writer's test can come first (decision 8). It ticks no task, so it
writes its note as a `- **Held deviation:** ` line too, not into
tasks.md. Because the contracts round
ticks no task, every task is ticked only after the code round, so the
`all_done` state never skips the test step or the code round
(decision 4).

Each round ends with exactly one commit, so the record is always a
commit and the Skip line has one form. The empty commit is the price:
it appears only when a `lets-standard` change has no contract to write.

Without "contracts round" in the prompt, `lets-build` works as today
(D10).

### 3. The pull request's **Tests** section is the record of both rows

ADR-046 records why the **Tests** section is the record format that two
skills write and `lets go records` reads.

The contracts round and the test step each write lines of one section
at the end of the pull request's body:

```markdown
## Tests
Contracts: <sha>
Tests: <sha>
- **Test writer:** <model>
```

The contracts round adds the heading and the `Contracts:` line, with no
blank line between them, as the `contract-first-builds` spec says. The
test step adds the other two lines below it. Each replaces its own
lines if they are there, and leaves the rest of the body as it was. A
contracts round that replaces a `Contracts:` line also removes the test
step's two lines and every `- **Held deviation:** ` line (decision 2).
Each session pushes its commit before it names it.

`lets go records` reads the section as it reads **Plan review**: the
lines after the first line `## Tests`, up to the next `## ` line. The
`build-contracts` record is the commit the `Contracts:` line names. The
`test` record is the commit the `Tests:` line names. A value that is not
a hash, names no commit git finds, or names a commit that is not an
ancestor of `HEAD` gives a `null` record. Git still finds a commit that
a rebase or a reset dropped, so the ancestor check is what makes the
row run again while some task is unticked (decision 4). The `test` record is also `null` when the `build-contracts`
record is, when the contracts commit is not an ancestor of the tests
commit, or when both lines name the same commit, compared by full hash.
`git merge-base --is-ancestor X X` exits 0, so without that last case a
`Tests:` line that names the contracts commit would count as a finished
test step, and the code round would skip Phase 2 with no tests. The test
step always makes a commit of its own, so a real `Tests:` commit is
always a strict descendant of the contracts commit. The section reader in `plan-review.ts` becomes shared, and so
does its ancestor check (`git merge-base --is-ancestor`).

*Alternatives:*

- A commit trailer such as `Lets-Round: contracts`. It keeps the record
  in Git, but the test writer's model belongs in the pull request,
  where a reviewer sees it, so there would be two records for one step. A future check on the
  builder's commits also needs the tests commit's hash, which the
  section names directly.
- Inferring the rounds from the commit pattern (a `test:` commit after a
  contracts commit). Today's single build makes the same pattern, so a
  rerun could not tell the rounds from a build that ran alone.

### 4. Done answers, and what "done" means for older changes

`lets go records` adds two keys to `done`. The order of rules stays:

1. An archive folder: every row is done.
2. No change folder: no row is done.
3. Otherwise `build-contracts` and `test` are each done when the
   change's schema is `lets-minimal`, the change state is `all_done`,
   or the row's record is not `null`.

The `all_done` clause keeps a change built before this ships from
running a contracts round and a test step after its code. It also
keeps both rows done when a rebase after the code round drops the
commits they name: the code is built, so a new round would test nothing
new. It cannot skip a row that still has work: the contracts round
ticks no task, so the change is `all_done` only after the code round
(decision 2). The
`null-record` disagreement never names `build-contracts` or `test`:
rules 1 and 3 make them done with no record on purpose.

The output's keys become, in order: `plan`, `review-plan`,
`build-contracts`, `test`, `build`, `review-build`, `done`,
`disagreements`, `pull-request`. The records:

- `build-contracts`: `commit`, `date` and `pr`.
- `test`: `commit`, `date`, `pr` and `writer`, the last as the
  `- **Test writer:** ` line writes it, or `null` when the line is
  missing.

### 5. `lets-go` ranks the test step's models like any other step's

For the test step, *Run a step* ranks the options as for every step:
the guidance first, then the order the options came in (D7). The test
step reads `delegate.test.guidance`, the key `--for test` already has.
A user who wants the tests written by another family than the
builder's says so there. The skills add no family rule of their own:
the user steers model choice through the configuration, which keeps
the skills lean.

On the subagent path (exit 3), the step runs in a subagent of
`lets-go`'s own family, as any step does.

### 6. The test writer records its model

`lets-go` keeps no state, and only the test writer knows which model ran
it: the `## Author` section names it. So `lets-test` writes the
`- **Test writer:** ` line: that model, or `unknown` when the prompt has
no `## Author` section (D15).

The test writer never reads the pull request body (decision 7). It
writes its lines with a command that saves the body to a file in
`.workspace/`, edits the lines there and runs `gh pr edit --body-file`,
and that prints none of the body.

Its `done` report's first evidence line is `Tests: <sha> by <model>`,
so the `Done test` line names the model. The Skip line names it from
the record.

### 7. The new skill, `lets-test`

`skills/lets-test/SKILL.md` runs the test step on `lets-standard`:

1. Find where it is: the branch, the change, a `lets-standard` schema,
   and a `build-contracts` record that is not `null` in
   `lets go records <name>`. That record is `null` when the **Tests**
   section has no `Contracts:` line, and when its commit is not an
   ancestor of `HEAD`: git still finds a commit that a rebase dropped
   (decision 3), so without that check the test writer would write
   tests that `lets go records` then discards. The record names the
   contracts commit as its commit, so the test writer never reads the
   pull request body. The skill writes "its commit", not the code span
   of that key followed by the word field: `tests/contracts/fields.test.ts`
   reads that form as a `lets backlog` field, and the key belongs to
   `lets go records`. Anything else writes nothing, and stops with
   `failed` naming the check.
2. Read only these (D4): the change's delta specs and the main specs
   they change; `git show <contracts>` and the full current text of each
   file it changes; the public declarations of the boundaries the specs
   name (exported signatures and types, command usage and help text,
   schemas, package manifests); the non-code files the specs describe,
   such as skills, schemas, `flows.json` and the README; the project's
   existing tests and test helpers; the change's `.openspec.yaml`,
   `AGENTS.md`, `CLAUDE.md`, the test-runner configuration, the
   glossaries and `openspec/config.yaml`, which names the shared
   glossary. The checks of step 1 and the test runs of step 4 need the
   last group. A black-box test needs the declarations and the non-code
   files when the contracts commit does not touch them, as after an
   empty contracts commit, or in this repository, whose contract tests
   read skills and schemas. Read no pull request body, no `design.md`,
   `tasks.md`, `brainstorm.md` or `proposal.md`, and no function body
   of a source file the contracts commit does not change. The body
   holds the **Plan review** section, which quotes the plan, and may
   hold the builder's held notes (ADR-045 gives independence as the
   reason for the step).
3. Write black-box and invariant tests at public boundaries for the
   change's new or changed behavior: each ADDED requirement, each
   scenario of a MODIFIED requirement that is new or differs from the
   main spec, and each REMOVED requirement, whose test checks that the
   behavior is gone. A MODIFIED requirement carries its unchanged
   scenarios, which already pass, so they get no new test. An existing
   test that asserts the old behavior of a MODIFIED or REMOVED
   requirement, such as a test of `lets go records` that expects seven
   keys, is updated in the same `test:` commit, so it fails until the
   code changes and counts as one of the test writer's tests. Take each expected
   value from a spec scenario or a worked example. A requirement about
   wording that no test can check gets no test; the `test:` commit's
   message names each such requirement, so the builder does not stop on
   it (decision 8).
4. Run them. Each must fail because its behavior is missing. A test
   that passes is rewritten. When a new or changed behavior already
   exists, stop with `needs-input`, as the build does today.
5. Commit them in one `test:` commit with the `## Author` line (D5),
   or one empty `test:` commit when no requirement has new or changed
   behavior to test, as on a change with `skip_specs: true`, which has
   no delta specs (D17). A refused commit hook stops the step, as in
   the build.
6. Push the branch, write the **Tests** section's lines without
   printing the body (decision 6), and report.

It never writes or changes code, contracts, specs or the plan. It ships
in the standard flow only, because only `lets-standard` runs it.

### 8. The builder's rules for a test writer's tests

These rules go in the `lets-standard` apply instruction, beside the
Phase 2 and Phase 3 rules they qualify, so they hold whether `lets-go`
or a person runs the build. They name the `lets-test` skill as the one
that wrote the tests. That keeps `tests/contracts/skills.test.ts`
passing: a skill a schema names is required only in the flows that ship
that schema, so `lets-test` is not required in the minimal flow. They
apply when `lets go records <name>` prints a `test` record that is not
`null`, which it reads from the **Tests** section's `Tests:` line. A
`Tests:` line alone is not enough: after a reset that drops its commit,
the line stays in the body, and a build that trusted it would skip
Phase 2 with no tests on disk. The test writer's tests are every test
that the commit the record names adds or changes:

- Skip Phase 2. The test writer's commit holds the change's tests.
- In the build's first commit that ticks a task, tick the
  shared-contracts tasks and move each `- **Held deviation:** ` note
  into the ledger (decision 2). Commit no edit to tasks.md before it.
  A resumed build removes a held line whose note is already in the
  ledger.
- Tick a behavior task when the test writer's tests for the
  requirements it builds pass after its code, and write the command
  that ran as the tick's evidence. The planned verify command names
  test files and test-name patterns the planner chose, but the test
  writer never reads tasks.md and names its own tests. So the build
  does not edit the planned command, and it never counts a run that
  executes no test as a pass: on Node, a `--test-name-pattern` that
  matches nothing runs zero tests and exits 0.
- Never change, delete or weaken one of those tests on the builder's
  own judgment. The Phase 3 rule that lets the builder fix a mistake in
  its own test does not cover them.
- When the builder thinks one is wrong, or finds a requirement with
  new or changed behavior and no test, stop with `needs-input`. A
  requirement the `test:` commit's message names as wording that no
  test can check does not count. The requirement-coverage check skips
  it too, both when a task ends and in the integration task, because
  the main requirement *Check requirement coverage per task, and in
  full at the end* would otherwise demand a test for it. Name the test or requirement and the
  spec scenario it reads against (D8). Give the question no
  recommendation (D12): at `auto`, `lets-go` answers any question that
  has one, so the builder would approve its own edit.
- When a resumed build's answer approves a change, make only that
  change, in its own `test:` commit (D9). When a task is already
  ticked, record it under `## Deviations Ledger` in that commit. When
  none is, the commit changes no line of tasks.md, and the note goes in
  the **Tests** section as a `- **Held deviation:** ` line, which the
  first commit that ticks a task moves into the ledger. Before a task is
  ticked, `lets go records` reads any edit to tasks.md as a change to
  the plan (`lets/src/go/plan-review.ts`), so a note there would send
  the run back to review plan if the build stopped before its first
  tick. An answer that ends with "(lets-go
  accepted the step's recommendation; the user did not decide)" is not
  the user's: change no test, and stop with a `failed` report whose
  reason names the test and says that `lets-go` accepted a
  recommendation the question should not have had (D12). Asking again
  would fail too, because `lets-go` stops when a step asks a settled
  question again. Such an answer appears only when the
  no-recommendation rule was broken.

The glossary says the builder never edits the test writer's tests. D9's
approved change is made on the user's instruction, not the builder's
judgment, and the ledger records it. The *Test writer* entry stands.

### 9. Prose and fixed lines in `lets-go`

*The step table* gets the two rows and says that on `lets-standard` the
build runs in two rounds around the test step. *The step lines* gain:

- `Done build contracts: <date>. <evidence>` and
  `Done test: <date>. <evidence>`.
- For `build-contracts`: a line from the record, a fixed line for
  `lets-minimal`, and a fixed line for a row done with a `null` record
  and every task ticked: a change built before the round existed, or
  one rebased after its code round.
- The same three forms for `test`. Its record line carries `<writer>`.

*The step table* says what `<writer>` stands for and how it is filled.
No other section uses it, so `## Placeholders` gets no row for it. Its `<step>` row lists the six steps and the
build contracts round, as `shape`, `plan`, `review-plan`,
`build-contracts`, `test`, `build` and `review-build`; its `<for>` row
says `<for>` is `test` for the test step and `build` for build
contracts; and its `<session>` row names the two new steps. The
overview names build contracts and test among the steps and says that
`lets-minimal` skips them too. *The step table* says "six steps" for
"five steps" and "the other five steps" for "the other four steps",
matching the glossary's *Step* entry (D11), and says that build runs in
two rounds, so a walk prints seven lines. *The step lines* says "all
seven lines" for "all five lines".
*Walk the step table*, which says how to fill the other rows' Skip
lines, points to *The step table* for the build contracts and test
lines.

*The change's name* says `<for>` is `build` for build contracts and
`test` for the test step. *Run a step* names `delegate.test.guidance`,
and ranks the test step's options as for every step (decision 5). *Start the story run* in
`references/epic-run.md` also removes
`<name>-build-contracts-rounds.txt` and `<name>-test-rounds.txt`, so a
reused worktree starts the new rows with no counted rounds.

The main specs that count or list the rows say so too. The `lets-go`
delta modifies the finished-run lines, the counts of `Skipped` lines,
the null-record sentence, the fixed-lines list, `<session>`, the
guidance keys, *Review plan runs as a step, or is not in the route*,
whose walk now goes on to build contracts, and *lets-go names a step in
plain words in prose*, which lists the steps' plain names. The
`contract-first-builds` delta modifies "a phase that changes no file
makes no commit", *Check requirement coverage per task, and in full at
the end*, which skips the requirements a test writer names as wording,
*Tick a task when its test passes after its code*,
whose shared-contracts tasks the code round now ticks, and *Describe the
build's order the same way everywhere*, whose README rows now name the
test writer on the `standard` flow. The
README's step-skill count in *What is this thing?*, its step-skills
table and its flow tables name `lets-test`, and its `lets-go` section
names build contracts and test among the steps it runs, as a
requirement of the `lets-go` delta says.

## Risks / Trade-offs

- [A session forgets to write its line in the **Tests** section] →
  `lets go records` then says the row is not done, so `lets-go` fails
  the step with "reported done, but `lets go records` says it is not
  done". The user sees which row and why.
- [A session edits the pull request body and drops another section] →
  both skills say to replace only their own lines. Review build still
  sees the diff of the body in the pull request's history.
- [Two more sessions per change cost time and tokens] → accepted. The
  epic chose one test step per change, not one per task.
- [A test writer's tests miss a requirement, and the builder stops] →
  the stop names the requirement, so the user can answer "write it",
  and the resumed build writes it under D9's rule.
- [An empty commit looks odd in history] → it appears only when a
  `lets-standard` change has no contract or no behavior to test, and
  its message says why.
- [A rebase or a reset drops a commit the section names, or a rerun
  contracts round leaves an old `Tests:` line] → git still finds a
  dropped commit, so finding it is not enough. A record is `null` when
  its commit is not an ancestor of `HEAD`, the test record is `null`
  when the contracts commit is not an ancestor of the tests commit or is
  the same commit, and
  a contracts round that replaces its line removes the test step's
  lines. The row then runs again while some task is unticked. Once
  every task is ticked, both rows stay done: the code is built, and
  their Skip lines say that no round is on record for the branch (D13).
- [A contracts round runs again after an older round held a note] →
  it removes every `- **Held deviation:** ` line before it writes its
  own, so the code round moves only the current round's notes into the
  ledger.
- [A resumed build gets an answer about a test writer's test that
  `lets-go` accepted for the user] → the build changes no test and
  fails, naming the test. That can happen only if the builder gave the
  question a recommendation, so the failure points at that mistake
  (D12).
- [The test writer's `Co-Authored-By` trailer makes its family an
  author family for review build] → accepted by the user (D14). The
  code review covers the tests too, so the test writer is an author.
  When the test writer's family differs from the builder's and only two
  families are set up, the code review then cannot be independent, and
  its report says so. Changing `lets-review-build` is outside this
  story.
- [The guidance for the test step names nothing, so the test writer
  can be of the builder's family] → accepted by the user (D7). The
  test writer still runs in a fresh session from a prompt `lets`
  writes, and the **Tests** section names its model. A user who wants
  another family says so in `delegate.test.guidance`.

## Migration & Rollback

- No data migration. `lets go records` reads what is there.
- A change archived or fully built before this ships: both new rows are
  done with a `null` record, and `lets-go` prints their fixed lines.
- A change mid-build when the project moves to this release: its build
  row is not done and it has no **Tests** section, so `lets-go` runs the
  contracts round. That round finds the contracts already committed and
  makes an empty commit, and the test writer then adds tests for the
  change's requirements. To avoid the extra round, finish the build
  before bumping the pinned release.
- Rollback: revert the change. Older releases ignore the **Tests**
  section, and a change built under this one is still `all_done` to
  them.
