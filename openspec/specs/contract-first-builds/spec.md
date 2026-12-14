# Contract-first builds

## Purpose

Say how the build step works a change: it fixes every task's contracts
first, writes every task's black-box and invariant tests next and commits
them failing, and writes the code task by task last, instead of writing a
failing unit test before each piece of code.

## Requirements

### Requirement: Retire the test-first skill

Let's Spec SHALL ship no skill named `lets-test-first`, in either flow. No
skill, schema, `flows.json` entry, `flake.nix` check or README table SHALL
name `lets-test-first`. A test SHALL name it only to check that it is gone.
Archived changes and decision records keep their text.

#### Scenario: A release is built
- **WHEN** the release for the standard flow or the minimal flow is built
- **THEN** its skills include `lets-verify-contracts` and do not include `lets-test-first`

#### Scenario: A project syncs the new release
- **WHEN** a project that has `.agents/skills/lets-test-first/` from an earlier release runs `lets sync` with this release
- **THEN** `.agents/skills/lets-test-first/` no longer exists and `.agents/skills/lets-verify-contracts/SKILL.md` does

#### Scenario: Shipped text names the old skill
- **WHEN** a reader searches `skills/`, `schemas/`, `flows.json`, `flake.nix` and `README.md` for `lets-test-first`
- **THEN** the search finds nothing

### Requirement: Build each task contract first

The apply instruction of `lets-standard` and of `lets-minimal` SHALL tell
the build agent to work the whole change through the three phases of the
`lets-verify-contracts` skill, one phase at a time: Phase 1 writes every
task's contracts, then Phase 2 writes every task's black-box and invariant
tests, then Phase 3 writes the code, task by task. On `lets-standard`, the
apply instruction SHALL allow `[parallel]` tasks in concurrent subagents only
in Phase 3. The `lets-build` skill SHALL name `lets-verify-contracts` as the
skill the apply instruction uses. Neither SHALL say "test-first".

#### Scenario: The standard apply instruction is read
- **WHEN** a build agent reads the apply instruction from `openspec instructions apply` on a `lets-standard` change
- **THEN** it names the `lets-verify-contracts` skill and says to run Phase 1 for every task, then Phase 2 for every task, then Phase 3 task by task, and it does not say "test-first"

#### Scenario: The minimal apply instruction is read
- **WHEN** a build agent reads the apply instruction on a `lets-minimal` change
- **THEN** it names the `lets-verify-contracts` skill and says to run Phase 1 for every task, then Phase 2 for every task, then Phase 3 task by task, and it does not say "test-first"

#### Scenario: Parallel tasks on the standard flow
- **WHEN** a build agent on a `lets-standard` change reaches two `[parallel]` tasks whose sections are done
- **THEN** the apply instruction lets it run them in concurrent subagents in Phase 3, and in Phases 1 and 2 it works every task itself

#### Scenario: The build skill is read
- **WHEN** a reader opens `skills/lets-build/SKILL.md`
- **THEN** its Apply section names `lets-verify-contracts`, and the skill does not say "test-first"

### Requirement: Keep expected values independent and external clients replaceable

Both apply instructions SHALL say, in one paragraph, that a test's expected
values must not come from the code's own logic, and that code takes its
external clients as inputs so a test can substitute them.

#### Scenario: A build agent reads the test rules
- **WHEN** a build agent reads either apply instruction
- **THEN** it finds that expected values must not be computed by the code under test, and that external clients are passed in so a test can replace them

### Requirement: Constrain a project that has no static checks

Both apply instructions SHALL say that Phase 1 runs the static checks the
project has, such as a type checker or a linter. When the project has none,
Phase 1 SHALL end once the contracts are written down, as signatures, usage
text or spec scenarios, and the skill's first exit criterion, on type checks
and linting, is then met. Phase 2's failing black-box test then shows what
the code must do.

Where the static check or a test needs a body to compile or import, both
apply instructions SHALL tell the build agent to give each new entry point
a stub that only fails, such as one that throws "not implemented", and holds
no logic. A Phase 2 test that fails on such a stub fails because the
behavior is missing; a test that does not compile or import has not run.

#### Scenario: The project has a type checker
- **WHEN** a build agent works a task in a project whose checks include a type checker
- **THEN** the apply instruction tells it to end Phase 1 by running that type checker against the new contracts

#### Scenario: The project has no compiler or type checker
- **WHEN** a build agent works a task in a project of shell scripts tested with bats and no linter
- **THEN** the apply instruction tells it that Phase 1 ends once the contracts are written down, that the skill's first exit criterion is then met, and that the failing black-box test in Phase 2 shows what the code must do

#### Scenario: A typed project needs a body to compile
- **WHEN** a build agent in Phase 1 declares a new function in a TypeScript project, and the type checker needs the function to have a body
- **THEN** the apply instruction tells it to write a stub that only throws "not implemented", so the type check passes and the Phase 2 test fails on the stub because the behavior is missing

### Requirement: Check requirement coverage per task, and in full at the end

Both apply instructions SHALL say that, when a task ends, the skill's
requirement-coverage check covers only the spec requirements that task
builds. The integration task, which runs last, SHALL check that every
requirement in the change's specs has at least one black-box or invariant
test.

#### Scenario: A task covers some requirements
- **WHEN** a build agent finishes a task that builds two of the change's five requirements
- **THEN** the apply instruction asks it to check that those two have a black-box or invariant test, and not the other three

