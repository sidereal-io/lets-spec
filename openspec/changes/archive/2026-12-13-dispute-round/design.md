<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

After #412, the code round (the build step's second session) asks the
user about every test of the test writer's that it thinks is wrong. It
stops with a `needs-input` report whose question has no recommendation,
so `lets-go` asks the user at either question mode.

What this design has to fit:

- **Step reports are typed.** `lets/src/delegate/report.ts` reads each
  question's `question`, `recommendation` and `ask`, and drops any other
  key. So a new mark on a question needs a change there.
- **Prompts come from one command.** `lets go step-prompt` writes every
  step's prompt. `lets-go` never writes prompt text by hand.
- **`lets-test` refuses to run twice.** Its check 4 stops when
  `lets go records` maps `test` to `true`, which is always the case once
  the code round has started.
- **`lets go records` finds the test step by its trailer.** The `test`
  record is the newest commit with `Lets-Step: test` after the contracts
  commit. A `test:` commit without that trailer is invisible to it, as
  the builder's approved test changes already are.
- **A story run's child passes questions up by their exact text.** When
  the answers come back, it checks each one against the questions in
  `.workspace/lets-go/<session>-report.json`.

## Goals / Non-Goals

**Goals:**

- Give each disputed test one dispute round with the test writer before
  the user sees it, in a plain run and in an epic run's story child.
- Keep the code round's view simple: a round's outcome reaches it as an
  ordinary answer in its `## Answers` section.
- Keep the user's questions, after a round, the same in shape as #412's.

**Non-Goals:**

- A round for an unnamed requirement (D1).
- A round outside `lets-go` (D2).
- Any change to the specs during a round (D4).
- A record of the round in `lets go records`. The round leaves the
  `test` record as it was.

## Test Seams

- **Primary test seam:** the `lets` command line, run as a program by
  the existing black-box suites:
  - `tests/delegate/step.test.ts` for the `dispute` field in the JSON
    line that `lets delegate step run` prints;
  - `tests/go/step-prompt.test.ts` for `--dispute-file`, the
    `## Dispute` section, its errors and its help.
- **Existing seams reused:**
  - `tests/lets/delegate/report.test.ts` for the report parser's
    `dispute` checks, with its fakes;
  - `tests/contracts/` for the strings two skills must share: the
    dispute marker and the gap line in `lets-go` and `lets-build`, the
    three outcome line starts in `lets-go` and `lets-test`. These follow
    the pattern of the existing accepted-answer marker test in
    `tests/contracts/skills.test.ts`;
  - `tests/contracts/terms.test.ts`, which checks the two glossary
    entries that `lets-go` now carries in `references/terms.md`.

The fixed lines `lets-go` prints are checked as the existing ones are:
by searches in the tasks' verify commands, and by review.

The skills' prose has no runtime seam of its own. The contract tests
check the strings that tie the skills together; review checks the rest.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** two `lets` commands gain an optional input
  (`lets delegate step run` reads a new question field, and
  `lets go step-prompt --for test` takes `--dispute-file`). Three skills
  change: `lets-build`, `lets-test` and `lets-go`, with its
  `references/story-run.md`. No data format on disk changes shape, and
  every existing report and prompt stays valid.

## Decisions

### 1. A typed `dispute` field marks a first dispute

The builder's question gets an optional `dispute` mapping with `test`
and `file`. `report.ts` checks it as it checks `ask`, and
`lets delegate step run` prints it in the JSON line.

- *Alternative: a fixed lead in the question's text, such as
  `Disputed test:`.* No code change, but `lets-go` would parse prose,
  and a typo would send a dispute straight to the user with no error.
- *Alternative: a new outcome, such as `disputed`.* A report can then
  hold only disputes, while a build may need to ask about an unnamed
  requirement in the same stop.

The mapping also gives `lets-go` the test's name and file for its
printed lines, so it never cuts them out of the question.

### 2. The builder decides whether a dispute is the first

The builder sees every earlier answer in its `## Answers` section,
which keeps the pairs of earlier rounds across runs. A test has had its
round when a pair about it carries the dispute marker, or its question
holds the gap line. Only then does the builder leave `dispute` off.

- *Alternative: `lets-go` keeps a list of tests that had a round.* It
  is more state in `.workspace/`, and it must match tests by name and
  file anyway.

Two existing rules bound a builder that marks the same test twice: the
settled-question stop catches a repeated question text, and from the
sixth `needs-input` report `lets-go` runs no round at all.

### 3. The round reruns `lets-test`, with the dispute in its prompt

