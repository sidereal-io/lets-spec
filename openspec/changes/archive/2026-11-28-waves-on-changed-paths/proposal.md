## Why

`lets backlog waves` makes one story of an epic wait for another when
their packets name an overlapping path under **Relevant code**. That
line lists both the files a story changes and the files it only reads,
so stories wait for no reason. In #308's run on 2026-11-25, #328 waited
a whole wave for #321 because both name `lets/src/main.ts`, which
neither changes. The packet template has no way to tell the two kinds
of path apart.

## What Changes

- Add a **Changed paths** line to the story and bug templates of
  `lets-shape`, after **Relevant code**: `- **Changed paths**: <paths>`.
  It lists the paths the story creates, edits or deletes. **Relevant
  code** stays as context, including the files the story only reads
  (D1).
- `lets-shape` writes the line in each new story and bug packet when it
  can name the paths. The line is optional: `lets-go`'s packet check
  does not require it, so packets already filed stay ready, and a bug
  whose fix location is unknown leaves it out (D2).
- `lets backlog waves` compares each item by its **Changed paths** when
  that line names at least one path. Otherwise it compares the item by
  all its **Relevant code** paths, as today. The same-path and folder
  rules do not change, and a **Changed paths** line that names no path
  counts as no line (D3).
- The reasons `waves` prints keep today's wording: `both name <path>`,
  `<folder> holds <path>` and `<label>'s packet names no Relevant code`
  (D4).
- The `waves` help, and the epic run's description of a wave in
  `lets-go`, say that waves compare the paths a story may change, as the
  new glossary definition of **Wave** does (D5).

Nothing is **BREAKING**. A packet with no **Changed paths** line sorts
into the same wave as before.

## Capabilities

### New Capabilities

- `issue-packets`: what a story or bug packet says about the paths its
  story changes, and when `lets-shape` writes that line. No spec holds
  the packet templates today.

### Modified Capabilities

- `lets-backlog`: *waves reads an item's paths from its packet's
  Relevant code* is renamed, and changes to read **Changed paths**
  first, and fall back to **Relevant code**. *waves places each item in
  the earliest wave it fits* does not change: its reasons already speak
  of the paths an item has.

## Impact

- Code: `lets/src/backlog/waves.ts` (`relevantPaths`, the `overlap`
  input) and `lets/src/backlog/commands.ts` (the `waves` help and the
  call to `placeWaves`).
- Tests: `tests/lets/backlog/waves.test.ts` and
  `tests/backlog/waves.test.ts`.
- Skills: `skills/lets-shape/templates/issue-template.md`,
  `skills/lets-shape/SKILL.md` (the step that writes **Relevant code**)
  and `skills/lets-go/references/epic-run.md` (*Start the epic run*).
- Specs: `openspec/specs/lets-backlog/spec.md`, and a new
  `openspec/specs/issue-packets/spec.md`.
- Glossary: `openspec/glossary.md` already holds the new **Wave**
  definition, committed on this branch.
- Out of scope: rewriting packets already filed, and the blocker rule of
  `waves`.
