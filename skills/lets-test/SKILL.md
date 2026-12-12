---
name: lets-test
description: Write a planned change's failing tests from its specs and contracts, before the code exists, and commit them in one test commit. Use when lets-go runs the test step, between the contracts round and the code round. It never writes the code the tests check. To build the code, use lets-build; to start an issue, use lets-go.
---

# Let's test

Write the failing tests for one planned change, on its branch. This is
the test step. `lets-go` runs it in a session of its own, after the
contracts round has committed the change's shared contracts and before
the code round builds the code. The code round then makes these tests
pass, and never edits them.

You write tests only. The tests come from the change's specs and its
public contracts, never from the code. Run every command below from the
repo root. In this skill, `<name>` is the current branch, which is also
the change's name.

Read [Plain language](../lets-shape/references/plain-language.md) before
writing.
Use it for your commit message and your report: the next reader is the
code round, which has none of this session's context.

## Find where you are

Make these checks in this order, before you write anything. When one
fails, write nothing, commit nothing, and stop with a `failed` report
whose reason names the check that failed.

1. Find the default branch:
   `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`.
   Run `git branch --show-current`. When the current branch is the
   default branch, stop: the reason names the default branch.
2. `openspec/changes/<name>/` exists. When it does not, stop: the
   reason says the branch has no change folder.
3. Run `lets go records <name>`. When it exits non-zero, show its
   stderr and stop: the reason says the records cannot be read.
4. In that output, `done` maps `test` to `false`. When it maps `test`
   to `true`, stop: the reason says `lets go records` maps `test` to
   `true`, so the test step is not due. It already ran since the last
   contracts round, a task is already ticked, the change needs no test
   step, or every task is ticked.
5. In that output, the `build-contracts` record is not `null`. When it
   is `null`, stop: the reason says the `build-contracts` record is
   `null`, so no contracts round is on record.

The record's `commit` is the contracts commit, `<contracts>` below. Use
no rule of your own to find the contracts commit or to decide whether
the step is due: `lets go records` decides both.

## What to read

You may read only these:

- the change's delta specs, each `spec.md` under
  `openspec/changes/<name>/specs/`, and the main spec under
  `openspec/specs/` that each one changes;
- the contracts commit, with `git show <contracts>`, and the current
  text of each file that commit changes;
- the project's tests, test helpers and fixtures;
- what you need to run the tests and to call the boundaries the specs
  name: the test-runner configuration, package manifests, the project's
  instructions (`AGENTS.md` and `CLAUDE.md`), command usage and help
  text, and the source files that declare those boundaries;
- the change's `.openspec.yaml`, `openspec/config.yaml`, and the
  glossaries that apply to the change.

Never read these:

- the change's `design.md`, `tasks.md`, `brainstorm.md` or
  `proposal.md`;
- any other file under `openspec/changes/<name>/` outside `specs/` and
  `.openspec.yaml`, such as `adr.md`;
- the pull request's body.

They say how the plan means to build the change. Your tests check what
the specs say it must do, so a mistake in the plan cannot reach them.

Take each expected value in a test from a spec's requirement or
scenario, never from code. When a scenario says a command prints
`{"commit":"9c0ffee","date":"2026-12-12"}`, expect exactly that, even
when the current code prints something else. You may read source files
to learn how to call a boundary; they never tell you what it must
return.

## What to test

Write black-box and invariant tests at the change's public boundaries,
with the `lets-verify-contracts` skill's Phase 3 rules, for:

- each requirement under `## ADDED Requirements` in the change's delta
  specs;
- each scenario of a requirement under `## MODIFIED Requirements` that
  the main spec's requirement of the same name does not hold, or holds
  with other text. Compare the two to find them;