`lets-go` writes the builder's question to a file, and passes it to
`lets go step-prompt --for test --dispute-file <file>`. The prompt gains
a `## Dispute` section. `lets-test` runs its dispute round when it sees
that section, and skips its check 4. The session runs with `--for test`
and `--name <name>-test-dispute`.

- *Alternative: a new intent, such as `--for test-dispute`.* It would
  need its own guidance key and resolver wiring. With `--for test`, the
  round uses `delegate.test.guidance` and the same ranking, so the test
  writer's family settles disputes about its own tests.
- *Alternative: `lets-go` appends the section to the prompt file.* It
  breaks the rule that only `lets go step-prompt` writes prompt text.

The section carries only the builder's question, which the caller alone
knows. The rules of the round live in `lets-test`, as ADR-029 has every
step skill own its rules.

The section quotes the file in a fence longer than any backtick run in
it, because the builder's question quotes code. One session name serves
every round of a change, since rounds run one at a time.

### 4. The round reports `done`, with a fixed first evidence line

The three outcomes are `test changed: commit <sha>`, `test kept: <reason>`
and `gap in the specs: <note>`. Each is a `done` report: the test writer
finished its work, even when the specs leave a gap.

- *Alternative: report a gap as `needs-input`.* It would then be the
  test writer's question, while D4 says the user gets the builder's
  question with the test writer's note.

A contract test keeps the three line starts the same in `lets-go` and
`lets-test`.

### 5. A changed test is a `test:` commit with no `Lets-Step: test` trailer and no ledger note

The `test` record must keep naming the test step's commit, because the
builder reads that commit's `Tested:` paragraph. After each round,
`lets-go` runs `lets go records <name>` and fails the round when the
`test` record moved.

The commit holds no Deviations Ledger note. The test writer corrected
its own test against the specs, which is no departure from the plan,
and it may not edit `tasks.md`. Review build sees the commit in the
branch's history.

### 6. The outcome reaches the builder as an answer with its own marker

Recorded in ADR-048, with the part of decision 2 it depends on.

For a changed or kept test, `lets-go` appends the builder's question
and an answer that ends with
`(the test writer settled this in a dispute round; the user did not decide)`
to the build's answers file. The builder then needs no new input
channel.

The marker differs from the accepted-answer marker on purpose: an
answer with that one makes the builder fail, because only the user may
approve a change to a test writer's test. A contract test keeps the new
marker, and the gap line, the same in `lets-go` and `lets-build`.

### 7. A gap rewrites the question in the step's report file

For a gap, `lets-go` replaces the question in
`.workspace/lets-go/<name>-build-report.json` with the builder's text
plus `The test writer found a gap in the specs: <note>`, with no
`dispute`. Then the plain run and the story child treat it the same
way: it is relayed or passed up as any question with no recommendation,
and the returned answer matches a question in the report file. The
answer's key holds the gap line, which is how the builder later knows
the test had its round.

### 8. A failed round stops the run as a failed build does

The build has not finished, so running `lets-go` again resumes the
build. That build disputes the test again, with no round on record, so
the round runs again. No new retry rule is needed.

One failure is the exception: a round whose commit carries
`Lets-Step: test` moves the `test` record, and a new run would read
that commit as the test step's. So that stop names the commit and says
to take it off the branch before running `lets-go` again.

### 9. `lets-go` uses the terms *Test writer* and *Dispute round*

Its lines and markers name the test writer and the dispute round, so
`references/terms.md` carries both glossary entries, word for word.
An installed `lets-go` cannot link the project's glossary.

### 10. Lines `lets-go` prints

`lets-go` prints the lines D6 names, with the fixed text that the
`lets-go` spec lists. At `ask` it prints the same lines and asks nothing
before the round (D7).

## Risks / Trade-offs

- [A builder that ignores the rule marks a second dispute with
  `dispute` again] → The question text changes with the round's outcome,
  so the settled-question stop may not catch it. The sixth-report rule
  still ends the loop, and each round prints a line the user sees.
- [The test writer's family is the same as the builder's, after a
  fallback] → The round still runs in a fresh session that reads only
  specs and contracts. The fallback is already recorded on the test
  step's commit.
- [A disputed helper or fixture is shared by several tests] → The test
  writer may change only the disputed one. If its change breaks other
  tests of its own, the builder raises those as new disputes, each with
  its own round.
- [The report file rewrite in decision 7 could clobber a report that a
  later round wrote] → `lets-go` rewrites it only between the round and
  the relay of the same report, before it runs the build again.

## Migration & Rollback

N/A. Both command inputs are optional, and old reports and prompts read
as before. Rolling back means reverting the change; a `.workspace/`
file left by a round is ignored.
