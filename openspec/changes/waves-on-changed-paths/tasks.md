## 1. waves reads Changed paths

- [x] 1.1 [medium] In `lets/src/backlog/waves.ts`, the exported `wavePaths(body)` returns the paths of the first `- **Changed paths**:` list item, with its indented continuation lines, by the same code-span rules `relevantPaths` uses today, when that list item names at least one path, and ignores **Relevant code** then. It reads both lines through one helper, `listItemPaths(body, name)`, as design.md's *One list-item reader, called with the line's name* says. Unit tests cover the spec scenarios *Changed paths take the place of Relevant code* and *New files under Changed paths* (verify: `node --test tests/lets/backlog/waves.test.ts`) (✓ `node --test tests/lets/backlog/waves.test.ts` passed, 37 tests)
- [x] 1.2 [easy] `wavePaths(body)` returns the **Relevant code** paths when the body has no **Changed paths** list item, or one that names no path, such as `- **Changed paths**: none`. `relevantPaths` is gone, and its existing unit tests call `wavePaths` on bodies with no **Changed paths** line and still pass unchanged in what they assert (verify: `node --test tests/lets/backlog/waves.test.ts`) (✓ `node --test tests/lets/backlog/waves.test.ts` passed, 38 tests)
- [x] 1.3 [medium] `lets backlog waves` reads each item's paths with `wavePaths`. In `tests/backlog/waves.test.ts`, whose `view` helper gains an optional **Changed paths** list: `--only 321,328`, where both **Relevant code** lines name `lets/src/main.ts` and the **Changed paths** lines name `lets/src/backlog/waves.ts` and `lets/src/delegate/step.ts`, prints one wave holding #321 and #328; and an item whose **Changed paths** names `lets/src/main.ts` beside an item with no **Changed paths** whose **Relevant code** names it lands in wave 2 with the reason `both name lets/src/main.ts` (verify: `node --test tests/backlog/waves.test.ts`) (✓ `node --test tests/backlog/waves.test.ts` passed, 15 tests)
- [x] 1.4 [easy] The `waves` paragraph of `lets backlog --help`, in `lets/src/backlog/commands.ts`, says an item waits for "an item whose Changed paths, or else Relevant code, names an overlapping path", as design.md's *Help and epic-run wording* says, and the help and field contract tests still pass (verify: `grep -n "Changed" lets/src/backlog/commands.ts && node --test tests/backlog/help.test.ts tests/contracts/fields.test.ts`) (✓ grep and `node --test tests/backlog/help.test.ts tests/contracts/fields.test.ts` passed, 28 tests)

## 2. lets-shape and lets-go text

- [x] 2.1 [parallel] [easy] In `skills/lets-shape/templates/issue-template.md`, the story template and the bug template each hold a `- **Changed paths**:` line directly after `- **Relevant code**:`, with the placeholders design.md's *Template wording* gives, each ending in `(optional)`, and each **Relevant code** placeholder says it includes the files the story or fix only reads (verify: `test "$(grep -A1 -- '^- \*\*Relevant code\*\*:' skills/lets-shape/templates/issue-template.md | grep -c '^- \*\*Changed paths\*\*:')" = 2`) (✓ the count check passed: 2)
- [x] 2.2 [easy] Step 3 of *Shape one issue* in `skills/lets-shape/SKILL.md` says that **Changed paths** names, each in its own code span, the paths the story creates, edits or deletes, never a path it only reads, and is left out when they cannot be named, such as for a bug whose **Relevant code** is `unknown` (verify: `grep -n "Changed paths" skills/lets-shape/SKILL.md && node --test tests/contracts/texts.test.ts tests/contracts/links.test.ts`) (✓ grep and `node --test tests/contracts/texts.test.ts tests/contracts/links.test.ts` passed, 18 tests)
- [x] 2.3 [easy] The story-packet paragraph of discovery's Phase 5 in `skills/lets-shape/SKILL.md`, which says "Every field is required", makes **Changed paths** the one exception: written whenever its paths can be named, and left out otherwise (verify: `grep -n -A3 "Every field is" skills/lets-shape/SKILL.md | grep "Changed paths"`) (✓ the grep passed)
- [x] 2.4 [parallel] [easy] The wave sentence of *Start the epic run* in `skills/lets-go/references/epic-run.md` says the stories' packets name no overlapping path that both stories may change: a path under **Changed paths**, or under **Relevant code** for a packet that has no **Changed paths** line, matching **Wave** in `openspec/glossary.md` (verify: `grep -n "Changed paths" skills/lets-go/references/epic-run.md && node --test tests/contracts/terms.test.ts tests/contracts/links.test.ts`) (✓ grep and `node --test tests/contracts/terms.test.ts tests/contracts/links.test.ts` passed, 14 tests)
- [x] 2.5 [easy] *Confirm the packet* in `skills/lets-go/SKILL.md` still requires no **Changed paths** line: no row of its required-lines table names it, so a packet filed before this change stays `complete`, as the `issue-packets` scenario *A packet filed before this change* says (verify: `! grep -n "Changed paths" skills/lets-go/SKILL.md`) (✓ the grep found no match; the required-lines table needed no edit)

## 3. Checks [depends-on: 1, 2]

- [x] 3.1 [easy] All three project checks pass on the branch: the Node tests and type check, the flake build of every flow and the release folder, and OpenSpec validation with warnings failing (verify: `pnpm test && nix flake check && mise run check`) (✓ `pnpm test` passed, 862 tests and the type check; `nix flake check` passed; `mise run check` passed, 19 items)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->

- 2026-11-28: Task 1.3 was built before task 1.2. Task 1.2 removes
  `relevantPaths`, which `commands.ts` called until task 1.3 switched it
  to `wavePaths`, so the swap keeps every commit building.
- 2026-11-28: In task 1.3, the test that an item's **Changed paths** and
  another item's **Relevant code** overlap passed before the switch to
  `wavePaths`, since both packets' **Relevant code** names the path. It
  guards the fallback rather than proving a red step.
- 2026-11-28: In task 1.2, the `- **Changed paths**: none` test passed
  when written: task 1.1 built `wavePaths` as design.md gives it, with
  the fallback in it.
