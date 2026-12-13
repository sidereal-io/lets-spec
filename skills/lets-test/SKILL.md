---
name: lets-test
description: Write a planned change's failing tests from its specs and contracts, before the code exists, and commit them in one test commit. Use when lets-go runs the test step, between the contracts round and the code round, or a dispute round about one of those tests. It never writes the code the tests check. To build the code, use lets-build; to start an issue, use lets-go.
---

# Let's test

Write the failing tests for one planned change, on its branch. This is
the test step. `lets-go` runs it in a session of its own, after the
contracts round has committed the change's shared contracts and before
the code round builds the code. The code round then makes these tests
pass, and never edits them.

When the code round thinks one of these tests is wrong, `lets-go` runs
this skill again, in a dispute round: a session that settles that one
test from the specs. The prompt then holds a `## Dispute` section, and
[Settle a disputed test](#settle-a-disputed-test) says what to do.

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
whose reason names the check that failed. When the prompt holds a
`## Dispute` section, make checks 1 to 3 only, then the dispute round's
check below.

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

**In a dispute round,** the prompt holds a `## Dispute` section. After
checks 1 to 3, make neither check 4 nor check 5: the test step has
already run, so `done` maps `test` to `true`. Instead, check that the
`test` record in the output is not `null`. When it is `null`, write
nothing and stop with a `failed` report: the reason says the `test`
record is `null`, so no test step is on record to dispute. Otherwise,
its `commit` is the test commit, `<test>`, and the `build-contracts`
record's `commit` is `<contracts>`. Go on to
[Settle a disputed test](#settle-a-disputed-test).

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
  with other text. Compare the two to find them.

Give no new test to a scenario that a MODIFIED requirement carries
unchanged. Give no test to a requirement under `## REMOVED Requirements`
or `## RENAMED Requirements`. A MODIFIED requirement with no new or
changed scenario gets no test: name it under `No test:`, with that
reason.

Run your tests. Each must fail because the behavior it checks is
missing:

- A test that passes before the code exists is wrong. Rewrite it until
  it fails because the behavior is missing.
- When the behavior turns out to exist already, commit nothing and stop
  with a `failed` report whose reason names the requirement and the
  test. The plan assumed the behavior was missing, so the plan needs a
  look before anyone builds on it.

## What to change

Add or change only test files, test helpers and fixtures. Never change:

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
     requirement's name, and the names of its tests with their files;
   - a paragraph whose first line is `No test:`, with one `- ` line for
     each ADDED or MODIFIED requirement you gave no test: the
     capability, the requirement's name, and the reason;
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
- lets-go, The README names the test step and lets-test: wording in README.md that no test reads

Lets-Step: test
Co-Authored-By: gpt/gpt-6-luna
```

## Settle a disputed test

Read this when the prompt holds a `## Dispute` section. The build step
disputes one of the test step's tests, and this session is the dispute
round for that test. The section holds the build agent's question: the
test and its file, the requirement, the spec scenario, the line of the
spec it reads, its evidence, and the change it would make. Your job is
to decide, from the specs and the contracts alone, whether the test is
right.

### What the round reads

You may read what [What to read](#what-to-read) allows, and also:

- the `## Dispute` section;
- the disputed test, helper or fixture, as it stands at `HEAD`.

Where [What to read](#what-to-read) allows the current text of each
file that the contracts commit changes, read those files only as they
stand at the contracts commit: `git show <contracts>:<file>`. By now
they hold the build agent's code. Never read what that section
forbids.

### How to decide

Decide only from the requirements and scenarios of the change's delta
specs and the main specs they change, and from the contracts. Give no
weight to any part of the build agent's evidence that comes from the
code written after the test commit, or from the plan. When the dispute
says the code prints `plan` and a scenario expects `planned`, the test
that expects `planned` is right.

Change only tests, helpers and fixtures, as
[What to change](#what-to-change) says, and of those only the disputed
one.

### End the round

End with a `done` report whose first evidence line is one of the three
below. Never end with a `needs-input` report, whatever the prompt's
`## Questions` section says about one: `lets-go` puts the dispute to
the user after the round when it needs to.

- **`test changed: commit <sha>`:** the specs show that the test is
  wrong. Change only the disputed test, helper or fixture, so that it
  matches the specs, in exactly one commit. `<sha>` is that commit. Its
  message:
  - starts `test:`;
  - names the test, its file, and the spec line it now matches;
  - holds the `Co-Authored-By` line from the prompt's `## Author`
    section in its trailer block, when the prompt has one;
  - carries no `Lets-Step: test` trailer, so that the `test` record
    still names the test step's commit. The code round reads that
    commit's `Tested:` paragraph.

  The changed test need not fail.
- **`test kept: <reason>`:** the specs show that the test is right.
  Commit nothing. `<reason>` quotes or names the requirement or the
  scenario that the test matches.
- **`gap in the specs: <note>`:** the requirements and scenarios do not
  settle what the test should expect. Commit nothing, and change no
  spec. `<note>` names the requirement and says what the specs leave
  open. The user then answers the build agent's question, with your
  note beside it.

When a commit hook refuses the commit, stop with a `failed` report that
names the hook. Never bypass the hook. Do not push.

A dispute round's commit message:

```text
test: expect the plan key in records print the plan key

The test `records print the plan key` in tests/go/records.test.ts
expected `planned`. The scenario *A plan commit* of *Records name each
step* says "THEN the record's key is `plan`", so it now expects `plan`.

Co-Authored-By: gpt/gpt-6-luna
```

Its report:

````text
```step-report
outcome: done
evidence:
  - "test changed: commit 4d5e6f7"
```
````

## Rules

- Test only. Never write the code the tests check, and never claim,
  plan, build, review or finish a change.
- One change per run, and one commit. A dispute round makes at most
  one commit, and only for `test changed: commit <sha>`.
- Git reads trailers only from the message's last paragraph, after a
  blank line. `lets go records` finds this step's commit by its
  `Lets-Step: test` trailer there, and the `Co-Authored-By` line credits
  the model that wrote the tests. A dispute round's commit never carries
  that trailer.
