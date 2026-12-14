<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets-go` walks one step table: `plan`, `review-plan`,
  `build-contracts`, `build`, `review-build`. `lets go records <name>`
  prints each row's record and done answer; the walk reads nothing else
  (`lets/src/go/records.ts`, `lets/src/go/walk.ts`).
- The contracts round already records itself with the trailer
  `Lets-Step: build-contracts` (ADR-045). ADR-045 expects a later step
  to name itself with the same key and its own value.
- `lets delegate` already knows the `test` intent (#373): it reads
  `delegate.test.guidance`, and `lets delegate step run --for test`
  adds an `## Author` section, so the test writer's commit carries
  `Co-Authored-By: <model>`.
- `lets go step-prompt --for test` already prints a prompt that says
  ``Invoke the `lets-test` skill ...`` (`lets/src/go/step-prompt.ts`,
  `SKILL`). Nothing in it needs to change.
- `lets-build`'s *Apply* already runs `lets go records <branch>` before
  it builds, to find the contracts commit. That is where the code round
  can also read the `test` record.
- `planCommits` and `tasksTicked` in `lets/src/go/plan-review.ts` give
  the plan-change rule and whether a task is ticked. `records.ts`
  already computes `ticked` once per run.
- `tests/contracts/skills.test.ts` fails when a flow does not ship a
  skill that `lets-go` names. `lets-go` will name the `lets-test` skill
  in its step table, and the test step runs on every schema, so both
  flows ship it.
- The schemas' apply instructions write the failing tests themselves in
  Phase 2. They stay as they are (D18), so `lets-build` overrides them
  when a test record exists, as it already overrides them for the
  contracts round.

## Goals / Non-Goals

**Goals:**

- For a change whose delta specs add or change a requirement, and with
  no task ticked yet, `lets-go` runs the test step between the two build
  rounds, in its own session, on any schema.
- A rerun finds from Git alone whether the test step ran since the last
  contracts round.
- The code round, inside `lets-go` or run by hand, knows which tests are
  the test writer's, and keeps them.

**Non-Goals:**

- A check that stops a builder commit from changing the test writer's
  files. Until one ships, the rule is an instruction, and review build
  can see a change in the diff.
