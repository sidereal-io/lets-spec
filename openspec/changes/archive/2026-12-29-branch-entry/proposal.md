## Why

After `lets go request`, a `lets-go` run claims the issue and enters
the change's branch. *Enter the branch*, *The story's worktree* and
*Claim* hold this as about 330 lines of prose: a fixed sequence of
`lets backlog`, `git` and `lets sync` commands, with its own recovery
after each command. No test can check the prose, and one error in it
can leave an issue claimed with no branch. Epic #432 makes `lets-go`
short, and this story moves the sequence into one `lets` command that a
black-box test can check (D1, D5).

## What Changes

- **New command `lets go enter`.** It takes the issue's key, the
  change's name and the route's schema, and prints one JSON object. In
  one call it:
  - looks for the change's branch, here and on `origin`, just before it
    acts (D7);
  - when no branch exists: claims the issue, and creates the branch
    from the run's base with no upstream: the default branch, the start
    commit, or a base that the caller gives for a stacked story (D1,
    D2);
  - when the branch exists: switches to it, and fast-forwards it from
    `origin`. A diverged branch is a `diverged` result (D6);
  - in an epic run, when the caller asks: finds, reuses or creates the
    story's worktree, runs the `lets sync` preparation, and prints the
    worktree's path (D9);
  - sets the schema from the change's `.openspec.yaml`, then the
    archived change's, then the route's schema (D10).
- **The command undoes its own work on a failure.** It undoes only what
  this call made, in reverse order: a worktree it added, a branch it
  created, the claim it made. It never touches a branch that existed or
  a worktree it reused. When an undo fails, the result lists what
  remains and the command that cleans it up (D8).
- **Each result that stops the run carries the message the user sees
  today**, as `lets go request` does for a stop (D4). The text on what a
  failed claim write leaves, by its `write` field, moves into that
  message.
- **The command decides nothing about a lost claim.** It returns
  `taken` with the assignees, and creates nothing. The skill keeps the
  routing: stop for a named issue, pick again for `next`, settle the
  story in an epic run (D11).
- **`lets-go` runs the command and acts on its result.** *Claim* and
  *The story's worktree* leave the skill, and *Enter the branch* keeps
  only the glossary preflight before the command, the result table, the
  glossary import and the commit of the discovery map after it (D2,
  D12). The links to *Claim* and *The story's worktree* in the
  reference files change to the command.
- **Changed behaviour:**
  - The rule that only *Check the issue* looks for the change's branch
    goes: the command looks again (D7).
  - A failed `lets sync` in a new worktree now undoes the worktree, the
    branch and the claim. Today it keeps all three (D8).
  - A diverged branch in a new worktree now undoes that worktree (D8).
  - A change's `.openspec.yaml` that has no `schema:` line, or cannot
    be read, is the stop `schema-unreadable`. Today the skill does not
    say what to do then (design decision 10).
- **What stays:** the glossary preflight and the import of a glossary
  checkpoint keep their reference (D2). The choice of a stacked story's
  base stays with *Stack the story* until #444 (D2). A story run's child
  runs no `lets go enter` (D3).

## Capabilities

### New Capabilities

- `go-enter`: the `lets go enter` command: its options, the branch
  lookup, the claim, the branch and the worktree, the fast-forward, the
  schema, the undo, the results with their messages, the errors and
  the exit codes.

### Modified Capabilities

- `lets-go`: *Enter the branch* runs `lets go enter` in place of
  *Claim* and *The story's worktree*, and acts on its result. The
  command looks for the branch again, so *Check the issue* is no longer
  the only part that looks. A failed `lets sync` in a new worktree, and
  a diverged branch in one, undo what the command made. The
  requirements that name *Claim* or *The story's worktree* name the
  command, or *Enter the branch*, in their place.

## Impact

- **Code:** new `lets/src/go/enter.ts`; `lets/src/main.ts` adds the
  subcommand and its help. The command claims and releases through the
  backlog policy in process, as `lets go request` reads the backlog, and
  runs `lets sync` in process with the worktree as its working folder.
- **Skill:** `skills/lets-go/SKILL.md` (*The run at a glance*,
  *Placeholders*, *Check the issue*, *Enter the branch*, *Claim*, *The
  story's worktree*), and the links in `references/epic-run.md`,
  `references/story-run.md`, `references/shape.md`,
  `references/glossary-handoff.md`, `references/records.md` and
  `references/subagent.md`.
- **Specs:** `openspec/specs/go-enter/spec.md` is new;
  `openspec/specs/lets-go/spec.md` changes.
- **Glossary:** *Procedure* in `openspec/glossary.md`, and its copy in
  `references/terms.md`, gives *Claim* as its example. *Claim* leaves
  the skill, so the example becomes *Glossary preflight*, which *Enter
  the branch* runs. The term's meaning does not change.
- **Tests:** new `tests/go/enter.test.ts`, black-box, in a temporary Git
  repository with a bare `origin` and a stand-in `gh`. The contract tests
  in `tests/contracts/` that read *Enter the branch* or *Claim* change
  with them.
- **Later stories:** #443 can move *Route* into code, and then the
  route's schema need not be an option. #444 can move the choice of a
  stacked story's base into the command. #400 gets one place fewer to
  quote keys.