#### Scenario: The integration task ends
- **WHEN** a build agent finishes the integration task
- **THEN** the apply instruction asks it to check that every requirement in the change's specs has a black-box or invariant test

### Requirement: Order the contract-first skill Constrain, Verify, Synthesize

Let's Spec SHALL ship a skill named `lets-verify-contracts` whose three
phases come in this order: Phase 1, Constrain (contracts and types);
Phase 2, Verify (black-box and invariant tests, written before the code);
Phase 3, Synthesize (code). Its description and its title SHALL name that
order. The unit-test exception for a complex private function SHALL sit in
Synthesize, because that function does not exist during Verify. The
bug-reproduction exception SHALL stay in Verify. The skill's Hard Rules and
Exit Criteria SHALL stay as #304 wrote them. The skill SHALL ship no
reference files.

#### Scenario: A reader reads the skill's phases
- **WHEN** a reader opens `skills/lets-verify-contracts/SKILL.md`
- **THEN** its description says "Constrain-Verify-Synthesize", its title is "Constrain, Verify, Synthesize", and its headings are, in order, "Phase 1: Constrain", "Phase 2: Verify" and "Phase 3: Synthesize"

#### Scenario: Verify comes before the code
- **WHEN** a reader reads the skill's Verify phase
- **THEN** its opening says the tests are written before the code exists and fail until Synthesize builds it, and it keeps the exception for a bug-reproduction test, whose fix it leaves to Synthesize

#### Scenario: The private-function exception moves to Synthesize
- **WHEN** a reader reads the skill's Synthesize phase
- **THEN** it allows a narrow unit test for a pure function with complex branching that is awkward to reach from the public boundary, and the Verify phase does not

#### Scenario: The rules and exit criteria are unchanged
- **WHEN** a reader compares the skill's *Hard Rules* and *Exit Criteria* sections with the fenced source text in issue #304
- **THEN** the two sections are identical

#### Scenario: The skill has no references
- **WHEN** a reader lists `skills/lets-verify-contracts/`
- **THEN** it holds `SKILL.md` and nothing else

### Requirement: Tick a task when its test passes after its code

Both apply instructions SHALL tell the build agent to tick a behavior task
only when its black-box or invariant test passes after Phase 3 has written
the task's code. A task in the shared-contracts section SHALL be ticked in
Phase 1, when the project's static check passes on its contracts. In
Phase 3, the skill's last exit criterion, that the full test suite passes,
SHALL allow the failing Phase 2 tests of tasks not yet built; the
integration task SHALL run the full suite with every test passing.

#### Scenario: Later tasks' tests still fail
- **WHEN** a build agent finishes the first of three behavior tasks in Phase 3, its own test passes, and the Phase 2 tests of the other two still fail
- **THEN** the apply instruction tells it that the full test suite may still hold those failing tests, so it ticks and commits the first task

#### Scenario: A behavior task's test passes in Phase 3
- **WHEN** a build agent finishes a behavior task's code in Phase 3 and the task's verify command passes
- **THEN** the apply instruction tells it to tick the task, with the evidence on the same line

#### Scenario: A behavior task's test fails in Phase 2
- **WHEN** a build agent has written a behavior task's test in Phase 2 and the test fails, as it must
- **THEN** the apply instruction tells it to leave the task unticked

#### Scenario: A shared-contracts task
- **WHEN** a build agent finishes a shared-contracts task in Phase 1 and the project's static check passes
- **THEN** the apply instruction tells it to tick the task in Phase 1

### Requirement: Commit the contracts, then the failing tests, then each task's code

Both apply instructions SHALL tell the build agent to commit in this
pattern:

- one commit for all Phase 1 contracts, with the ticks of the
  shared-contracts tasks;
- one `test:` commit for all Phase 2 tests, which fail;
- one commit per task in Phase 3, holding that task's code and its tick.

A phase that changes no file SHALL make no commit. On `lets-standard`, the
apply instruction SHALL tell the build agent to hold a `## Deviations
Ledger` note from Phase 1 or Phase 2 until the first Phase 3 commit,
because before a task is ticked `lets-go` reads an edit to tasks.md as a
change to the plan. When the build agent stops before then, it SHALL put the
held note in what it tells the user.

#### Scenario: A change with shared contracts and three behavior tasks
- **WHEN** a build agent builds a change with one shared-contracts task and three behavior tasks
- **THEN** the apply instruction asks for five commits: one for the contracts, one `test:` commit for the three tests, and one for each behavior task's code

#### Scenario: A chore with no behavior to test
- **WHEN** a build agent builds a change whose tasks add no black-box or invariant test
- **THEN** the apply instruction asks for no Phase 2 commit

#### Scenario: The failing tests are committed
- **WHEN** a build agent has written every Phase 2 test
- **THEN** the apply instruction tells it to run them, to check that each fails because the behavior it checks is missing, and to commit them in one `test:` commit while they fail

#### Scenario: A departure found in Phase 1
- **WHEN** a build agent on a `lets-standard` change records a small departure from the plan during Phase 1
- **THEN** the apply instruction tells it to commit the `## Deviations Ledger` note with the first Phase 3 commit, not with the contracts

#### Scenario: A stop before Phase 3 with a held note
- **WHEN** a build agent on a `lets-standard` change holds a `## Deviations Ledger` note from Phase 1 and then stops in Phase 2 to ask the user
- **THEN** the apply instruction tells it to put the note in what it tells the user

### Requirement: Rewrite a test that passes before its code exists