- Disputed tests (#412), removed behavior and wording-only requirements
  (#413), and a bug's reproduction (#375).
- Any change to `lets go step-prompt`, `lets delegate` or the schemas.

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`. It runs
  `lets go records` as a program in a temporary Git repository with a
  stand-in `gh` and a stand-in `openspec`. The `test` record, the
  needs-a-test-step rule, the `test` done answer, the key order and the
  `null-record` exception are all observable there. Its helper `commit`
  already makes empty commits and takes any message, so it needs no
  change.
- **Existing seams reused:**
  - `tests/go/records.test.ts`'s `lets-build and the trailer` test is
    the pattern for the new trailer test: it builds
    `Lets-Step: test` from the constants `records.ts` exports and
    checks that `skills/lets-test/SKILL.md` holds it.
  - `tests/go/records.test.ts`'s `help` test gains the names that
    *The help says what each record holds* adds.
  - `tests/contracts/skills.test.ts` checks that both flows ship
    `lets-test` once `lets-go` names it. `links.test.ts` and
    `fields.test.ts` read the new skill's links and `lets backlog`
    fields.
  - The release build in `nix flake check` builds both flows, so a
    `flows.json` slip fails there.
  - Skill text that no test reads (`lets-test`'s rules, `lets-build`'s
    code-round overrides, `lets-go`'s fixed lines) is checked by each
    task's verify command, which searches for the exact strings, and by
    review.

Name each new test so it starts with what it checks, such as
`the test record` or `the test done answer`, so a task can run only its
own tests with `--test-name-pattern`.

## Scrutiny Tier & Blast Radius

- **Tier:** medium. One subsystem, `lets go` and the `lets-go`,
  `lets-build` and new `lets-test` skills, on the patterns the contracts
  round set. It adds one record that a skill writes and a command reads,
  one row to the walk and one skill.
- **Blast radius:** `lets go records` and its help;
  `skills/lets-go/SKILL.md` and `references/epic-run.md`;
  `skills/lets-build/SKILL.md`; the new `skills/lets-test/SKILL.md`;
  `flows.json`; the README. `lets delegate`, `lets go step-prompt`, the
  backlog commands and both schemas are untouched. Anything else that
  parses `lets go records` output sees a new key.

## Decisions

### 1. A `test` row, started with `--for test`

The step table gets a row `test` between `build-contracts` and `build`.
Its printed name is "test". Unlike build contracts, test is a step of
its own, so `<step>` and `<for>` are both `test`: the session label is
`<name>-test`, the prompt comes from `lets go step-prompt --for test`,
and `lets delegate step instructions --for test` and
`lets delegate step run --for test` start it. `lets-go` ranks the
options as for any step: the guidance first, then the listed order
(D3). It adds no rule about the build model's family; a user who wants
another family says so in `delegate.test.guidance`.

`STEPS` in `walk.ts` becomes `plan`, `review-plan`, `build-contracts`,
`test`, `build`, `review-build`. The output's keys follow it: `plan`,
`review-plan`, `build-contracts`, `test`, `build`, `review-build`,
`done`, `disagreements`, `pull-request`.

`lets-go`'s prose says "the test step" and names the `lets-test` skill.
It does not say "test writer": that term has no entry in
`references/terms.md`, and adding one would widen *lets-go carries the
glossary's entries for its own terms*. "Test" is already a step in the
*Step* entry that `terms.md` copies.

*Alternative:* run the test step as a third build round with
`--for build`. It would credit the build model and read
`delegate.build.guidance`, which defeats the point of a separate
session, and `lets delegate` already has a `test` intent for it.

### 2. The record is a `Lets-Step: test` trailer after the contracts commit

ADR-046 records this decision. The test writer's commit carries
`Lets-Step: test` in its trailer block. The `test` record is the newest
commit with that trailer that comes after the `build-contracts`
record's commit.

Reading, in `records.ts`, after the `build-contracts` record:

1. When the `build-contracts` record is `null`, the `test` record is
   `null`, and the command runs no step below. The contracts record's
   full hash, `<C>`, is needed, so `contractsRecord` returns it beside
   `commit` and `date`, as `reviewPlanRecord` already returns `oid`.
2. Run
   `git log --ancestry-path -i --grep=Lets-Step: --format=%H%x00%h%x00%as%x00%(trailers:key=Lets-Step,valueonly,unfold,separator=%x1F) <C>..HEAD`.
   `<C>..HEAD` with `--ancestry-path` lists only commits that have `<C>`
   as an ancestor and are not `<C>`. So a test commit from before a
   newer contracts round, or one a merge brought in from another line
   of history, is not listed. `-i --grep` and `%(trailers:...)` work as
   in the contracts record: the grep only filters; the trailer format
   decides, matches the key in any case, and reads only the trailer
   block.
3. Walk the lines newest first and keep the first whose values, split
   on `\x1F` and never on `,`, hold one equal to `test` once trimmed.
   When none is kept, the record is `null`.
4. Void it when the commit itself changes a plan path:
   `git diff-tree -r --root --no-commit-id --name-only --no-renames -z <hash> -- openspec/changes/<name>/ docs/decisions/`
   prints a path. Without this, a test commit that ticks a task would
   hide its own edit once `HEAD` holds a ticked task.

There is no separate plan-change check after the test commit. Any
commit after the test commit is also after `<C>`, so a plan change
there already voids the `build-contracts` record, and step 1 makes the
`test` record `null`. There is no tree check either: being after `<C>`,
whose tree holds the change's `tasks.md`, already ties the commit to the
change.

The trailer's value is an exported constant of `records.ts`,
`TEST_TRAILER_VALUE = 'test'`, beside `STEP_TRAILER_KEY` and
`CONTRACTS_TRAILER_VALUE`. The two record readers share the trailer
parsing in one helper, which takes the value to look for and the range
to read.

*Alternative:* the same rule as the contracts record: the newest
trailer commit since the plan last changed, with a tree check. It
counts a test commit made before a contracts round that reran without a
plan change, such as after a reset that dropped the old contracts
commit. Tests written against contracts that no longer exist would then
count.
*Alternative:* a line in the pull request's body, as the closed plan for
#374 used. Its review round 6 found that a session which may not read
the body cannot safely edit it (finding 3). ADR-045 already rejected
the body for the contracts round.

### 3. When a change needs a test step, and when the row is done

`needsContracts` in `records.ts` becomes one function that takes the
set of section headings: the contracts round counts `ADDED`, `MODIFIED`
and `REMOVED`; the test step counts `ADDED` and `MODIFIED` (D1). Both
read `HEAD`'s tree with `git ls-tree` and `git cat-file`, only when the
change state is `ready`. To read the files once, the function returns
both answers from one pass.

`Facts` gains `needsTests: boolean | null` and `ticked: boolean`. The
`done` answer for `test`:

- archived: `true`; no change folder: `false`;
- `all_done`: `true`; `blocked`: `false`;
- `ready`: `true` when the change needs no test step, when a task is
  ticked (D13), or when the `test` record is not `null`; otherwise
  `false`.

`disagreements` leaves `test` out of `null-record`, as it does
`build-contracts`: the row is done with a `null` record whenever no
test step is due.

The ticked rule reads `HEAD`'s `tasks.md` through `tasksTicked`, which
`records.ts` already calls for the contracts record. The test writer
itself never reads `tasks.md`: `lets go records` decides for it.

### 4. `lets-test` owns the test step's rules

Under ADR-029, a step skill owns its rules. `skills/lets-test/SKILL.md`
is a new skill with these sections:

- *Find where you are*: the five checks of *The lets-test skill runs the
  test step*, in order. Each failed check writes nothing and ends with a
  `failed` report that names it. The contracts commit is the
  `build-contracts` record's `commit`.
- *What to read*: the allowed list and the never list of the spec. The
  allowed list includes "the source files that declare those
  boundaries". The closed plan tried "read the declarations, never the
  function bodies", and its review round 6 found that a file read loads
  the bodies anyway (finding 7). Here the source may be read, and the
  rule that keeps the tests independent is where the expected values
  come from: a spec's requirement or scenario, never code. Before the
  code round, the code that the tests check does not exist, so reading
  today's source shows the test writer only how to call the boundary.
  The never list adds every file under `openspec/changes/<name>/` other
  than `specs/` and `.openspec.yaml`, such as `adr.md`, because the
  packet's allowed list does not include them.
- *What to test*: each ADDED requirement and each new or changed
  scenario of a MODIFIED requirement, found by comparing it with the
  main spec's requirement of the same name. The test writer runs its
  tests; each must fail because the behavior is missing. A test that
  passes is rewritten; a behavior that exists already ends the step with
  `failed` and no commit (D10).
- *What to change*: test files, helpers and fixtures only (D8). A
  missing contract means no test for that requirement (D9).
- *Commit*: one `test:` commit with the `Tested:` and `No test:`
  paragraphs and the trailer block, empty when no requirement has a test
  (D11, D12). A hook that refuses the commit ends the step with
  `failed`, as the apply instruction's rule says to stop, and is never
  bypassed. No push, as the contracts round does not push. A worked
  example of the message, like the one in `lets-build`'s contracts round.

The `Tested:` and `No test:` lines name the capability, the
requirement's name, and the tests with their files, or the reason. An
example:

```text
test: add the failing tests for test-writer-step

Tested:
- go-records, Test's record is the newest test commit after the contracts commit: tests/go/records.test.ts "the test record: a test commit", "the test record: no contracts record"

No test:
- lets-go, The README names the test step and lets-test: wording in README.md that no test reads

Lets-Step: test
Co-Authored-By: gpt/gpt-6-luna
```

*Alternative:* put the test step's rules in `lets-build`, as one more
round. The test writer would then load the builder's instructions,
including the Deviations Ledger and the apply instruction it must not
follow, and `lets go step-prompt` already names `lets-test`.

### 5. `lets-build`'s code round keeps the test writer's tests

*Apply* in `skills/lets-build/SKILL.md` already reads the
`build-contracts` record in step 2. It gains a step after the contracts
hand-off: read the `test` record in the same output. When it is not
`null`, its `commit` is the test commit, `<test>` below. The agent
reads `git log -1 --format=%B <test>` and
`git show --format= <test>`. It reads the full diff, not only the
paths, because a file can hold both the test writer's helpers and the
project's own, and only the diff shows which are the test writer's.
Then it builds with these overrides of the apply instruction:

- Phase 2 writes no test for a requirement that the `Tested:` paragraph
  names, and writes failing tests, as today, for the others (D17). The
  build's one `test:` commit then holds only those, or there is no
  Phase 2 commit when every requirement is tested.
- It never changes, deletes, skips or weakens a test, helper or fixture
  of the test writer's (D16). It may add its own tests to the same
  files. The apply instruction's rule for fixing a mistake in a Phase 2
  test applies only to its own tests.
- When it thinks a test writer's test is wrong, it changes nothing in
  that test and stops with `failed`, naming the test and its file (D15).
  Asking the user is #412.
- It ticks a behavior task only when the test writer's tests for the
  task's requirements pass after the task's code, with its own tests for
  the rest. The agent already decides which requirements a task builds
  for the per-task coverage check that the apply instruction asks for,
  and it matches those requirements to the `Tested:` lines by name.

With a `null` `test` record, *Apply* is as today. `lets-build` run
alone reads the same record (D19), so a hand run after a test step keeps
the same rules.

The code round needs no word in its prompt for this: the trailer on the
branch says a test step ran, as it does for the contracts round.

### 6. Prose, fixed lines and the README

- *The step table*: the `test` row, with the skill "the `lets-test`
  skill", the record "The newest commit with a `Lets-Step: test`
  trailer after the contracts commit", and three Skip lines: the record
  line, and two fixed lines for a `null` record, picked by the same
  output's `build` answer. The intro names the test step between the
  two build rounds, and says it is done without a session when no test
  step is due. `--name`, file names and the *Step* column add `test`.
- *The step lines*: `Done test: <date>. <evidence>`, and "all seven
  lines" for "all six lines".
- *Walk the step table*: the walk's order names test, and the fixed-line
  rule covers test with a `null` record.
- *The change's name* and *Run a step*: `<for>` is `test` for the test
  step, which reads `delegate.test.guidance`.
- *Placeholders*: the `<step>`, `<for>` and `<session>` rows name test.
- The overview at the top names the test step.
- `references/epic-run.md`, *Start the story run*: also remove
  `<path>/.workspace/lets-go/<name>-test-rounds.txt`.
- README: the `lets-go` section names the test step; the step-skills
  table gets a `lets-test` row; *What is this thing?* says five step
  skills; both columns of the flows table name `lets-test` and say a
  test writer writes the failing tests between the contracts and the
  code; the `standard` stages table's apply row says the same. The
  *Development* table's `tests/` row says the `lets go records` tests
  also check the test step's trailer.

## Risks / Trade-offs

- [The test writer forgets the trailer] → `lets go records` says the row
  is not done after the step, and `lets-go` prints
  `Failed test: the step reported done, but lets go records <name> says it is not done`.
- [The code round edits a test writer's test anyway] → nothing stops the
  commit yet; the rule is an instruction. Review build sees the change
  in the diff, and the epic's *Should* list has a check for it.
- [The test writer reads source code and copies its values into a test]
  → the skill says expected values come only from the specs. Before the
  code round, the code that the tests check does not exist, so there is
  little to copy.
- [A plan changes after the test step, before any task is ticked] → the
  change voids the `build-contracts` record, the contracts round reruns,
  and the old test commit, now before the new contracts commit, no
  longer counts, so the test step reruns. The old tests stay in the
  tree; the new test writer may change them, since they are test files.
- [A plan changes after a task is ticked] → the contracts round reruns,
  but the test step is done without a session (D13), and the code round
  tests the new requirements under today's rules. The old test commit
  no longer counts, so the code round treats no test as the test
  writer's. The tests it wrote stay in the tree and are just tests.
- [A change mid-build when this ships] → a ticked task makes the test
  step done without a session, so its build goes on as before.
- [The test writer gives a requirement no test because a contract is
  missing] → the code round tests it under today's rules, and the
  `No test:` line says why.
- [The code round matches a `Tested:` line to the wrong task] → a task
  is then ticked before or after its tests pass, not without them: the
  integration task runs every test, the test writer's included, and
  ticks only when all pass.
- [A test commit edits the plan] → it voids its own record and, before
  any tick, the contracts record too, so `lets-go` fails the step
  instead of building on it.
- [Something other than `lets-go` parses `lets go records` output and
  expects eight keys] → the key is added in the walk's order. `lets-go`
  and `lets` ship together; the help names the keys.
- [Three sessions per build cost time and tokens] → only for a change
  that adds or changes a requirement, and only before a task is ticked.

## Migration & Rollback

- No data migration. `lets go records` reads what Git holds.
- An archived change, or one with every task ticked: the test row is
  done with a `null` record, and `lets-go` prints the "every task is
  ticked" line.
- A change mid-build, with a ticked task, when the project moves to this
  release: the test row is done without a session, and the code round
  builds as today.
- A change planned but not yet built: if its delta specs add or change
  a requirement, the test step runs after the contracts round.
- Rollback: revert the change. Older releases ignore the trailer, and
  their code round writes its own tests for every requirement, which
  sit beside the test writer's.
