<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Today, when the builder thinks a test writer's test is wrong, `lets-go`
asks the user every time (#412). Many such disputes are a test that
misread the spec, which the test writer can settle from the specs
without the user. This change gives each disputed test one round with
the test writer first, so the user is asked only when that round does
not settle it. It replaces #370's interim decision that a disputed test
goes to the user (D8).

## What Changes

- **The builder marks a first dispute.** In a `lets-go` step, the build
  agent's question about a disputed test that has had no round yet
  carries a new `dispute` field. It names the test and its file. The
  question names the test, the requirement, the spec line it reads the
  test against, its evidence, and the change it would make (D1).
- **`lets-go` runs the dispute round.** It does not relay a question
  that carries `dispute`, at either question mode (D6, D7). It starts the
  test step again, in a session of its own, with the builder's question
  as the dispute. It prints one line when it sends each disputed test
  and one when the round ends. Then it resumes the build with the
  round's outcome as the answer.
- **The test writer settles it from the specs.** In the dispute round it
  reads what the test step allows plus the dispute. It decides only from
  the specs and contracts, and ignores evidence from the builder's code
  or the plan (D5). It ends in one of three ways:
  - it changes the test, in one `test:` commit;
  - it keeps the test, with a reason taken from the specs;
  - it finds a gap in the specs, names the requirement, and changes
    nothing (D4).
- **The user is asked only after the round.** A gap goes to the user as
  the builder's question, with no recommendation, plus the test writer's
  note (D4). A later dispute of the same test goes to the user as #412's
  question, plus the test writer's reason or commit (D3).
- **Unchanged:** a requirement that the test commit names in neither its
  `Tested:` nor its `No test:` paragraph still goes to the user (D1).
  `lets-build` run alone, outside `lets-go`, still asks the user directly
  (D2). No spec changes in a dispute round, and the test writer still
  changes only tests, helpers and fixtures.
- **Two new command options.** A step report's question may carry a
  `dispute` field, and `lets go step-prompt --for test` takes
  `--dispute-file`, which adds a `## Dispute` section to the prompt.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contract-first-builds`: in a `lets-go` step, the code round marks a
  first dispute with the `dispute` field instead of asking the user, and
  acts on the dispute round's outcome. A later dispute carries the
  round's outcome to the user.
- `test-step`: `lets-test` gains the dispute round. It runs when the
  prompt has a `## Dispute` section, even though `lets go records` says
  the test step is done, and it reports one of three outcomes.
- `lets-go`: `lets-go` runs the dispute round for each question that
  carries `dispute`, prints its lines, and resumes the build. A story
  run's child runs the round itself and passes up only what goes to the
  user. `references/terms.md` carries the glossary's *Test writer* and
  *Dispute round* entries, which the new lines use.
- `delegate-step`: a `needs-input` report's question may hold a
  `dispute` mapping with the test's name and file.
- `go-step-prompt`: `--for test` takes `--dispute-file <path>`, and the
  prompt then holds a `## Dispute` section with the file's text.

## Impact

- **Skills:** `skills/lets-build/SKILL.md`, `skills/lets-test/SKILL.md`,
  `skills/lets-go/SKILL.md` and `skills/lets-go/references/story-run.md`.
- **Code:** `lets/src/delegate/report.ts` (the question's `dispute`
  field) and `lets/src/go/step-prompt.ts` (`--dispute-file`), with their
  tests under `tests/delegate/`, `tests/go/` and `tests/lets/`, and the
  help text of both commands.
- **Contract tests:** the fixed lines and markers that the builder,
  the test writer and `lets-go` share are checked to match.
- **Docs:** `openspec/glossary.md` already holds *Dispute round* (D9),
  and its *Question mode* and *Test writer* entries, with the
  *Question mode* copy in `skills/lets-go/references/terms.md`, already
  cover the round (D10, D11).
  The README's test step description gains one sentence on the round.
- **Stack:** builds on #412 (pull request #423), whose rules this
  change narrows.