Both apply instructions SHALL tell the build agent that a Phase 2 test which
passes before its code exists is wrong, and to rewrite it until it fails
because the behavior is missing. When the behavior turns out to exist
already, the agent SHALL stop and ask the user, because the plan assumed it
was missing.

#### Scenario: A new test passes at once
- **WHEN** a build agent runs a test it has just written in Phase 2 and the test passes
- **THEN** the apply instruction tells it to rewrite the test until it fails because the behavior is missing

#### Scenario: The behavior already exists
- **WHEN** a build agent finds, while rewriting a Phase 2 test, that the code already has the behavior the task plans
- **THEN** the apply instruction tells it to stop and ask the user

### Requirement: Change a Phase 2 test only to fix a mistake in it

Both apply instructions SHALL tell the build agent that in Phase 3 it may
change a test it wrote in Phase 2 only to fix a mistake in the test itself.
It SHALL never change an expected value to match what the code produces,
and SHALL never delete or weaken a test to make it pass. On `lets-standard`
it SHALL record each fix under `## Deviations Ledger` in tasks.md. On
`lets-minimal`, which has no ledger, it SHALL record the fix in the commit
message of the task's commit.

#### Scenario: A test has a typo in its setup
- **WHEN** a build agent on a `lets-standard` change finds in Phase 3 that a Phase 2 test calls the command with a misspelled flag
- **THEN** the apply instruction lets it fix the test and tells it to record the fix under `## Deviations Ledger`

#### Scenario: A test fixed on lets-minimal
- **WHEN** a build agent on a `lets-minimal` change fixes a mistake in a Phase 2 test
- **THEN** the apply instruction tells it to record the fix in the commit message of that task's commit

#### Scenario: The code gives another value than the test expects
- **WHEN** a build agent's code returns 41 where a Phase 2 test, taken from the spec, expects 42
- **THEN** the apply instruction forbids changing the expected value to 41, and forbids deleting or weakening the test

### Requirement: Stop when a commit hook refuses the failing tests

Both apply instructions SHALL tell the build agent to stop and tell the user
when a commit hook refuses the Phase 2 commit, for example because the hook
runs the tests. The agent SHALL never bypass the hook, for example with
`--no-verify`.

#### Scenario: A hook runs the tests
- **WHEN** a build agent commits the Phase 2 tests in a project whose pre-commit hook runs the test suite, and the hook refuses the commit
- **THEN** the apply instruction tells it to stop and tell the user, and not to commit with `--no-verify`

### Requirement: Describe the build's order the same way everywhere

`skills/lets-build/SKILL.md` and `README.md` SHALL describe the build as
contracts first, then failing tests, then code, and SHALL not say the build
makes one commit per task.

#### Scenario: The build skill describes the order
- **WHEN** a reader opens `skills/lets-build/SKILL.md`
- **THEN** its description and its Apply section say the build writes the contracts, then failing tests, then the code

#### Scenario: The README is read
- **WHEN** a reader reads the README's step-skills table and its two flow tables
- **THEN** the `lets-build` row, the *Building* row and the apply stage's row say contracts, then failing tests, then code, and none says "One commit per task"

### Requirement: The contracts round commits only the contracts
When its prompt says to run `lets-build` in its contracts round, `skills/lets-build/SKILL.md` SHALL tell the build agent to run only Phase 1, Constrain, for the pending tasks, and then stop. In that round the agent SHALL:

- tick no task, not even a shared-contracts task;
- change no path under `openspec/changes/<name>/` or `docs/decisions/`, because the delta specs are already contracts and a change there is a change to the plan;
- make exactly one commit, whose trailer block, the message's last paragraph, holds `Lets-Step: build-contracts` with the prompt's `Co-Authored-By` line;
- make that commit empty, with `git commit --allow-empty`, when Phase 1 changes no file, with a message that says the specs are the only contracts;
- put each Deviations Ledger note from Phase 1 in that commit's message, in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block, and never in `tasks.md`;
- end with a `done` report whose evidence names that commit.

This section SHALL override the apply instruction's rules for ticking a shared-contracts task in Phase 1 and for a phase that changes no file. The schemas' apply instructions SHALL not change.

#### Scenario: A change with a new command
- **WHEN** the contracts round builds a change whose one behavior task adds a command, and Phase 1 writes the command's types and a stub that throws "not implemented"
- **THEN** the skill tells the agent to make one commit holding the types and the stub, with `Lets-Step: build-contracts` in its trailer block, and to leave `tasks.md` unchanged

#### Scenario: A change with no contract to write
- **WHEN** the contracts round builds a change whose tasks only edit skill text, so Phase 1 changes no file
- **THEN** the skill tells the agent to make one empty commit with `git commit --allow-empty`, whose message says the specs are the only contracts and whose trailer block holds `Lets-Step: build-contracts`

#### Scenario: A shared-contracts task
- **WHEN** the contracts round finishes a shared-contracts task and the project's static check passes
- **THEN** the skill tells the agent to leave the task unticked

#### Scenario: A departure found in the contracts round
- **WHEN** the contracts round records a small departure from the plan
- **THEN** the skill tells the agent to write it as a `- ` line under a `Deviations Ledger:` paragraph of the contracts commit's message, and to leave `tasks.md` unchanged

#### Scenario: A partly built change
- **WHEN** the contracts round runs on a change whose first task is ticked and whose second task's contracts are already committed
- **THEN** the skill tells the agent to write contracts for pending tasks only, and to make an empty commit when none is missing

