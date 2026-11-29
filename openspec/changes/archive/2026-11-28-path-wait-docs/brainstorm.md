**Why:** Now that epic-run waves also wait over shared Changed paths, a reader of the docs can take such a wait for a stack, and expect the later story to branch from the earlier one, so the docs must say it does not.

## Story

#345 path-wait-docs — the epic-run docs say a path wait stops two stories editing at once, and the later story still branches from the default branch.
https://github.com/sidereal-io/lets-spec/issues/345

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Where should the docs explain what waiting over a shared path does and does not do? | One or two sentences in the README's epic-run paragraph (README.md, around line 292), and the same point in `skills/lets-go/references/epic-run.md`, next to the sentence in *Start the epic run* that sorts the stories into waves. The glossary's Wave entry and the lets-go SKILL.md introduction stay unchanged: they say how waves form, not what happens to a story's branch. | Assumption |
| D2 | What should the docs say happens to a story that waits for another only over a shared path, with no blocked-by link? | The wait only keeps the two stories from changing the same files at the same time. The later story is not stacked: its branch starts from the default branch, without the earlier story's changes, and its pull request targets the default branch. The two pull requests can conflict, either can merge first, and the second to merge may need its conflicts resolved. A blocked-by link is what stacks a story. | Assumption |
| D3 | Should "path wait" become a glossary term? | No. The docs describe it in plain words, such as "a story that waits over a shared path". Two mentions do not justify a new term in `openspec/glossary.md`. | Assumption |
| D4 | Does this change need a spec delta? | No: set `skip_specs: true`. Only documentation changes and no requirement changes; the schema forbids inventing one to pass validation. The tasks check the wording by reading the README and epic-run.md. | Assumption |
| D5 | Is the behavior D2 describes what the epic run does today? | Yes. *Stack the story* in `skills/lets-go/references/epic-run.md` stacks a story only on the open entries of its `blockedBy` field; a wave over shared paths sets no base. | Evidence: skills/lets-go/references/epic-run.md |

## Changes from the story

None.

Confirmed by user: yes
