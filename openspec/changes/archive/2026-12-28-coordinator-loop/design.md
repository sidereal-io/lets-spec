## Context

`lets go records <name>` already decides whether each step is done
(ADR-031) and which records disagree. It prints nine keys. `lets-go`
then walks *The step table* in `skills/lets-go/SKILL.md`: a table of
six rows that holds each step's skill, record and Skip line, with
*The step lines* and *The change's name* beside it for the line forms,
the `--for` values and the session labels. About 150 lines of the skill
hold that sequence, and the agent fills each Skip line by hand from the
record's fields.

Constraints that shape the approach:

- The run must do the same steps, in the same order, with the same
  checks, and print the same lines (D4). The tests in
  `tests/go/records.test.ts` and the lets-go text checks in
  `tests/contracts/` pin today's behavior.
- The loop reads the records once before the first assignment and once
  after each `done` or `needs-input` report (D3, ADR-056).
- A story run's child runs the same loop (D2). Shape runs before the
  branch exists, so it stays outside the loop (D1).
- `skills/lets-go/references/terms.md` copies `openspec/glossary.md`
  word for word, and `tests/contracts/terms.test.ts` checks it.

## Goals / Non-Goals

**Goals:**

- Move the order of the steps, each step's skill, `--for` value and
  session label, and each `Skipped` line but shape's, from the skill
  into `lets go records`, where `tests/go/records.test.ts` checks them.
- Make the walk a loop on what `lets` prints, so that later stories of
  #432 change the loop's input, not the skill's text.
- Print one assignment line before each session that `lets-go` starts.
- Remove more lines from `skills/` than the change adds.

**Non-Goals:**