### Requirement: The code round picks up after the contracts round
In this requirement, the contracts commit of the change is the commit that the `build-contracts` record of `lets go records <name>` names, as its `commit`. *Build contracts' record is the newest contracts commit since the plan last changed*, in *go-records*, says which commit that is, so `lets-build` applies the same tree check and the same plan rule as `lets go records`. The branch holds no contracts commit of the change when the record is `null`: for example, when the only commit with the trailer belongs to another change, belongs to an archived change that had the same name, or comes before a change to the plan.

When `lets-build` runs without the words `contracts round` in its prompt, `skills/lets-build/SKILL.md` SHALL tell the build agent to run `lets go records <name>` from the repo root before it builds. When that command exits non-zero, the agent SHALL show its stderr, build nothing and stop. When the record is not `null`, the skill SHALL tell the agent that a contracts round ran. The agent SHALL build as the apply instruction says, with one override of its own: it SHALL not tick a shared-contracts task in Phase 1, as the apply instruction says, but only in its first commit that ticks a task, as this requirement says. When the `test` record is not `null`, the overrides of *The code round keeps the test writer's tests* apply too. The contracts are already committed, so a Phase 1 tick would commit an edit to `tasks.md` before any behavior task is ticked.

The agent SHALL hand off from the contracts round only while `openspec/changes/<name>/tasks.md` is the same in `HEAD` as in the contracts commit: `git diff --quiet <commit> HEAD -- openspec/changes/<name>/tasks.md` exits 0. Then its first commit that ticks a task SHALL also:

- tick each shared-contracts task whose contracts are committed, with its evidence on the same line;
- when `tasks.md` has a `## Deviations Ledger` heading, copy each `- ` line of the `Deviations Ledger:` paragraph of the contracts commit's message into it.

When that command exits 1, a commit after the contracts commit changed `tasks.md`: an earlier session's hand-off, or an edit to `tasks.md` made while a task was already ticked, which does not void the record. The agent SHALL copy no note; the notes stay in the contracts commit's message. Its first commit that ticks a task SHALL still tick each shared-contracts task whose contracts are committed and that is not yet ticked, so no such task is left unticked. After a hand-off, every such task is ticked, and the agent ticks nothing extra. When it exits with any other code, the agent SHALL show its stderr and stop. When `tasks.md` has no `## Deviations Ledger` heading, as on `lets-minimal`, the agent SHALL add none and copy nothing: the notes stay in the contracts commit's message, as `lets-minimal` keeps its notes in commit messages. When every pending task is a shared-contracts task, the hand-off commit SHALL be a commit of its own. Before that commit, the agent SHALL commit no edit to `tasks.md`.

#### Scenario: The first behavior task
- **WHEN** the code round finishes the code of the first behavior task, after a contracts commit whose message holds a `Deviations Ledger:` paragraph with one note, on a change with one shared-contracts task, and `tasks.md` is unchanged since the contracts commit
- **THEN** the skill tells the agent to tick the behavior task and the shared-contracts task, and to add the note under `## Deviations Ledger`, in that one commit

#### Scenario: Only shared-contracts tasks
- **WHEN** the code round runs on a change whose only pending task is a shared-contracts task whose contracts the contracts commit holds
- **THEN** the skill tells the agent to tick that task in a commit of its own

#### Scenario: Two contracts commits
- **WHEN** two commits carry `Lets-Step: build-contracts`, because the plan changed between them, each message holds a `Deviations Ledger:` paragraph, and the `build-contracts` record names the newer one
- **THEN** the skill tells the agent to copy only the newer commit's notes

#### Scenario: A resumed code round
- **WHEN** an earlier code round session ticked task 1.1 and the shared-contracts task and copied the contracts commit's note, then stopped, so `tasks.md` in `HEAD` differs from the contracts commit's copy, and a new session builds the change
- **THEN** the skill tells the agent to tick no extra task and to copy no note, so the note appears once under `## Deviations Ledger`

#### Scenario: A task list edited after the contracts commit
- **WHEN** task 1.1 was ticked before the contracts commit, a later commit edits only the wording of task 2.2 in `tasks.md`, so the `build-contracts` record still names the contracts commit, and the shared-contracts task 2.1 is unticked
- **THEN** the skill tells the agent to tick task 2.1 in its first commit that ticks a task, and to copy no note

#### Scenario: No record
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt for the change `lets-go-chore`, and `lets go records lets-go-chore` prints a `null` `build-contracts` record, because the only commit that carries `Lets-Step: build-contracts` belongs to another change or to an archived change that was also named `lets-go-chore`
- **THEN** the skill tells the agent to build as *lets-build run alone builds in one session* says, and to copy no note from that commit

#### Scenario: The records cannot be read
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt, and `lets go records lets-go-chore` exits 4
- **THEN** the skill tells the agent to show the command's stderr, build nothing and stop

#### Scenario: A lets-minimal change
- **WHEN** the code round runs on a `lets-minimal` change whose `tasks.md` has no `## Deviations Ledger` heading, after a contracts commit of the change whose message holds a `Deviations Ledger:` paragraph
- **THEN** the skill tells the agent to add no `## Deviations Ledger` heading to `tasks.md` and to copy no note

### Requirement: lets-build run alone builds in one session
When `lets-build` runs without the words `contracts round` in its prompt, and `lets go records <name>` prints a `null` `build-contracts` record, so the branch holds no contracts commit of the change, as *The code round picks up after the contracts round* defines one, it SHALL build as it did before build rounds existed: contracts, then failing tests, then code, in one session, as the apply instruction says. When the `test` record of the same output is not `null`, as for a bug whose change needs no contracts round, the overrides of *The code round keeps the test writer's tests* SHALL apply too. Its commits SHALL carry no `Lets-Step:` trailer.

