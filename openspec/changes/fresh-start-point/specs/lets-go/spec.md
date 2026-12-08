## MODIFIED Requirements

### Requirement: A run in a checkout at the default branch acts as on the default branch
A run that starts in a checkout at the default branch SHALL act as a run on the default branch does, wherever these requirements say what a run does on the default branch or that something needs the default branch: the entry table, the shape step, the `epic` case of *Check the issue*, *Enter the branch*, *Claim* and the epic run. On the default branch itself, `lets-go` SHALL create each change's branch and each story's worktree from `<default>`. In a checkout at the default branch on a branch of its own, it SHALL create each of them from the commit that check 3 of *Read the settings* verified: the commit that `git rev-parse` printed for both HEAD and `origin/<default>`. It SHALL keep that commit for the whole run, so a later fetch that moves `origin/<default>` does not change where a new branch starts, and it SHALL give the new branch no upstream, so a plain `git push` never targets the default branch. There, *Glossary preflight*'s proposed base SHALL be that same commit. Uncommitted edits to the discovery maps SHALL then move to the new branch unchanged, even when the local `<default>` branch is behind `origin/<default>`. A stacked story SHALL start from `origin/<blocker-branch>`, wherever the run started, as *An epic run stacks a story on its met blocker* says. Outside an epic run, the run SHALL switch its checkout to the change's branch, as on the default branch, and leave the branch it started on as it was. A run on any other branch SHALL act as it does on a change's branch.

#### Scenario: A story from a T3 Code worktree
- **WHEN** the user runs `lets-go 308` in a checkout at the default branch on `t3/d0dcada9`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** *Claim* claims #308 and creates `step-strategy` off the commit that HEAD and `origin/main` shared when check 3 ran, the run goes on with `git branch --show-current` printing `step-strategy`, `git rev-parse --abbrev-ref step-strategy@{upstream}` fails because the branch has no upstream, and `t3/d0dcada9` still points at the commit it started on

#### Scenario: A story from a T3 Code worktree whose local default branch is behind
- **WHEN** the user runs `lets-go` with an idea in a checkout at the default branch on `t3/d0dcada9`, local `main` is at commit `C1`, HEAD and `origin/main` are at `C2`, the commits `C1..C2` changed `openspec/discovery.md`, and the shape step's discovery left that file edited and turned the idea into the one story #362, titled `fresh-start-point — ...`
- **THEN** *Claim* runs `git switch --no-track -c fresh-start-point <C2>`, with the full commit of `C2`, and it succeeds; the map commit `docs: the discovery map from #362` on `fresh-start-point` holds the discovery's edits and none of the `C1..C2` changes; and that commit's parent is `C2`

#### Scenario: A story on the default branch itself
- **WHEN** the user runs `lets-go 308` on `main`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** *Claim* runs `git switch -c step-strategy main`, as before this change

#### Scenario: An epic from a T3 Code worktree
- **WHEN** the user runs `lets-go #278` in a checkout at the default branch on `t3/d0dcada9`, and #278's Kind is Epic with open sub-issues
- **THEN** `lets-go` starts an epic run on #278, and does not say that an epic run needs the default branch

#### Scenario: Nothing from a T3 Code worktree
- **WHEN** the user runs `lets-go` with nothing in a checkout at the default branch on `t3/d0dcada9`, and `next` picks #149
- **THEN** `lets-go` prints `Picked #149: lets-go-chore — ..., the next ready issue.` and goes to *Check the issue* with #149

#### Scenario: An epic on a change's branch
- **WHEN** the user runs `lets-go #278` on `lets-go-chore`, a branch the open issue #149's title starts with
- **THEN** the checkout is not at the default branch, and `lets-go` says that the issue and the branch do not match, starts no epic run and claims nothing

### Requirement: An epic run gives each story run a worktree of its own
In an epic run, every story run SHALL work in a git worktree of its own, even in a wave of one story. The epic run's own checkout SHALL stay where it is for the whole epic run: on the branch and at the commit it started on, whether that is the default branch or another branch of a checkout at the default branch. `<path>` is the story's worktree: `.workspace/lets-go/worktrees/<name>` in the epic run's checkout for a worktree the epic run creates, or the path `git worktree list --porcelain` prints for one it reuses, as *An epic run reuses a story's clean worktree* says.

Where *Enter the branch* checks the story's branch out, the epic run SHALL create the worktree instead:

