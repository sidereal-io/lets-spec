## Story

#343 waves-on-changed-paths — two stories of an epic wait for each other only over a path both change.
https://github.com/sidereal-io/lets-spec/issues/343

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | How does a packet mark the paths a story changes? | A separate list item, `- **Changed paths**: <paths>`, after **Relevant code** in the story and bug templates. It lists the paths the story creates, edits or deletes. **Relevant code** stays as context, including files the story only reads. | Assumption |
| D2 | Is the **Changed paths** line required? | No. `lets-shape` writes it in every new story and bug packet when it can name the paths; lets-go's packet check does not require it, so packets already filed stay ready. A bug whose fix location is unknown leaves it out. | Assumption |
| D3 | What does `waves` compare when one packet has the line and the other does not? | Each item is compared by its **Changed paths** when that line names at least one path, otherwise by all its **Relevant code** paths, as today. Overlap uses today's same-path and folder rules. A **Changed paths** line that names no path counts as no line. | Assumption |
| D4 | Does the overlap reason that `waves` prints change wording? | No. Keep `both name <path>`, `<folder> holds <path>` and `<label>'s packet names no Relevant code`. | Assumption |
| D5 | What is the new glossary definition of **Wave**? | No two packets name an overlapping path that both stories may change: a path under **Changed paths**, or under **Relevant code** for a packet with no **Changed paths** line. Written to `openspec/glossary.md`. | User |

## Changes from the story

None.

Confirmed by user: yes
