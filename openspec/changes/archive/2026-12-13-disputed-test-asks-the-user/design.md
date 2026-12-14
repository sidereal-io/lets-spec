<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `skills/lets-build/SKILL.md`, *Apply* step 4, holds the code round's
  rules for a test writer's tests. Its bullet *A test you think is
  wrong* stops with `failed`. Step 3 holds the hand-off from the
  contracts round, including how the first ticking commit copies the
  contracts commit's `Deviations Ledger:` paragraph into `tasks.md`.
- The step prompt's *Questions* section, written by `lets go
  step-prompt`, already tells every step session how to ask: stop with
  `needs-input`, give no recommendation when the decision is the
  user's, and read a resumed round's `## Answers`. It already defines
  the accepted-answer marker. So the build step needs no new prompt
  text; lets-build only has to say when to ask and what to do with the
  answer.
- `skills/lets-go/SKILL.md`, *Relay the questions*, already asks the
  user any question without a `recommendation`, even at `auto`.
- Before any task is ticked, `lets go records` reads a commit that
  edits `tasks.md` as a change to the plan, which voids the
  `build-contracts` and `test` records. So no note can go into
  `tasks.md` before the first tick.
- `lets go records` takes the `test` record from the newest commit with
  a `Lets-Step: test` trailer after the contracts commit. A builder
  commit with that trailer would replace the test writer's record.
- `tests/contracts/skills.test.ts` holds checks over skill text, each a
  findings function run on the real repository plus small fixture
  projects under `tempDir`.

## Goals / Non-Goals

**Goals:**

- Replace the `failed` stop with a question, in lets-build text only.
- Make each kind of answer lead to exactly one action.
- Keep every pre-tick note out of `tasks.md`, and recoverable from Git
  by a later session.
- Catch a drift between the marker lets-go writes and the one
  lets-build reads.

**Non-Goals:**

- No change to the `lets` CLI, the step prompt, the schemas or
  `lets-test`.
- No check that stops a builder commit from changing the test writer's
  files. That is a separate Should of epic #370.
- No dispute round with the test writer (#378).

## Test Seams

- **Primary test seam:** `tests/contracts/skills.test.ts`, which reads
  skill text from the repository and from fixture projects. The new
  marker check is one findings function, run against the repository and
  against four fixture projects: one whose lets-build holds lets-go's
  marker, one whose lets-go holds a changed marker, one whose lets-build
  drops the marker, and one whose lets-go holds no marker span.
- **Existing seams reused:** `readText` and `tempDir` from
  `tests/contracts/texts.ts` and `tests/support/lets.ts`. The rest of
  the change is instruction text, which plan and build review read
  against the spec; no test drives an agent.

## Scrutiny Tier & Blast Radius

- **Tier:** medium. It changes how a build session ends and when it may
  touch another session's tests, which is the trust boundary epic #370
  draws between builder and test writer. It adds no CLI contract.
- **Blast radius:** `skills/lets-build/SKILL.md` (*Apply* steps 3 and
  4), one sentence in `skills/lets-go/SKILL.md`, and one new check in
  `tests/contracts/skills.test.ts`.

## Decisions

### 1. Ask through the existing step prompt, not a new report form

The build agent asks a normal question with no `recommendation`. In a
`lets-go` step the prompt's *Questions* section turns that into a
`needs-input` report; run by hand, the agent asks in its own session
(D8). Alternative: a build-specific report field that lets-go reads.
Rejected: lets-go already relays a question with no recommendation to
the user at both modes, so a new field adds a contract for no gain.

### 2. One question per disputed test, holding the exact change

The question names the test, its file, the requirement, the scenario
and the exact edit (D3). Then a bare `yes` is enough to act on, and the
resumed build has nothing to infer. A question that only says "this
test looks wrong" would need a second round to agree the edit, and
lets-go stops a step that asks a settled question again.

### 3. Every answered question leaves a commit before the first tick

An approved change is a `test:` commit (D4). A `no` about an unnamed
requirement is an empty `test:` commit, made with
`git commit --allow-empty`, whose message holds the note (D11). D5
placed the note in a `test:` commit's message, and a `no` has no test
to change, so the empty commit is how D5's rule reaches it.
Alternative: hold the `no` note in the session until the first ticking
commit. Rejected: when the session stops before that commit, the next
session has a fresh answers file and the decision is lost.

None of these commits carries `Lets-Step: test`, so the `test` record
still names the test writer's commit.

### 4. The first ticking commit copies notes from the contracts commit and from later `test:` commits

Step 3's hand-off already copies the contracts commit's `Deviations
Ledger:` lines when `tasks.md` is unchanged since that commit. The same
commit now also copies the `Deviations Ledger:` lines of each commit in
`git log <test>..HEAD` whose subject starts `test:`, oldest first.
`<test>` is the test commit. In the *changed* branch of step 3, a
ticking commit already exists, so every later `test:` commit wrote its
note to `tasks.md` itself, and nothing is copied. When `tasks.md` has no
`## Deviations Ledger` heading, nothing is copied and the notes stay in
the commit messages; the rule names the heading, never a schema.

### 5. An accepted answer fails the step

An answer ending in the marker means lets-go answered a question that
should have had no recommendation. The build changes nothing and stops
with `failed` (D6). Asking again would hit lets-go's settled-question
stop; acting on it would let a recommendation change a test writer's
test.

### 6. The marker check reads lets-go, not a typed string

The check finds the marker in the code span of lets-go's *Relay the
questions* section whose text, trimmed, starts with `(lets-go` and
ends with `)`. Today that span begins with a space and breaks across
two lines. The check folds each run of whitespace to one space, and looks for it in lets-build with line breaks
folded the same way. It fails naming the marker and
`skills/lets-build/SKILL.md`. When *Relay the questions* holds no such
span, or more than one, it fails naming `skills/lets-go/SKILL.md`, so a
reworded marker cannot pass by matching nothing. This follows *The contracts round's
words and trailer match on both sides*, which reads its words from the
producing side.

## Risks / Trade-offs

- [A builder disputes many tests in one round, each a question] → The
  rule asks about each test it thinks is wrong in the same report, and
  lets-go's limit of five `needs-input` reports per step still applies.
- [A builder calls a test wrong to avoid writing harder code] → The
  question must name the scenario and the exact edit, which the user
  can check against the spec; review build sees the `test:` commit and
  its ledger note.
- [A `test:` commit by the builder is mistaken for the test writer's]
  → No `Lets-Step: test` trailer, and the ledger note names it as the
  user's approved change.
- [The marker check's anchor, a span starting `(lets-go`, finds the
  wrong span if lets-go adds another such span] → The check takes the
  span in *Relay the questions* only, and a fixture test covers a
  changed marker.

## Migration & Rollback

N/A. Skill text and one test. Projects get the new text at their next
`lets sync`; reverting the commits restores the `failed` stop.
