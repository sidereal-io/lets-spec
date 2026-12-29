## Why

`lets-go` walks a fixed step table that its own text holds: the order of
the steps, the skill and `--for` value of each, the session labels and
the seven Skip lines. The epic #432 makes `lets-go` a
[coordinator](../../glossary.md#coordinator) that gives out work to
delegates, and each later story of the epic changes one part of that
loop. This story is the walking skeleton: it moves the sequence into
`lets`, where a test checks it, and turns the walk into a loop that asks
`lets` which work is due. It also starts the cut of the long skill,
which has 1,863 lines.

## What Changes

- `lets go records <name>` prints a new key, `steps`. It is a list of
  the six steps of the walk, in the order in which they can start (D12,
  D13). Each entry names the step, its skill, its `--for` value and its
  session label. A done step's entry also holds its `Skipped` line,
  filled from the records. A step that is not done has a `null` line:
  it is due. The help says how each value is made.
- `lets-go` loses *The step table*, *The step lines*' Skip line rules
  and *The change's name* (D12). *Walk the step table* becomes a loop,
  *Give out the work*: read the records, print the `Skipped` line of
  each done step that has no line yet in this run, give the first due
  step to a delegate, read its report, and read the records again (D1,
  D3). The run does the same steps, in the same order, with the same
  checks, and prints the same lines (D4).
- A story run's child runs the same loop (D2).
  `skills/lets-go/references/story-run.md` and the story prompt that
  `lets go step-prompt --for story` writes name the new part.
- Before each session that `lets-go` starts, it prints one assignment
  line. The line names the assignment, the delegate's session label,
  the role, which is the `--for` value, and the ranked models, best
  first (D14, D15, D16). This covers the shape step, each step and
  build round of the loop, each later round of a step, each dispute
  round, each story run of an epic run and the subagent fallback.
- `openspec/glossary.md` holds the five agreed terms: goal,
  coordinator, assignment, delegate and team (D7 to D11). The brainstorm
  committed them. The build copies the terms that `lets-go` uses into
  `skills/lets-go/references/terms.md`, and renames the part in the
  glossary's **Part** entry.
- Nothing else changes in what a run does. The word task keeps its
  meaning (D5).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-records`: the output gains the `steps` key, so it has ten keys,
  not nine. Each entry gives a step's skill, `--for` value, session
  label and, when the step is done, its filled `Skipped` line. The help
  names the new key and its fields.
- `lets-go`: the walk becomes a loop on the `steps` key, with no step
  table in the skill. The Skip lines move from the skill's fixed lines
  into `lets go records`. A new requirement adds the assignment line
  before each session. The story run's child runs the same loop.
- `go-step-prompt`: the story prompt names the loop, not the step
  table.

## Impact

- **Code:** `lets/src/go/records.ts` and `lets/src/go/walk.ts` build
  the `steps` key. `lets/src/main.ts` adds it to the help.
  `lets/src/go/step-prompt.ts` changes one sentence of the story
  prompt, and takes each step's skill from `walk.ts`.
- **Skills:** `skills/lets-go/SKILL.md`,
  `skills/lets-go/references/story-run.md`,
  `skills/lets-go/references/epic-run.md`,
  `skills/lets-go/references/subagent.md`,
  `skills/lets-go/references/shape.md`,
  `skills/lets-go/references/glossary-handoff.md` and
  `skills/lets-go/references/terms.md`. The skill loses more lines than
  it gains.
- **Tests:** `tests/go/records.test.ts` and the step prompt tests check
  the new output. `tests/contracts/skills.test.ts` and
  `tests/contracts/needs-input-check.test.ts` read the renamed part.
  `tests/contracts/skills.test.ts` also counts the step skills in
  `walk.ts` as skills that `lets-go` names.
- **Docs:** `openspec/glossary.md`.
- **Changes from the story:** `lets/src/go/step-prompt.ts`,
  `skills/lets-go/references/subagent.md`,
  `skills/lets-go/references/shape.md` and
  `skills/lets-go/references/glossary-handoff.md` are changed paths
  that the packet does not name. Each one names *Walk the step table*,
  or starts a session that gets the assignment line. The design says
  why the part is renamed.
- **Consumers:** any reader of `lets go records` output that expects
  exactly nine keys. `lets-go` is the only one in this repository.
