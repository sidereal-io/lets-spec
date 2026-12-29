## Story

#435 branch-entry — one lets command claims an issue and enters its branch or worktree.
https://github.com/sidereal-io/lets-spec/issues/435

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does the command do? | In one call, and with one result: it claims the issue, creates the change's branch from the given base or switches to the branch that exists, creates the story's worktree when the caller asks for it, and sets the schema. | Evidence: #435 packet, **Scope** in 1 |
| D2 | Which parts stay out? | The glossary preflight and the import of a glossary checkpoint keep their reference. The choice of a stacked story's base stays out (#444): the caller gives the base. | Evidence: #435 packet, **Scope** in 1 and out |
| D3 | Does a story run's child use the command? | No. The epic run claimed the story and entered its branch already. The child claims nothing, and stays on `<name>`. | Evidence: `skills/lets-go/references/story-run.md`, *Take up the story run* step 3 |
| D4 | How does a failure reach the user? | Each result that stops the run carries the message the user sees today, and the skill shows it and holds no copy, as `lets go request` does for a stop. | Evidence: #435 packet, **Scope** in 3; ADR-058 |
| D5 | How does a test run the command? | Black-box, in a temporary Git repository with a bare repository as `origin`, and a stand-in `gh` on `PATH`, as `tests/support/lets.ts` gives. | Evidence: #435 packet, **Scope** in 4; `tests/support/lets.ts` |

Open questions, not yet settled (see the step report):

1. Does the command also bring a branch that exists up to date from `origin`, and report a diverged branch as a result?
2. Does the command look for the change's branch again, just before it acts, or act on the `change-branch` that `lets go request` printed?
3. What does "the command undoes its own work" cover?
4. Does the command also find, reuse and prepare a story's worktree, as *The story's worktree* does today?
5. Where does the command take the schema from?
6. When the claim is lost, does the command or the skill decide what comes next?
7. Does the commit of the discovery map move into the command?

## Changes from the story

None yet.

Confirmed by user: no
