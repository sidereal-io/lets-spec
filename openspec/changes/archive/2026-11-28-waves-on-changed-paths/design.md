## Context

`lets/src/backlog/waves.ts` holds the pure functions behind
`lets backlog waves`. `relevantPaths(body)` finds the first
`- **Relevant code**:` list item with the `RELEVANT_CODE` pattern, joins
its indented continuation lines, and keeps the code spans that look like
paths. `overlap` and `placeWaves` work only on the resulting `paths`
list, and never see the packet body. `lets/src/backlog/commands.ts`
calls `relevantPaths(body)` once per item, and its `waves` help says an
item waits for "an item whose Relevant code names an overlapping path".

The packet templates live in
`skills/lets-shape/templates/issue-template.md`. Step 3 of *Shape one
issue* in `skills/lets-shape/SKILL.md` says what **Relevant code**
lists. `skills/lets-go/references/epic-run.md` (*Start the epic run*)
describes a wave as stories "whose packets name no overlapping path
under **Relevant code**". `lets-go`'s packet check, in
`skills/lets-go/SKILL.md`, lists the lines each Kind needs; it does not
change (D2).

## Goals / Non-Goals

**Goals:**

- Read an item's paths from **Changed paths** when that line names a
  path, and from **Relevant code** otherwise, with one parser for both
  lines.
- Leave `overlap`, `placeWaves` and their reason texts untouched (D4),
  so every output for a packet without **Changed paths** stays the same.
- Give `lets-shape` a template line and an instruction to fill it.

**Non-Goals:**

- Rewriting packets already filed.
- Checking that a **Changed paths** path exists, or that it appears
  under **Relevant code** too.
- Any change to the blocker rule, the placement order or the JSON shape
  of `waves`.

## Test Seams

- **Primary test seam:** `tests/lets/backlog/waves.test.ts`, which calls
  the exported pure functions in process. Each parsing case of the
  renamed requirement becomes one test there.
- **Existing seams reused:** `tests/backlog/waves.test.ts` runs
  `lets backlog waves` against a stand-in `gh`. One test there
  reproduces #343: two items whose **Relevant code** both name
  `lets/src/main.ts`, with **Changed paths** that do not overlap, land in
  one wave. Its `view` helper gains an optional **Changed paths** list.
  The template and skill wording has no test seam; plan and build
  review check it against the `issue-packets` spec.

## Scrutiny Tier & Blast Radius

- **Tier:** low
- **Blast radius:** one parser in `lets/src/backlog/waves.ts`, one call
  and one help paragraph in `lets/src/backlog/commands.ts`, two
  templates and two skill paragraphs. No JSON field, exit code or
  backlog write changes.

## Decisions

### One list-item reader, called with the line's name

Turn the body of `relevantPaths` into `listItemPaths(body, name)`, which
builds the list-item pattern from `name` (`Relevant code` or
`Changed paths`) and keeps today's continuation and code-span rules.
Then add the exported `wavePaths(body)`:

```ts
export function wavePaths(body: string): string[] {
  const changed = listItemPaths(body, 'Changed paths');
  return changed.length > 0 ? changed : listItemPaths(body, 'Relevant code');
}
```

`commands.ts` calls `wavePaths(body)` instead of `relevantPaths(body)`.
`relevantPaths` goes; its tests move to `wavePaths` on bodies with no
**Changed paths** line, which proves the fallback keeps today's
behavior.

Alternative: a second regex and a copy of the continuation loop for
**Changed paths**. Rejected: two copies of the same rule drift apart,
and the spec says both lines are read the same way.

Alternative: pass both lists to `overlap` and let it choose per pair.
Rejected: D3 picks one list per item, not per pair, so the choice
belongs where the item's paths are read, and `overlap` stays unchanged.

### An empty Changed paths line falls back

`wavePaths` tests `changed.length > 0`, so a missing line, `none`, or a
line with no path-like code span all fall back to **Relevant code** (D3).
No separate "line present" check is needed.

### Template wording

Story template, after **Relevant code**:

```markdown
- **Relevant code**: <paths / modules found during exploration, including files the story only reads, or "new">
- **Changed paths**: <`path`, `path` — the paths the story creates, edits or deletes; leave the line out when you cannot name them> (optional)
```

The **Changed paths** line of each template ends in `(optional)`, as
the template's other optional lines do. Without the mark, the
template's first rule makes the line required, against D2.

Bug template, after **Relevant code** and before **Scope**:

```markdown
- **Relevant code**: <paths / modules, including files the fix only reads, or "unknown">
- **Changed paths**: <`path`, `path` — the paths the fix creates, edits or deletes; leave the line out when you cannot name them> (optional)
```

Step 3 of *Shape one issue* in `skills/lets-shape/SKILL.md` gains one
sentence: **Changed paths** names, each in its own code span, the paths
the story creates, edits or deletes, and is left out when you cannot
name them. Discovery's story packets, in Phase 5 of the same file, use
the story template too, and these are the packets `waves` sorts. That
paragraph says "Every field is required"; it changes to make
**Changed paths** the one exception, written whenever the paths can be
named (D2).

### Help and epic-run wording

The `waves` help in `commands.ts` reads: "and for an item whose Changed
paths, or else Relevant code, names an overlapping path." The wave
sentence in `epic-run.md` follows the glossary: "whose packets name no
overlapping path that both stories may change: a path under **Changed
paths**, or under **Relevant code** for a packet that has no **Changed
paths** line." The reasons stay as they are (D4), so `lets-go`'s spec
and its *waits for* lines need no edit.

## Risks / Trade-offs

- [A **Changed paths** line that misses a file the story edits lets two
  stories that collide run in one wave] → The cost is a merge conflict
  between two story branches, which the user already resolves for
  stacked work. `lets-shape` writes the line only when it can name the
  paths (D2), and review reads it.
- [The reason `both name <path>` reads loosely when the path came from
  **Changed paths**] → Accepted in D4; the path is still one both
  packets name.
- [The fields contract test reads skill text for `lets backlog`
  fields] → The new wording adds no field or value code span, so
  `tests/contracts/fields.test.ts` is unaffected.

## Migration & Rollback

N/A. Packets without **Changed paths** sort as before. Rolling back the
code makes `waves` ignore the line again; packets that hold it stay
valid, since **Relevant code** still lists every path.