- **A story with no branch:** *Claim* SHALL create the branch and its worktree together, off the default branch. When the epic run started on the default branch itself, it SHALL run `git worktree add -b <name> .workspace/lets-go/worktrees/<name> <default>`. When it started in a checkout at the default branch on a branch of its own, it SHALL create them off the commit that check 3 of *Read the settings* verified, with no upstream, with `git worktree add --no-track -b <name> .workspace/lets-go/worktrees/<name> <start>`, where `<start>` is that commit. It SHALL use that same commit for every story it creates this way, in every wave. For a stacked story it SHALL create them off the blocker's branch, with no upstream, with `git worktree add --no-track -b <name> .workspace/lets-go/worktrees/<name> origin/<blocker-branch>`. When the command fails, *Claim* SHALL release the claim and return `branch-failed`, as it does when creating a branch fails.
- **A story whose branch exists, here or on `origin`, and is checked out in no worktree:** the epic run SHALL run `git fetch origin <name>` when `origin` has it, then `git worktree add .workspace/lets-go/worktrees/<name> <name>`. When the command fails, the story's run SHALL stop with `stopped: ` followed by Git's error.

When git ignores the project's lets-spec skills, as `git check-ignore -q .agents/skills/lets-go` says in the epic run's checkout, the epic run SHALL then run `lets sync` with `<path>` as its working directory, so the child finds the `lets-go` skill and the lets schemas. It SHALL prepare nothing else in the worktree. When `lets sync` exits non-zero, the story's run SHALL stop with `stopped: lets sync failed in its worktree: ` followed by its error.

From then on, every command of the story that reads or writes its branch SHALL run in `<path>`: the fetch and fast-forward of *Enter the branch*, *Import the glossary checkpoint*, the schema read, the child session, and the walk in this session when no child session can start.

#### Scenario: A new story's worktree
- **WHEN** an epic run on #278 claims #279, which has no branch and no open blocker, on a repository whose default branch is `main`
- **THEN** *Claim* runs `git worktree add -b epic-run-skeleton .workspace/lets-go/worktrees/epic-run-skeleton main`, and `git branch --show-current` in the epic run's checkout still prints `main`

#### Scenario: A new story's worktree from a T3 Code worktree
- **WHEN** an epic run on #278 starts in a checkout at the default branch on `t3/d0dcada9`, on a repository whose default branch is `main`, and claims #279, which has no branch and no open blocker
- **THEN** *Claim* runs `git worktree add --no-track -b epic-run-skeleton .workspace/lets-go/worktrees/epic-run-skeleton <C>`, where `<C>` is the full commit that HEAD and `origin/main` shared when check 3 ran, and `git branch --show-current` in the epic run's checkout still prints `t3/d0dcada9`

#### Scenario: A new story's worktree when the local default branch is behind
- **WHEN** an epic run on #278 starts in a checkout at the default branch on `t3/d0dcada9`, local `main` is at commit `C1`, HEAD and `origin/main` are at `C2`, the commits `C1..C2` changed `openspec/discovery.md`, the shape step's discovery left that file edited, and the epic run claims #279 first
- **THEN** *Claim* creates `.workspace/lets-go/worktrees/epic-run-skeleton` at `C2`, and the map commit `docs: the discovery map from #278` in that worktree holds the discovery's edits and none of the `C1..C2` changes

#### Scenario: A later wave after `origin/main` moved
- **WHEN** an epic run that started in a checkout at the default branch on `t3/d0dcada9`, with HEAD and `origin/main` at `C2`, claims #281 in its second wave after a fetch moved `origin/main` to `C3`, and #281 has no branch and is not stacked
- **THEN** *Claim* creates #281's branch and worktree at `C2`, not at `C3`

#### Scenario: A stacked story's worktree
- **WHEN** the epic run claims #280, stacked on #279, whose branch is `epic-run-skeleton`
- **THEN** *Claim* runs `git worktree add --no-track -b epic-run-stacks .workspace/lets-go/worktrees/epic-run-stacks origin/epic-run-skeleton`

#### Scenario: Ignored skills
- **WHEN** the epic run's checkout ignores `.agents/skills/lets-go`, and the epic run creates the worktree for #279
- **THEN** it runs `lets sync` in `.workspace/lets-go/worktrees/epic-run-skeleton` before the story's child session starts

#### Scenario: Committed skills
- **WHEN** git tracks `.agents/skills/lets-go` in the epic run's checkout
- **THEN** the epic run runs no `lets sync` in the story's worktree

#### Scenario: A worktree that cannot be created
- **WHEN** `git worktree add` fails for #280, whose branch exists, with the error `fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists`
- **THEN** #280's line is `#280 epic-run-stacks: stopped: fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists`, and the epic run goes on with the other stories