#### Scenario: Someone builds a change by hand
- **WHEN** a person asks an agent to build the planned change on the current branch, and `lets go records <name>` prints a `null` `build-contracts` record and a `null` `test` record
- **THEN** `lets-build` runs all three phases in that session, ticks the shared-contracts tasks in Phase 1 as the apply instruction says, and no commit it makes carries a `Lets-Step:` trailer

#### Scenario: A bug with a reproduction and no contracts round
- **WHEN** the code round builds the change `lets-go-bug`, and `lets go records lets-go-bug` prints a `null` `build-contracts` record and the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-build` reads commit `9c0ffee`, keeps its reproduction as it is, and changes the code until the reproduction passes

### Requirement: The contracts round's words and trailer match on both sides
The words `in its contracts round` that `lets go step-prompt` writes for `build-contracts` SHALL appear in `skills/lets-build/SKILL.md`. The trailer `Lets-Step: build-contracts` that `lets go records` reads SHALL appear in `skills/lets-build/SKILL.md`. `lets/src/go/records.ts` SHALL export the trailer's key and value, and use them to read the record. A Node test SHALL read the prompt's words from `lets go step-prompt` output and the trailer from what `records.ts` exports, never from text typed into the test, and SHALL fail, naming the missing text, when either side changes without the other.

#### Scenario: The skill drops the trailer
- **WHEN** an edit removes `Lets-Step: build-contracts` from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: build-contracts` and `skills/lets-build/SKILL.md`

#### Scenario: The command's trailer changes
- **WHEN** an edit changes the trailer that `lets/src/go/records.ts` exports to `Lets-Step: contracts`, and `skills/lets-build/SKILL.md` keeps `Lets-Step: build-contracts`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: contracts` and `skills/lets-build/SKILL.md`

#### Scenario: The prompt's words change
- **WHEN** an edit changes the `build-contracts` prompt's words `in its contracts round` in `lets go step-prompt`, and `skills/lets-build/SKILL.md` keeps the old words
- **THEN** `pnpm test` fails, and the failure names the prompt's new words and `skills/lets-build/SKILL.md`

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is, with or without a contracts commit. The test writer's tests are each test that the test commit's `Tested:` paragraph names, the reproduction of a bug among them, and every test, helper and fixture that the test commit adds or changes. A wording requirement is one that a `- ` line of the test commit's `No test:` paragraph names with a reason that starts `about wording that no test can check`, as *The test writer names each requirement about wording that no test can check*, in *test-step*, says.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. It SHALL read the `test` record whether or not the `build-contracts` record is `null`. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names or for a wording requirement, and no reproduction of a bug that a `- bug` line of that paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests. A requirement with new, changed or removed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph is the exception: the build agent asks the user about it first, as *The code round asks the user about a test writer's test* says;
- never to change, delete, skip or weaken a test writer's test, helper or fixture on its own judgment. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests. It changes one of the test writer's only as *The code round acts only on the user's own answer* says;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to raise it as *The code round asks the user about a test writer's test* says. In a `lets-go` step, the first dispute of a test goes to the test writer in a dispute round before the user is asked;
- to tick a behavior task that builds a requirement the `Tested:` paragraph names only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too;
- to tick a task that builds no requirement the `Tested:` paragraph names when, after the task's code, its planned verify command passes, and its own tests for the task's requirements, if it wrote any, pass too;
- in the requirement-coverage check at the end of each task and in the integration task's check that every requirement has a test, to skip each wording requirement, to count the test writer's tests, and to count as covered a requirement for which a Deviations Ledger note records that the user chose to leave it untested: a note under `## Deviations Ledger` in `tasks.md`, or a line of the `Deviations Ledger:` paragraph of a commit after the test commit whose message starts `test:`;
- to tick the task that fixes a bug only when the reproduction that the `- bug` line names passes, and to tick the integration task only when every such reproduction passes.

When the `test` record is `null`, the build agent SHALL build as the apply instruction says, with no override from this requirement. This holds inside `lets-go` and when someone runs `lets-build` alone.

#### Scenario: Phase 2 after the test step
- **WHEN** the code round builds a change whose test commit's `Tested:` paragraph names two of its three requirements, and its `No test:` paragraph names the third, whose contract was missing
- **THEN** the skill tells the agent to write a failing test for the third requirement only, in Phase 2, and to ask the user nothing about it

#### Scenario: A test writer's test the code does not pass
- **WHEN** the code round's code for task 2.1 returns 41, and a test writer's test, taken from a scenario, expects 42
- **THEN** the skill forbids changing the test, and tells the agent to change the code until the test passes

#### Scenario: A test writer's test the code round thinks is wrong
- **WHEN** the code round finds that a test writer's test in `tests/go/records.test.ts` expects a key that no scenario names
- **THEN** the skill tells the agent to leave the test as it is, and to raise it as *The code round asks the user about a test writer's test* says, not to stop with a `failed` report

#### Scenario: A behavior task's tick
- **WHEN** the code round finishes the code of task 2.1, which builds one requirement that the `Tested:` paragraph names with two tests, and both tests pass
- **THEN** the skill tells the agent to tick task 2.1

#### Scenario: A requirement the user chose to leave untested
- **WHEN** the integration task checks that every requirement has a test, and the Deviations Ledger holds a note that the user chose to leave the requirement *Records print as JSON* untested
- **THEN** the check counts *Records print as JSON* as covered

