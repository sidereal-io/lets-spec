<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

After #374, a builder that thinks a test writer's test is wrong stops
the build with `failed`, and the user has to sort the test out by hand
before running `lets-go` again. This change turns that hard stop into a
question the run can carry on from, as epic #370's Must asks: the
builder asks the user, and changes the test only as the user's own
answer says.

## What Changes

- **A disputed test becomes a question.** When the code round thinks a
  test writer's test is wrong, it changes nothing in the test and asks
  the user. In a `lets-go` step, that is a `needs-input` stop whose
  question carries no recommendation, so `lets-go` asks the user even at
  `auto` (D1, D8). This replaces #374's rule that the builder stops with
  `failed`.
- **The question says exactly what a yes approves.** It names the test
  and its file, the requirement, the spec scenario the test is read
  against, and the exact change the builder would make. Yes approves
  that change, an answer naming another change approves that one, and
  no keeps the test (D3).
- **An approved change has its own commit and a ledger note.** The
  resumed build makes only the change the answer states, in a `test:`
  commit of its own, and records a Deviations Ledger note (D4). Before
  any task is ticked, the note goes in a `Deviations Ledger:` paragraph
  of the `test:` commit's message, which the first ticking commit
  copies into tasks.md. After a tick, the `test:` commit adds it to
  tasks.md. In a change with no Deviations Ledger, it stays in the
  commit message (D5).
- **An answer `lets-go` accepted for the user changes no test.** The
  build stops with `failed` instead (D6).
- **A requirement the test commit does not name at all is asked about
  too.** For a requirement with new or changed behavior that the test
  commit names in neither its `Tested:` nor its `No test:` paragraph, the
  builder asks whether to write a test. Yes means the builder writes it
  as its own. No means a ledger note records that the user chose to
  leave it untested, and the coverage check counts it (D2, D3, D11). A
  `No test:` requirement keeps #374's rule.
- **`lets-go` names the question; a test checks the marker.** *Relay the
  questions* gains one sentence naming the builder's question as one
  with no recommendation. `tests/contracts/skills.test.ts` checks that
  lets-build and lets-go use the same accepted-answer marker text (D7).
- **Out of scope:** sending a disputed test back to the test writer
  first. That is #378 (D10).

The glossary's Test writer entry already says the builder changes a
test writer's test only as the user's answer says (D9, commit
`ad0d1d16`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contract-first-builds`: *The code round keeps the test writer's
  tests* changes. A disputed test, or a requirement the test commit does
  not name, becomes a question with no recommendation instead of a
  `failed` stop. The requirement adds what the user's answer approves,
  how the resumed build commits and records an approved change, the
  `failed` stop on an accepted answer, and the check that both skills
  quote the same marker.

## Impact

- `skills/lets-build/SKILL.md`: step 4 of *Apply* changes its rule for a
  test the builder thinks is wrong, and gains rules for an unnamed
  requirement and for a resumed build's answer.
- `skills/lets-go/SKILL.md`: one sentence in *Relay the questions*.
- `tests/contracts/skills.test.ts`: a check that the marker text in
  lets-build matches the one in lets-go.
- `openspec/specs/contract-first-builds/spec.md`: the modified
  requirement, through this change's delta.
- No change to the `lets` CLI, the schemas, `lets-test` or the step
  prompt. The step prompt's *Questions* section already turns a builder's
  question into a `needs-input` report (D8).