- No change to which steps run, to a done test, to a disagreement row
  or to a check after a report (#439).
- No new setting in the lets config (#438), and no change to
  `lets-choose-model` or to `lets delegate`.
- No record of which delegate has which assignment (#442). The
  assignment line is printed, not stored.
- No change to the shape step, the dispute round's rules or the epic
  run's waves, beyond the assignment line and the part's new name.

## Test Seams

- **Primary test seam:** the `lets go records` command, run as a
  process against a fixture Git repository with a stand-in `gh` and
  `openspec`, as `tests/go/records.test.ts` does today. Each scenario of
  the `go-records` delta asserts on the `steps` key of its one JSON
  line.
- **Existing seams reused:** the text checks in
  `tests/contracts/skills.test.ts`, `tests/contracts/needs-input-check.test.ts`,
  `tests/contracts/terms.test.ts` and `tests/contracts/links.test.ts`,
  which read the skill files; and the story prompt tests of
  `lets go step-prompt --for story`. A property test over the fixture
  outputs of `tests/go/records.test.ts` checks that each `steps` entry
  agrees with the `done` key.

## Scrutiny Tier & Blast Radius

- **Tier:** medium. The change follows the pattern of ADR-031: `lets`
  code takes over a rule that the skill ran by hand. It adds one key to
  an existing JSON output and changes no done test. The skill text
  changes widely, but the behavior of a run does not.
- **Blast radius:** `lets/src/go/` and the `lets go records` help;
  `skills/lets-go/` and its references; `openspec/glossary.md`. The
  only reader of `lets go records` output is `lets-go`.

## Decisions

### D-1: One ordered `steps` list, not separate `due` and skipped keys

`lets go records` prints a `steps` key: six entries in step order, each
with `step`, `done`, `skill`, `for`, `session` and `line`. The loop goes
through the list in order. It prints the `line` of each done entry that
has no line yet in this run, and gives out the first entry whose `done`
is `false`.

D13 named "a key such as `due`" that lists only the steps that are not
done. With only that key, the loop cannot put the `Skipped` lines in
their places. On `lets-minimal`, review plan is done before plan is:
today the run prints `Done plan:` first and `Skipped review plan:`
after it. A `due` list together with a separate list of lines has no
order between the two lists, so the agent would need the step order
again. One list keeps the order in `lets`, and D4 holds. The entries
whose `done` is `false` are exactly the due work that D13 describes.

Alternatives: a `due` list whose entries each carry the lines that come
before them, which gives two shapes for one fact; or a `--settled` flag
that tells `lets` which steps have a line, which makes the agent pass
state to a read-only command on every call.

Each entry repeats `done` from the `done` key, so that an entry reads
alone. `line` is `null` when `done` is `false`, and also when a value
the line needs is `null`, which only happens together with a
disagreement that stops the loop first.

### D-2: A step that has a line in this run never runs again in this run

The loop passes over an entry whose step already has a `Done` or
`Skipped` line, even when a later output says that it is not done. The
walk behaved so: it never went back to a row it had settled. Without
this rule, a build step that changes `design.md` would make review plan
due again, and the loop would run it. That is a change of behavior
(D4), and a later story can make it on purpose (#439). This rule is one
sentence in the skill.

### D-3: The Skip lines and the session values live in `lets/src/go/walk.ts`

`walk.ts` already holds the pure functions that decide `done` and
`disagreements` from the facts. A new pure function there builds the
`steps` entries from the step keys, the change's name, the change's
schema, the `done` answers and the six records. It holds the six Skip
line templates, the skill of each step and the `--for` value of each
step as constants. `records.ts` calls it and adds the key between
`done` and `disagreements`. `main.ts` adds the key and its fields to
`GO_RECORDS_HELP`. The `for` values come from the `--for` values that
`lets delegate step` takes, so no entry holds `review-plan` or
`review-build`.

`lets/src/go/step-prompt.ts` holds a `SKILL` map of the same six
skills. It takes each step's skill from the `walk.ts` constant instead,
so the two cannot drift. `tests/contracts/skills.test.ts` reads that
constant too: today it counts a skill as reached by `lets-go`, and as
one that every flow ships, only when a file of `skills/lets-go/` names
it, and *The step table* is the only text that names the `lets-plan`
and `lets-test` skills. `unreachedSkillFindings` and
`requiredSkillFindings` take the step skills as an optional parameter,
empty by default. The tests on this repository pass the `walk.ts`
constant, so `lets-plan` and `lets-test` stay reached and required when
the table goes. The tests on a small made-up project pass nothing, and
keep their results.

### D-4: The part is renamed *Give out the work*

*Walk the step table* names a table that no longer exists, so the part
gets the name *Give out the work*, after the story's outcome. Every link
to `#walk-the-step-table` moves to `#give-out-the-work`. The story
prompt in `lets/src/go/step-prompt.ts` says "Walk the step table", so
it changes too, and so do the `go-step-prompt` spec and the glossary's
**Part** entry, with its copy in `terms.md`. These paths are not in the
packet's changed paths. The proposal names them under *Changes from
the story*. Keeping the old name would cost no paths, but each later
story of #432 would read a name that describes nothing.

### D-5: The assignment line is one fixed line, written once in *Run a step*

```text
Assigning <assignment> to <session>: role <for>; models <models>.
```

`lets-go` prints it after it has the models, and before
`lets delegate step run` or `lets delegate step start`. *Run a step*
holds the rule, because the shape step, every step of the loop, each
later round and each dispute round start there. *Start the story run*
and *Relay a story run's questions* in `epic-run.md` start a story run
with `lets delegate step start`, so they link the rule. The subagent
step prints the line again with `a subagent of this session` as
`<models>`: `lets-go` does not choose that subagent's model, and the
line says who has the work.

The line is in the skill, not in `lets`, because only the agent knows
the models when the session starts: `lets-choose-model` ranks them in
the session. A `lets` command that only formats one line would add a
call before every session and test nothing that the text check does
not.

`<assignment>` and `<models>` get rows under `## Placeholders`, because
several sections use them. *Assignment* and *Delegate* get entries in
`terms.md`, because the rule uses both terms.

### D-6: The skill text that goes

*The step table* and *The change's name* leave `SKILL.md`. *The step
lines* stays, as a `##` section, and keeps only shape's `Skipped` lines
and the `Done` and `Failed` forms, so its ten links and the main spec's
scenarios that read it still hold. The rules
of *The change's name* that are not values, such as "never pass
`--for review-plan`" and the test step's guidance, move into *Run a
step*, which already says how the models are got. The `<step>`, `<for>`
and `<session>` rows of `## Placeholders` say where the loop takes each
value. Each other row is counted again by the rule of *Each placeholder
in lets-go names one thing*: `<verdict>` loses its last use, and `<pr>`,
`<sha>` and `<date>` can drop to one section, so their rows go or move,
and no row links a removed heading.

`SKILL.md` uses "your assignment" or "assignment of yours" eight
times, in *Backlog errors* and in the *Claim* results, for an issue that lists you as an assignee. The
glossary's *Assignment* is the coordinator's work for one delegate, and
the first mention of the word must link it. So every one of those mentions says
"assignee" instead, such as "the issue may still list you as an
assignee", and every "assignment" in the skill means the glossary
term. `story-run.md` links *Give out the work* in place of its own
walk sentence.

## Risks / Trade-offs

- [The `steps` key and the skill can disagree on a step's name] → the
  loop reads `for` and `session` from the entry, and the skill names no
  value of its own for a step of the loop. A text check of *The prose holds
  the fixed lines the tests check* fails when a `Skipped plan:` line
  comes back into the skill.
- [An agent prints a line twice, or misses one, because it tracks which
  steps have a line] → the rule is one sentence, and the scenarios *A
  lets-minimal change keeps the order of its lines* and *A step that a
  later step undoes* give the two hard cases.
- [Another reader of `lets go records` expects nine keys] → none exists
  in this repository. The help names the new key, and the key is added,
  not changed, so a reader that picks keys by name still works.
- [The output line gets longer] → six short entries; the command still
  prints one line.
- [The packet's changed paths miss four files, so an epic run could put
  a story that touches them in the same wave] → every other story of
  #432 is blocked by #433, and the proposal lists the paths.
- [A step after review plan commits a plan edit, such as build changing
  `design.md`, so review plan is no longer done] → D-2 passes over
  review plan in this session only. A new session, such as a resumed
  run or a story run's child started again with answers, has no lines,
  and gives out review plan first, as the walk of the step table did.
  The rule is session-scoped, not kept across sessions; #439 and #442
  own a change to that.

## Migration & Rollback

N/A for data. The skill, the command and its help change in one pull
request. A revert of the pull request restores the step table and the
nine-key output together. A `lets-go` from an older release reads only the
keys it knows, so the added key does not break it.