#### Scenario: A requirement left untested in a change with no Deviations Ledger
- **WHEN** the change's `tasks.md` has no `## Deviations Ledger` heading, task 2.1 builds the requirement *Records print as JSON*, and a commit after the test commit whose message starts `test:` holds a `Deviations Ledger:` paragraph that says the user chose to leave *Records print as JSON* untested
- **THEN** the coverage check of task 2.1 and the integration task's check both count *Records print as JSON* as covered

#### Scenario: A bug's fix
- **WHEN** the test commit's `Tested:` paragraph has the line `- bug #412: tests/go/records.test.ts "records: a bug with no delta spec"`, and the code round finishes the code of the task that fixes #412
- **THEN** the skill tells the agent to write no other reproduction of #412, and to tick the task only when that test passes

#### Scenario: A helper the test writer added
- **WHEN** the test commit adds a helper function to `tests/support/lets.ts`, and the code round wants to change its arguments
- **THEN** the skill forbids the change unless the user's answer approves it, because the helper is one of the test writer's

#### Scenario: No test record
- **WHEN** `lets go records lets-go-chore` prints a `null` `test` record, because a task was ticked before the test step could run
- **THEN** the skill tells the agent to write the failing tests in Phase 2 as the apply instruction says

#### Scenario: lets-build run by hand after the test step
- **WHEN** a person asks an agent to build the change on the current branch outside `lets-go`, and `lets go records <name>` prints a `test` record that is not `null`
- **THEN** `lets-build` writes no test for a requirement that the test commit's `Tested:` paragraph names, and changes none of the test writer's tests on its own judgment

#### Scenario: A wording requirement in Phase 2
- **WHEN** the test commit's `No test:` paragraph has the line `- lets-go, The README names the test step and lets-test: about wording that no test can check, how README.md's lets-go section reads`, and a pending task builds that requirement
- **THEN** the skill tells the agent to write no test for that requirement

#### Scenario: A task's coverage check with a wording requirement
- **WHEN** the code round finishes a task that builds two requirements, the `Tested:` paragraph names one, and the `No test:` paragraph names the other with a reason that starts `about wording that no test can check`
- **THEN** the skill tells the agent that the task's coverage check needs a test for the first requirement only

#### Scenario: The integration task's coverage check
- **WHEN** the code round reaches the integration task of a change with five requirements, the `Tested:` paragraph names four, and the `No test:` paragraph names the fifth with a reason that starts `about wording that no test can check`
- **THEN** the skill tells the agent to check that the four have a test, and not to stop for the fifth

#### Scenario: A task with no test writer's test
- **WHEN** task 3.1 builds only a wording requirement, its planned verify command is `pnpm test`, and `pnpm test` passes after the task's edit
- **THEN** the skill tells the agent to tick task 3.1, with the command as its evidence

### Requirement: The code round asks the user about a test writer's test
When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to ask a question, and to change nothing until it has the answer, in two cases:

- **A disputed test:** the build agent thinks a test, helper or fixture of the test writer's is wrong. The question SHALL name the test and its file, the requirement, and the spec scenario the test is read against. It SHALL quote the line of the spec that the build agent reads, give the build agent's evidence that the test does not match that line, and name the exact change the build agent would make to the test.
- **An unnamed requirement:** a requirement with new, changed or removed behavior that the pending tasks build, and that the test commit names in neither its `Tested:` paragraph nor its `No test:` paragraph. The question SHALL name the requirement and its spec scenarios, and ask whether the build agent should write a test for it. A requirement that the `No test:` paragraph names is not an unnamed requirement: the build agent writes its own failing test for it in Phase 2, unless it is a wording requirement, and asks nothing.

The question SHALL carry no recommendation, so that `lets-go` asks the user at either question mode whenever the question reaches the user. In a `lets-go` step, the build agent asks it by stopping with a `needs-input` report, as the step prompt's *Questions* section says. When someone runs `lets-build` alone, the build agent asks the user the same question in its own session, and no dispute round runs.

In a `lets-go` step, the question about a disputed test that has had no dispute round SHALL carry a `dispute` field: a mapping whose `test` is the test's name and whose `file` is the test's file. `lets-go` then sends the test back to the test writer before the user is asked, as *lets-go runs a dispute round for a disputed test*, in *lets-go*, says. A test has had its dispute round when the build's `## Answers` section holds a pair about the same test in the same file whose answer ends with `(the test writer settled this in a dispute round; the user did not decide)`, or whose question holds `The test writer found a gap in the specs:`. A question about a test that has had its dispute round SHALL carry no `dispute` field. It SHALL name the round's outcome: the commit that changed the test, the test writer's reason for keeping it, or the test writer's note on the gap. No question about an unnamed requirement SHALL carry a `dispute` field, and neither SHALL a question asked outside `lets-go`.

Before it stops with the `needs-input` report, the build agent SHALL leave no uncommitted change outside `.workspace/`: it discards its uncommitted edits for the task it has not finished, so that `git status` lists no path outside `.workspace/`, and the resumed build writes that task's code again.

