**Why:** In a T3 Code worktree, `lets-go` creates a new branch from the main checkout's local default branch, which can be behind the commit the run checked, so *Claim* fails on discovery's map edits, or an epic run's map commit picks up unrelated changes, and #340's review found this now that runs start from such worktrees.

## Story

#362 fresh-start-point — lets-go starts a new branch from the commit it checked, in a checkout at the default branch on a branch of its own.
https://github.com/sidereal-io/lets-spec/issues/362

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which runs does this change? | Only a run that starts in a checkout at the default branch on a branch of its own, such as `t3/d0dcada9`. A run on the default branch itself and a stacked story start where they do today. #340's other known limits stay out of scope. | Evidence: #362 packet, Scope |
| D2 | Which commit does the new branch start from in such a checkout? | The commit that check 3 of *Read the settings* verified: the commit of `origin/<default>`, which was also HEAD. | Evidence: #362 packet, Expected |
| D3 | How does *Claim* name that commit in its Git commands? | Check 3 keeps the commit that `git rev-parse` printed as `<start>`, and *Claim* passes it as the start point: `git switch --no-track -c <name> <start>`, and in an epic run `git worktree add --no-track -b <name> .workspace/lets-go/worktrees/<name> <start>`. A later fetch that moves `origin/<default>` cannot change it. | Assumption |
| D4 | Does the new branch get an upstream? | No. Like a stacked story's branch, it has none, so a plain `git push` never targets the default branch. | Evidence: #362 packet, Expected |
| D5 | In an epic run from such a checkout, which stories start from that commit? | Every story with no branch that is not stacked, in every wave. The epic run's own checkout stays at that commit for the whole run. | Evidence: #362 packet, Expected; openspec/specs/lets-go/spec.md, *An epic run gives each story run a worktree of its own* |
| D6 | What is *Glossary preflight*'s proposed base in such a checkout? | The same commit, `<start>`, because the proposed base is by definition what the branch is created from. | Evidence: #362 packet, Scope |
| D7 | Do the README and `epic-run.md` sentences that say a story waiting over a shared path "starts from the default branch" change? | No. They contrast a path wait with a stack, and stay true: the branch starts from the default branch's commit. Only README line 468, "A new branch starts from the default branch, as always", is rewritten. | Assumption |
| D8 | Which files change? | `skills/lets-go/SKILL.md` (*Read the settings* check 3 and *Claim* steps 2 and 4), `skills/lets-go/references/glossary-handoff.md`, `skills/lets-go/references/shape.md` (*Commit the map in an epic run*), `README.md`, and a delta to `openspec/specs/lets-go/spec.md`. `openspec/glossary.md` and #340's archived design are only read. | Evidence: #362 packet, Changed paths |
| D9 | Which spec requirements change? | *A run in a checkout at the default branch acts as on the default branch* and *An epic run gives each story run a worktree of its own*, each with a scenario where local `main` is behind `origin/main` and discovery left `openspec/discovery.md` edited. | Evidence: #362 packet, Relevant code |

## Changes from the story

None.

Confirmed by user: yes