- each requirement under `## REMOVED Requirements`, with a test that its
  behavior is gone, as [Test a removed requirement](#test-a-removed-requirement)
  says.

Give no new test to a scenario that a MODIFIED requirement carries
unchanged. Give no test to a requirement under
`## RENAMED Requirements`. A MODIFIED requirement with no new or changed
scenario gets no test: name it under `No test:`, with that reason. A
requirement about wording gets no test either, as
[Name each requirement about wording](#name-each-requirement-about-wording)
says.

Then [rewrite the existing tests of old behavior](#rewrite-the-existing-tests-of-old-behavior).

Run your tests, the rewritten ones included. Each must fail because the
behavior it checks is missing, or, for a removed requirement, because
the behavior is still there:

- A test that passes before the code exists is wrong. Rewrite it until
  it fails for that reason.
- When the behavior turns out to exist already, or a removed
  requirement's behavior turns out to be gone already, commit nothing
  and stop with a `failed` report whose reason names the requirement and
  the test. The plan assumed the code still had to change, so the plan
  needs a look before anyone builds on it.

### Test a removed requirement

For each requirement under `## REMOVED Requirements`:

1. Read the requirement of the same name in the main spec, under
   `openspec/specs/`, with its scenarios. They say what behavior the
   change takes away.
2. Read the delta's **Reason** and **Migration** for that requirement.
   They say what replaces the behavior, if anything.
3. Write a test that checks the behavior is gone. Take its expected
   values from that main spec requirement and its scenarios, and from
   the **Reason** and **Migration**, never from code. For example, when
   the removed requirement says `lets go --help` names `questions`, the
   test checks that `lets go --help` does not name `questions`.
4. Pair each check that something is absent with a check that the
   boundary still runs: the command exits as the specs say, or the
   output holds a part that stays. A test of "the output does not name
   X" must not pass on an empty output or a crash.

The test fails while the project still has the behavior. When it passes
before any code changes, the behavior is already gone: commit nothing,
and stop with a `failed` report whose reason names the requirement and
the test.

### Rewrite the existing tests of old behavior

Search the project's tests for each test that asserts behavior a
MODIFIED requirement changes or a REMOVED requirement takes away. For
example, when a MODIFIED requirement changes the output of a command
from seven keys to nine, find each test that expects seven keys.

In your one `test:` commit, rewrite each such test to check the new
behavior, or that the old behavior is gone, so it fails until the code
changes. Never delete it and never skip it: a deleted test leaves no
failing test, and the code round cannot tell a deleted test from a lost
one. A rewritten test counts as one of your tests, which the code round
never changes. Name it on the `Tested:` line of the requirement it
checks.

### Name each requirement about wording

A requirement is about wording that no test can check only when its
scenarios describe how a document or a skill reads to a person, and
name no output and no exact text that a test can observe. For example,
a scenario that says the README's `lets-go` section names the test step
between the contracts round and the code round, and quotes no text, is
about wording.

A requirement with a scenario that names exact text a file must hold,
or must not hold, is not about wording. Write a test that reads the file
and checks for that text.

Give a requirement about wording no test, whether it is ADDED, MODIFIED
or REMOVED. Name it on its own `- ` line under `No test:`, with a reason
that starts `about wording that no test can check`. The code round looks
for exactly that text: it writes no test for such a requirement, and
writes one for every other requirement under `No test:`.

## What to change

Add or change only test files, test helpers and fixtures. Never delete
or skip an existing test. Never change:

- source code, including the contracts the contracts commit holds;
- the specs, `tasks.md`, or any other path under
  `openspec/changes/<name>/`;
- any path under `docs/decisions/`.

A change to the plan voids this step's record and the contracts round's.

When a test calls an entry point that the contracts commit declares as
a stub, such as one that throws "not implemented", leave the entry
point as it is: the test fails on it, as it should.

When you cannot test a requirement because a contract it needs is
missing, such as no declared way for a test to run a new command, give
that requirement no test and leave the code as it is. Name the
requirement and the missing contract under `No test:`. The code round
then writes that requirement's test itself.

## Commit

1. Make exactly one commit, of type `test:`, that holds all your
   tests while they fail. Its message holds, in this order:
   - the subject line;
   - a paragraph whose first line is `Tested:`, with one `- ` line for
     each requirement you gave a test: the capability, the
     requirement's name, and the names of its tests with their files,
     the existing tests you rewrote included;
   - a paragraph whose first line is `No test:`, with one `- ` line for
     each requirement under `## ADDED Requirements`,
     `## MODIFIED Requirements` or `## REMOVED Requirements` that you
     gave no test: the capability, the requirement's name, and the
     reason. For a requirement about wording, the reason starts
     `about wording that no test can check`;
   - the trailer block, the message's last paragraph: `Lets-Step: test`,
     beside the `Co-Authored-By` line from the prompt's `## Author`
     section when the prompt has one.

   Leave out a paragraph that would have no line. The code round reads
   `Tested:` to know which requirements already have tests, so use each
   requirement's name exactly as its spec writes it.
2. When you give no requirement a test, still make the one commit, with
   `git commit --allow-empty`, so the step has a record. Its message has
   only the `No test:` paragraph and the trailer block.
3. When a commit hook refuses the commit, for example because it runs
   the tests and they fail, stop with a `failed` report whose reason
   names the hook. Never bypass a hook, for example with `--no-verify`.
4. Do not push. Stop with a `done` report whose evidence names the
   commit.

A test commit's message:

```text
test: add the failing tests for test-writer-step

Tested:
- go-records, Test's record is the newest test commit after the contracts commit: tests/go/records.test.ts "the test record: a test commit", "the test record: no contracts record"

No test:
- lets-go, The README names the test step and lets-test: about wording that no test can check, how README.md's lets-go section reads

Lets-Step: test
Co-Authored-By: gpt/gpt-6-luna
```

## Rules

- Test only. Never write the code the tests check, and never claim,
  plan, build, review or finish a change.
- One change per run, and one commit.
- Git reads trailers only from the message's last paragraph, after a
  blank line. `lets go records` finds this step's commit by its
  `Lets-Step: test` trailer there, and the `Co-Authored-By` line credits
  the model that wrote the tests.