#### Scenario: A disputed test in a lets-go step
- **WHEN** the code round thinks the test writer's test `records print the plan key` in `tests/go/records.test.ts` is wrong, because the scenario *A plan commit* expects `plan` and the test expects `planned`, and the build's prompt has no `## Answers` section
- **THEN** the build agent changes no test, leaves `git status` with no path outside `.workspace/`, and stops with a `needs-input` report whose one question names `records print the plan key`, `tests/go/records.test.ts`, the requirement, the scenario *A plan commit*, quotes the scenario's line that expects `plan`, and names the change from `planned` to `plan`; the question has no `recommendation`, and its `dispute` field holds `test: records print the plan key` and `file: tests/go/records.test.ts`

#### Scenario: A second dispute of the same test
- **WHEN** the resumed build's `## Answers` section answers the question about `records print the plan key` in `tests/go/records.test.ts` with `The test writer kept the test: the scenario A plan commit names the planned key. (the test writer settled this in a dispute round; the user did not decide)`, and the build agent still thinks the test is wrong
- **THEN** the build agent stops with a `needs-input` report whose question about that test has no `dispute` field and no `recommendation`, and holds the test writer's reason, `the scenario A plan commit names the planned key`

#### Scenario: A dispute after a gap
- **WHEN** the resumed build's `## Answers` section holds a question about `records print the plan key` that holds `The test writer found a gap in the specs:`, the user's answer `no`, and the build agent later thinks the test is wrong for another reason
- **THEN** its question about that test has no `dispute` field, and holds the test writer's note on the gap

#### Scenario: An unnamed requirement
- **WHEN** the change's delta specs add the requirement *Records print as JSON*, a pending task builds it, and the test commit's message names it in neither its `Tested:` nor its `No test:` paragraph
- **THEN** the build agent stops with a `needs-input` report whose question names *Records print as JSON* and asks whether to write a test for it, with no `recommendation` and no `dispute` field

#### Scenario: lets-build run by hand
- **WHEN** a person runs `lets-build` outside `lets-go`, and the build agent thinks a test writer's test is wrong
- **THEN** the build agent asks the person the same question in its own session, with no `dispute` field, and changes nothing in the test before the answer

### Requirement: The code round acts only on the user's own answer
When the user answers a question that *The code round asks the user about a test writer's test* describes, in the build agent's own session or in a resumed build's `## Answers` section, `skills/lets-build/SKILL.md` SHALL tell the build agent to act on the answer as follows:

- **The answer, in a resumed build's `## Answers` section, ends with `(lets-go accepted the step's recommendation; the user did not decide)`:** change no test and write no test for it, and stop with a `failed` report whose reason names the test or the requirement, says that the user did not decide the question, and tells the user to remove that question's pair from the build step's answers file in `.workspace/lets-go/` before running `lets-go` again. It SHALL not ask the question again.
- **Yes, about a disputed test:** make exactly the change the question named, and no other.
- **An answer that names another change to a disputed test:** make that change instead, and no other.
- **No, about a disputed test:** keep the test as it is, and change the code until the test passes.
- **Yes, about an unnamed requirement:** write a failing test for it in Phase 2, as the build agent's own test.
- **No, about an unnamed requirement:** write no test for it, and record a Deviations Ledger note that the user chose to leave it untested.

The build agent SHALL make each approved change to a test writer's test in a commit of its own, whose message starts `test:`, that changes only that test, helper or fixture, and `tasks.md` when the note goes there, and that records the change as a Deviations Ledger note, placed as *A test change's Deviations Ledger note waits for the first tick* says. The commit SHALL carry no `Lets-Step: test` trailer, so that the `test` record still names the test writer's commit. A no about an unnamed requirement SHALL be recorded the same way, in a commit whose message starts `test:`; when its note goes in the commit's message, the commit changes no file and is made with `git commit --allow-empty`.

A resumed build's `## Answers` section keeps the answers of earlier rounds. The build agent SHALL act on each answer only once: it skips an answer that a commit after the test commit, whose message starts `test:`, already records.

#### Scenario: The user approves the named change
- **WHEN** a resumed build's answer to the question about `records print the plan key` is `yes`, with no marker
- **THEN** the build agent changes `planned` to `plan` in that test and nothing else, in one commit whose message starts `test:`, has no `Lets-Step: test` trailer and records the change as a Deviations Ledger note

#### Scenario: The user names another change
- **WHEN** a resumed build's answer to the question about `records print the plan key` says to delete the assertion instead
- **THEN** the build agent deletes that assertion and makes no other change to the test, in one commit whose message starts `test:`

#### Scenario: The user keeps the test
- **WHEN** a resumed build's answer to the question about `records print the plan key` is `no`
- **THEN** the build agent makes no commit that changes that test, and changes the code until it passes

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer to the question about `records print the plan key` ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the build agent changes no test, makes no commit, and stops with a `failed` report whose reason names `records print the plan key` says that the user did not decide, and tells the user to remove that question's pair from the build step's answers file, not with a `needs-input` report

#### Scenario: The user wants a test for an unnamed requirement
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `yes`
- **THEN** the build agent writes a failing test for *Records print as JSON* in Phase 2, as its own test

#### Scenario: The user leaves an unnamed requirement untested
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `no`, and no task is ticked yet
- **THEN** the build agent writes no test for it, and makes an empty commit whose message starts `test:` and holds a `Deviations Ledger:` paragraph that says the user chose to leave *Records print as JSON* untested

#### Scenario: The user leaves an unnamed requirement untested after a tick
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `no`, the change's `tasks.md` has a `## Deviations Ledger` heading, and task 2.1 is already ticked
- **THEN** the build agent writes no test for it, and makes a commit whose message starts `test:` and that changes only `tasks.md`, adding under `## Deviations Ledger` a note that the user chose to leave *Records print as JSON* untested

