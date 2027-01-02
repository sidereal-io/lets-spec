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
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit of the change*, in *go-records*, says which commit that is. It is the same commit after a change to the plan. The test writer's tests are each test that the test commit's `Tested:` paragraph names, the reproduction of a bug among them, and every test, helper and fixture that the test commit adds or changes. A wording requirement is one that a `- ` line of the test commit's `No test:` paragraph names with a reason that starts `about wording that no test can check`, as *The test writer names each requirement about wording that no test can check*, in *test-step*, says.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. It SHALL read the `test` record whether or not the `build-contracts` record is `null`. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names or for a wording requirement, and no reproduction of a bug that a `- bug` line of that paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests. A requirement with new, changed or removed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph is the exception: when a commit after the test commit added or changed it in the delta specs, the build agent writes the failing test itself; otherwise it asks the user about it first, as *The code round asks the user about an unnamed requirement* says;
- never to change, delete, skip or weaken a test writer's test, helper or fixture, also when the coordinator or the user decided that it must change: only the test writer changes it. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to dispute it as *The code round sends a message about a test it thinks is wrong* says;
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
- **THEN** the skill tells the agent to leave the test as it is, and to dispute it as *The code round sends a message about a test it thinks is wrong* says, not to stop with a `failed` report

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
- **THEN** the skill forbids the change, because the helper is one of the test writer's, and tells the agent to send the test writer a message

#### Scenario: The plan changed after the test commit
- **WHEN** a dispute changed `design.md` and added the requirement *Records print as JSON* after the test commit `9c0ffee`, and the `test` record still names `9c0ffee`
- **THEN** the skill keeps the tests of `9c0ffee` protected, and tells the agent to write its own failing test for *Records print as JSON*, and to ask the user nothing about it

#### Scenario: No test record
- **WHEN** `lets go records lets-go-chore` prints a `null` `test` record, because a task was ticked before the test step could run
- **THEN** the skill tells the agent to write the failing tests in Phase 2 as the apply instruction says

#### Scenario: lets-build run by hand after the test step
- **WHEN** a person asks an agent to build the change on the current branch outside `lets-go`, and `lets go records <name>` prints a `test` record that is not `null`
- **THEN** `lets-build` writes no test for a requirement that the test commit's `Tested:` paragraph names, and changes none of the test writer's tests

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

### Requirement: A test change's Deviations Ledger note waits for the first tick
`skills/lets-build/SKILL.md` SHALL tell the build agent where the Deviations Ledger note of a `test:` commit from *The code round acts on the answer about an unnamed requirement* goes, so that no edit to `tasks.md` comes before the first tick:

- **No task is ticked yet:** the `test:` commit SHALL change no line of `tasks.md`. Its message SHALL hold the note in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block. The build agent's first commit that ticks a task SHALL copy each such line of every commit after the test commit whose message starts `test:` under the `## Deviations Ledger` heading of `tasks.md`, as it copies the contracts commit's notes.
- **A task is already ticked:** the `test:` commit SHALL add the note under `## Deviations Ledger` in `tasks.md` itself.
- **`tasks.md` has no `## Deviations Ledger` heading:** the note SHALL stay in the `test:` commit's message, and no commit SHALL add the heading or copy the note.

No rule in this requirement SHALL name a schema.

#### Scenario: A test change before any task is ticked
- **WHEN** the user answers `no` about an unnamed requirement, and no task is ticked yet
- **THEN** the `test:` commit changes no line of `tasks.md`, its message holds a `Deviations Ledger:` paragraph with the note, and the build agent's first commit that ticks a task adds that note under `## Deviations Ledger`

#### Scenario: A test change after a task is ticked
- **WHEN** the user answers `no` about an unnamed requirement, and task 2.1 is already ticked
- **THEN** the `test:` commit adds the note under `## Deviations Ledger` in `tasks.md`

#### Scenario: A change with no Deviations Ledger
- **WHEN** the user answers `no` about an unnamed requirement, and the change's `tasks.md` has no `## Deviations Ledger` heading
- **THEN** the note stays in the `test:` commit's message, and no commit adds it to `tasks.md`

