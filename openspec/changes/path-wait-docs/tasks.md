## 1. Say what a wait over a shared path does

- [x] 1.1 [easy] The README's epic-run paragraph (`README.md`, the paragraph that starts "Given an epic's number"), next to its sentence "A story blocked by another story of the epic stacks on that story's branch", says that a story that waits over a shared path, with no blocked-by link, only waits so that the two stories do not change the same files at the same time, as brainstorm.md's D2 says (verify: `grep -n "waits over a shared path" README.md`) (✓ `grep -n "waits over a shared path" README.md` passed)
- [x] 1.2 [easy] The same README paragraph says that such a story is not stacked: its branch starts from the default branch, without the earlier story's changes, its pull request targets the default branch, and only a blocked-by link stacks a story (verify: `grep -n -A4 "waits over a shared path" README.md | grep "default branch"`) (✓ `grep -n -A4 "waits over a shared path" README.md | grep "default branch"` passed)
- [ ] 1.3 [easy] The same README paragraph says that the two pull requests can conflict, that either one can merge first, and that the one merged second may need its conflicts resolved (verify: `grep -n -A6 "waits over a shared path" README.md | grep "conflict"`)
- [ ] 1.4 [easy] In `skills/lets-go/references/epic-run.md`, *Start the epic run*, right after the sentence that sorts the stories not settled yet into waves, says what tasks 1.1 to 1.3 say for the README: the wait over a shared path only keeps the two stories from changing the same files at the same time; the later story is not stacked, starts from the default branch and targets it; the pull requests can conflict and either can merge first; a blocked-by link is what stacks a story. It names the field in plain words, not as a `blockedBy` code span, so the field contract test is not touched (verify: `grep -n -A6 "waits over a shared path" skills/lets-go/references/epic-run.md | grep "default branch" && node --test tests/contracts/texts.test.ts tests/contracts/links.test.ts tests/contracts/fields.test.ts`)
- [ ] 1.5 [easy] The glossary's **Wave** entry in `openspec/glossary.md`, its copy in `skills/lets-go/references/terms.md` and the introduction of `skills/lets-go/SKILL.md` are unchanged, as D1 and D3 say: the branch adds no glossary term and still matches the copy (verify: `git diff --quiet waves-on-changed-paths -- openspec/glossary.md skills/lets-go/references/terms.md skills/lets-go/SKILL.md && node --test tests/contracts/terms.test.ts`)

## 2. Checks [depends-on: 1]

- [ ] 2.1 [easy] All three project checks pass on the branch: the Node tests and type check, the flake build of every flow and the release folder, and OpenSpec validation with warnings failing (verify: `pnpm test && nix flake check && mise run check`)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->