#### Scenario: An answer an earlier round already acted on
- **WHEN** a resumed build's `## Answers` section holds an earlier round's `no` about *Records print as JSON*, and a commit after the test commit whose message starts `test:` already records that note
- **THEN** the build agent makes no second commit for that answer

### Requirement: A test change's Deviations Ledger note waits for the first tick
`skills/lets-build/SKILL.md` SHALL tell the build agent where the Deviations Ledger note of a `test:` commit from *The code round acts only on the user's own answer* goes, so that no edit to `tasks.md` comes before the first tick:

- **No task is ticked yet:** the `test:` commit SHALL change no line of `tasks.md`. Its message SHALL hold the note in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block. The build agent's first commit that ticks a task SHALL copy each such line of every commit after the test commit whose message starts `test:` under the `## Deviations Ledger` heading of `tasks.md`, as it copies the contracts commit's notes.
- **A task is already ticked:** the `test:` commit SHALL add the note under `## Deviations Ledger` in `tasks.md` itself.
- **`tasks.md` has no `## Deviations Ledger` heading:** the note SHALL stay in the `test:` commit's message, and no commit SHALL add the heading or copy the note.

No rule in this requirement SHALL name a schema.

#### Scenario: A test change before any task is ticked
- **WHEN** a resumed build changes a test writer's test as the user approved, and no task is ticked yet
- **THEN** the `test:` commit changes no line of `tasks.md`, its message holds a `Deviations Ledger:` paragraph with the note, and the build agent's first commit that ticks a task adds that note under `## Deviations Ledger`

#### Scenario: A test change after a task is ticked
- **WHEN** a resumed build changes a test writer's test as the user approved, and task 2.1 is already ticked
- **THEN** the `test:` commit adds the note under `## Deviations Ledger` in `tasks.md`

#### Scenario: A change with no Deviations Ledger
- **WHEN** a resumed build changes a test writer's test as the user approved, and the change's `tasks.md` has no `## Deviations Ledger` heading
- **THEN** the note stays in the `test:` commit's message, and no commit adds it to `tasks.md`

### Requirement: The accepted-answer marker is the same in lets-build and lets-go
The marker `(lets-go accepted the step's recommendation; the user did not decide)` that `skills/lets-go/SKILL.md` appends to an answer it accepted for the user SHALL appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read the marker from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the marker and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside the marker SHALL count as spaces. `skills/lets-go/SKILL.md` SHALL name the build agent's question about a test writer's test in *Relay the questions* as one that carries no recommendation.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(lets-go took the recommendation; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(lets-go took the recommendation; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the marker
- **WHEN** an edit removes the marker from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names the marker and `skills/lets-build/SKILL.md`

#### Scenario: lets-go names the builder's question
- **WHEN** a reader reads *Relay the questions* in `skills/lets-go/SKILL.md`
- **THEN** it names the build agent's question about a test writer's test as a question with no recommendation

### Requirement: The code round acts on a dispute round's outcome
When an answer in a resumed build's `## Answers` section ends with `(the test writer settled this in a dispute round; the user did not decide)`, `skills/lets-build/SKILL.md` SHALL tell the build agent that the test writer, not the user, settled the question, and that:

- it changes no test, helper or fixture of the test writer's for that answer, and makes no commit for it;
- it builds the code until the test, as it stands at `HEAD`, passes: the test writer either changed it in the commit the answer names, or kept it;
- when it still thinks the test is wrong, it asks again, as *The code round asks the user about a test writer's test* says, with no `dispute` field, and that question goes to the user.

The rule for an answer that ends with `(lets-go accepted the step's recommendation; the user did not decide)` SHALL not apply to such an answer. An answer to a question that holds `The test writer found a gap in the specs:` is the user's own answer: the build agent SHALL act on it as *The code round acts only on the user's own answer* says.

#### Scenario: The test writer changed the test
- **WHEN** the resumed build's answer to the question about `records print the plan key` is `The test writer changed the test in commit 4d5e6f7. (the test writer settled this in a dispute round; the user did not decide)`
- **THEN** the build agent makes no commit that changes `tests/go/records.test.ts`, and changes the code until `records print the plan key`, as commit `4d5e6f7` left it, passes

#### Scenario: The test writer kept the test
- **WHEN** the resumed build's answer to the question about `records print the plan key` is `The test writer kept the test: the scenario A plan commit names the planned key. (the test writer settled this in a dispute round; the user did not decide)`, and the build agent now agrees with the reason
- **THEN** the build agent changes no test, asks nothing more about it, and changes the code until the test passes

#### Scenario: The user answers after a gap
- **WHEN** the resumed build's `## Answers` section holds the question about `records print the plan key`, followed by `The test writer found a gap in the specs: the requirement Records name each step names no key for a plan commit.`, and the user's answer `yes`
- **THEN** the build agent changes `planned` to `plan` in that test and nothing else, in one commit whose message starts `test:`, as for any yes from the user

### Requirement: The dispute round's marker and gap line are the same in lets-build and lets-go
The marker `(the test writer settled this in a dispute round; the user did not decide)` and the line start `The test writer found a gap in the specs:`, both of which `skills/lets-go/SKILL.md` writes, SHALL each appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read both strings from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the string and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside a string SHALL count as spaces.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(the test writer decided this; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(the test writer decided this; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the gap line
- **WHEN** an edit removes `The test writer found a gap in the specs:` from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `The test writer found a gap in the specs:` and `skills/lets-build/SKILL.md`