### Requirement: The accepted-answer marker is the same in lets-build and lets-go
The marker `(lets-go accepted the step's recommendation; the user did not decide)` that `skills/lets-go/SKILL.md` appends to an answer it accepted for the user SHALL appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read the marker from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the marker and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside the marker SHALL count as spaces. `skills/lets-go/SKILL.md` SHALL name the build agent's question about an unnamed requirement in *Relay the questions* as one that carries no recommendation.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(lets-go took the recommendation; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(lets-go took the recommendation; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the marker
- **WHEN** an edit removes the marker from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names the marker and `skills/lets-build/SKILL.md`

#### Scenario: lets-go names the builder's question
- **WHEN** a reader reads *Relay the questions* in `skills/lets-go/SKILL.md`
- **THEN** it names the build agent's question about an unnamed requirement as a question with no recommendation

### Requirement: The code round sends a message about a test it thinks is wrong
When the `test` record is not `null`, and the build agent thinks that a test, helper or fixture of the test writer is wrong, `skills/lets-build/SKILL.md` SHALL tell it to change nothing in it, and, in a `lets-go` step, to stop with a `needs-input` report that holds a message `to: test`. The message SHALL name the test and its file, the requirement and the spec scenario that the agent reads the test against, and quote the line of the spec. Its evidence SHALL say how the test differs from that line. The message SHALL hold no code and no text of the plan except the specs: the test writer decides from the specs alone. A `dispute` key SHALL be in no report.

Before it stops, the agent SHALL leave no uncommitted change outside `.workspace/`, as for a question. When the reply comes:

- The test writer changed the test: the agent builds the code until the test, as it stands at `HEAD`, passes.
- The test writer kept the test, and the agent agrees: it changes the code until the test passes.
- The test writer kept the test, and the agent does not agree: it says so in one more message, with new evidence when it has any. The coordinator then decides or raises a flag.
- The coordinator or the user decided: the agent follows the decision, and changes no test of the test writer.

When someone runs `lets-build` alone, there is no coordinator. The agent SHALL then tell the user the same facts in its session, and wait. It SHALL NOT change the test, also when the user says that the test is wrong: it says to run `lets-test` in a session of its own with these facts, or to change the test by hand.

#### Scenario: A test that does not match its scenario
- **WHEN** the code round thinks that the test `records print the plan key` in `tests/go/records.test.ts` is wrong, because the scenario *A plan commit* expects `plan` and the test expects `planned`
- **THEN** the agent changes no test, leaves `git status` with no path outside `.workspace/`, and stops with a `needs-input` report with no question and one message `to: test` that names the test, its file, the requirement and the scenario, and quotes the line that expects `plan`

#### Scenario: The test writer keeps the test
- **WHEN** the reply says that the scenario *A plan commit* names the planned key, and the agent agrees
- **THEN** the agent changes the code until the test passes, and sends no message about it

#### Scenario: The user decided that the test is wrong
- **WHEN** a message of the coordinator says that the user decided that the test must expect `plan`, and that the test writer changed it in commit `4d5e6f7`
- **THEN** the agent makes no commit that changes `tests/go/records.test.ts`, and builds the code until the test passes

#### Scenario: lets-build run alone
- **WHEN** a person runs `lets-build` outside `lets-go`, the agent thinks that a test of the test writer is wrong, and the person agrees
- **THEN** the agent changes no test, and says to run `lets-test` in a session of its own or to change the test by hand

### Requirement: The build session answers a message about its work
`skills/lets-build/SKILL.md` SHALL tell the build session what to do with a `## Messages` section, in the session that did the work and in a new one. It SHALL read this rule before the table of branch states, because that table stops when every task is ticked. In each case the session SHALL judge the message from the specs, the contracts, the code and the evidence in the message. When it does not agree, it SHALL change nothing for that message and say why. It SHALL reply when the `## Messages` section asks for it. What it does when it agrees depends on the state:

- **The contracts round:** the prompt says `in its contracts round`, and the `build-contracts` record is not `null`. The message is about a contract. The session SHALL change only the contract, and write no test and no code, in one commit whose trailer block holds `Lets-Step: build-contracts`, so that the test writer reads the changed contract. The message of the commit SHALL repeat the lines of the `Deviations Ledger:` paragraph of the contracts commit before it, because the code round copies the notes of the newest one only. The reply SHALL name the commit and each file that holds a contract of the change. When the record is `null`, the round has not run: the session SHALL run it, with the message in mind.
- **The code round, with an unticked task:** the session SHALL act on the message and build the unticked tasks as *The code round keeps the test writer's tests* says.
- **Every task is ticked:** the session SHALL make the change that the message asks for, and SHALL NOT stop because no task is open. It SHALL write a failing test of its own first when no test shows the problem, unless the change is about wording that no test can check. It SHALL run the project's checks, commit the change with no `Lets-Step` trailer, and tick and add no task. When the change needs a different requirement, it SHALL send a message `to: plan` and change no spec.

In no case SHALL it change a test, helper or fixture of the test writer.

#### Scenario: A rework after the code review
- **WHEN** every task is ticked, a new session gets the prompt of the build step with a message from the code review that the command must read a second record, and the session agrees
- **THEN** it does not stop because every task is ticked, commits a failing test of its own and the fix, and its reply names the commits

#### Scenario: A message while a task is open
- **WHEN** the change state is `ready`, task 2.4 is not ticked, and the message from the plan review says what task 2.4 asks for
- **THEN** the session builds task 2.4 with the facts of the message, and ticks it

#### Scenario: A wrong contract
- **WHEN** the test writer sends `3f2a9c1d` because a type of the contracts commit `5e1f0aa` has no key that the scenario *A plan commit* names, and the session `<name>-build-contracts` agrees
- **THEN** it commits only the changed type, with the trailer `Lets-Step: build-contracts` and the notes of `5e1f0aa`, and its reply names the commit and the contract files

#### Scenario: The session does not agree
- **WHEN** the message asks for a change that contradicts a requirement
- **THEN** the session commits nothing for it, and its reply names the requirement

### Requirement: The code round asks the user about an unnamed requirement
An unnamed requirement is a requirement with new, changed or removed behavior that the pending tasks build, that the test commit names in neither its `Tested:` paragraph nor its `No test:` paragraph, and that no commit after the test commit added or changed in the delta specs. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to write no test for it, and to ask the user. The question SHALL name the requirement and its spec scenarios, ask whether the build agent should write a test for it, and carry no recommendation, so that `lets-go` asks the user at either question mode. In a `lets-go` step, the agent asks by stopping with a `needs-input` report, and it SHALL first leave no uncommitted change outside `.workspace/`. When someone runs `lets-build` alone, it asks in its own session. A requirement that the `No test:` paragraph names is not an unnamed requirement: the agent writes its own failing test for it in Phase 2, unless it is a wording requirement, and asks nothing.

#### Scenario: An unnamed requirement
- **WHEN** the delta specs add the requirement *Records print as JSON*, a pending task builds it, the test commit's message names it in neither paragraph, and no later commit changed the delta specs
- **THEN** the agent stops with a `needs-input` report whose question names *Records print as JSON* and asks whether to write a test for it, with no `recommendation`

#### Scenario: A requirement that came after the test commit
- **WHEN** a commit after the test commit added the requirement *Records print as JSON* to the delta specs
- **THEN** the agent writes a failing test for it as its own test, and asks nothing

### Requirement: The code round acts on the answer about an unnamed requirement
When the user answers the question that *The code round asks the user about an unnamed requirement* describes, in the build agent's own session or in a resumed build's `## Answers` section, `skills/lets-build/SKILL.md` SHALL tell the build agent to act on the answer as follows:

- **The answer, in a resumed build's `## Answers` section, ends with `(lets-go accepted the step's recommendation; the user did not decide)`:** write no test for it, and stop with a `failed` report whose reason names the requirement, says that the user did not decide the question, and tells the user to remove that question's pair from the build step's answers file in `.workspace/lets-go/` before running `lets-go` again. It SHALL not ask the question again.
- **Yes:** write a failing test for it in Phase 2, as the build agent's own test.
- **No:** write no test for it, and record a Deviations Ledger note that the user chose to leave it untested.

The agent SHALL record each no in a commit of its own, whose message starts `test:`, with the note placed as *A test change's Deviations Ledger note waits for the first tick* says. The commit SHALL carry no `Lets-Step: test` trailer, so that the `test` record still names the test writer's commit. When the note goes in the commit's message, the commit changes no file and is made with `git commit --allow-empty`. A resumed build's `## Answers` section keeps the answers of earlier rounds, so the agent SHALL act on each answer only once: it skips an answer that a commit after the test commit, whose message starts `test:`, already records. No answer SHALL let the build agent change a test of the test writer.

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer to the question about *Records print as JSON* ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the build agent writes no test, makes no commit, and stops with a `failed` report whose reason names *Records print as JSON*, says that the user did not decide, and tells the user to remove that question's pair from the build step's answers file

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
