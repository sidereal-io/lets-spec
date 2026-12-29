# go-enter Specification

## Purpose
Says how `lets go enter` claims a `lets-go` run's issue and enters the change's branch, or an epic run story's worktree, in one call: the branch lookup, the claim, the branch, the worktree, the fast-forward, the schema, the undo after a failure, and one JSON object that a test can check.

## Requirements

### Requirement: lets go enter prints one object that says how the run entered the branch
`lets go enter <i>` SHALL take the issue's key as its one argument, and these options:

- `--name <name>`: the change's name, which is also its branch. It is required, and SHALL be lower-case kebab-case;
- `--schema <schema>`: the schema that *Route* picked. It is required;
- `--start <commit>`: the start that `lets go request` printed, as a full commit hash of 40 hexadecimal digits;
- `--base <ref>`: for a stacked story, the ref to create the branch from, such as `origin/epic-run-skeleton`;
- `--worktree`: enter the branch in the story's own worktree, for an epic run.

It SHALL print one JSON line on stdout and exit 0 whenever it can say how the run entered the branch, a stop included. The line SHALL be an object with exactly these seven keys, in this order:

- `created`: `true` when this call created the branch and the branch remains, `false` when the branch existed before the call, or `null` when the command stopped before it entered a branch or its undo deleted the branch it created;
- `claim`: the claim token, when this call claimed the issue and the claim remains, else `null`;
- `path`: with `--worktree`, the absolute path of the story's worktree when a worktree that has `<name>` checked out exists when the command ends: on success, on a stop with a reused worktree, on `worktree-changed`, or when the undo could not remove a worktree it added. Else `null`;
- `schema`: the change's schema, or `null` on a stop;
- `assignees`: for the stop `taken`, the logins that have the issue, else `null`;
- `remains`: what this call made and could not undo, as a list of `{"what":<what>,"cleanup":<command>}`, in the order the undo ran; `[]` when nothing remains;
- `stop`: `{"reason":<reason>,"message":<message>}` when the run cannot go on, else `null`. `message` is the text that the user sees.

#### Scenario: A new branch on the default branch
- **WHEN** the current branch is `main`, the default branch, no branch `lets-go-chore` exists here or on `origin`, #149 has no assignee, and the user runs `lets go enter 149 --name lets-go-chore --schema lets-minimal`
- **THEN** it exits 0, stdout is one line, and the line parses as an object whose keys are `created`, `claim`, `path`, `schema`, `assignees`, `remains` and `stop`, in that order, with `"created":true`, `claim` the token that the claim posted, `"path":null`, `"schema":"lets-minimal"`, `"assignees":null`, `"remains":[]` and `"stop":null`

#### Scenario: A name that is not kebab-case
- **WHEN** the user runs `lets go enter 149 --name Lets_Go --schema lets-minimal`
- **THEN** it exits 2, stdout is empty, stderr starts `lets go: `, and no branch is created and nothing is claimed

#### Scenario: A base that is an option
- **WHEN** the user runs `lets go enter 149 --name lets-go-chore --schema lets-minimal --base --orphan`
- **THEN** it exits 2, stdout is empty, stderr starts `lets go: `, and no branch is created and nothing is claimed

### Requirement: The command looks for the change's branch just before it acts
The command SHALL look for the branch `<name>` itself, here with `git branch --list <name>` and on `origin` with `git ls-remote --heads origin refs/heads/<name>`, before it claims, creates or switches anything. It SHALL take no branch fact from its caller. When neither has the branch, it SHALL claim the issue and create the branch. When either has it, it SHALL claim nothing and enter the branch that exists.

#### Scenario: A branch that appeared after lets go request
- **WHEN** `lets go request` printed `"change-branch":{"here":false,"origin":false}` for #149, someone then pushed `lets-go-chore` to `origin`, and the user runs `lets go enter 149 --name lets-go-chore --schema lets-minimal`
- **THEN** it claims nothing, the stand-in `gh` gets no assignee or comment write, the checkout is on `lets-go-chore` at the commit of `origin/lets-go-chore`, and the line has `"created":false` and `"claim":null`

### Requirement: With no branch, the command claims the issue and creates the branch from the run's base
When the branch does not exist, the command SHALL claim the issue as `lets backlog claim <i>` does, with the same arbitration between two sessions. The base of the new branch is the first of these that is given: `--base`, `--start`, the default branch as `gh repo view` names it. The command SHALL run `gh repo view` before the claim, and only when the branch does not exist and neither `--base` nor `--start` is given. On `result: claimed` it SHALL create the branch `<name>` with no upstream, from that base. Without `--worktree` it SHALL run `git switch --no-track -c <name> <base>`, so that the checkout is on the new branch, and the branch that the checkout was on stays at its commit. With `--worktree` it SHALL run `git worktree add --no-track -b <name> <path> <base>`, where `<path>` is `.workspace/lets-go/worktrees/<name>` under the repository's top folder, and the checkout stays where it is.

#### Scenario: A new branch from the start commit
- **WHEN** the checkout is on `t3/d0dcada9` at commit `C`, and the user runs `lets go enter 308 --name step-strategy --schema lets-standard --start <C>`, with the full commit of `C`
- **THEN** `git branch --show-current` prints `step-strategy`, `step-strategy` is at `C`, `git rev-parse --abbrev-ref step-strategy@{upstream}` fails, and `t3/d0dcada9` is still at `C`

#### Scenario: A stacked story's worktree
- **WHEN** the checkout is on `main`, `origin/epic-run-skeleton` exists, and the user runs `lets go enter 280 --name epic-run-stacks --schema lets-standard --base origin/epic-run-skeleton --worktree`
- **THEN** the worktree `.workspace/lets-go/worktrees/epic-run-stacks` exists with `epic-run-stacks` checked out at the commit of `origin/epic-run-skeleton`, the branch has no upstream, `git branch --show-current` in the checkout still prints `main`, and `path` is the worktree's absolute path

### Requirement: A lost claim is a stop that creates nothing
When the claim prints `result: taken`, the command SHALL stop with `taken`, put the claim's `assignees` in `assignees`, and create no branch and no worktree. Its message SHALL be `<label> is assigned to <logins>, so another session has it.`, where `<label>` is the issue's label and `<logins>` the assignees joined with `, `. The command SHALL not decide what the run does next.

#### Scenario: Someone has the issue
- **WHEN** #149 is assigned to `octocat`, and the user runs `lets go enter 149 --name lets-go-chore --schema lets-minimal`
- **THEN** it exits 0, the line has `"assignees":["octocat"]`, `"created":null`, `"claim":null` and the stop `taken` with the message `#149 is assigned to octocat, so another session has it.`, and no branch `lets-go-chore` exists

### Requirement: A failed claim write is a stop that says what may remain
When the claim prints `result: failed`, the command SHALL stop with `claim-failed`, create no branch, and release nothing. `claim` SHALL be the claim's `claim` field when it has one, else `null`. The message SHALL name the write that failed and its message, then say what the issue may be left holding, by the claim's `write` field:

- `write: assign`: you as an assignee; no claim token exists;
- `write: claim`: you as an assignee, and possibly a claim comment;
- `write: delete-claim`: claim comments, and you as an assignee. After a release, check that no claim comment remains and that the issue no longer lists you as an assignee;
- `write: unassign`: you as an assignee, and possibly the In Progress Status; fix both by hand;
- `write: status`: the Status, and possibly you as an assignee and the claim comment. With no comment left, reset the Status by hand.

The message SHALL then ask the user to inspect the issue, and, when `claim` is not `null`, say that `lets backlog release <i> --claim <claim>` releases the claim comment.

#### Scenario: The Status write fails
- **WHEN** the claim of #149 prints `"result": "failed"`, `"write": "status"`, `"message": "field not found"` and a `claim` token `T`
- **THEN** the line has `"claim":"T"` and the stop `claim-failed`, whose message holds `status`, `field not found`, `inspect #149` and `lets backlog release 149 --claim T`, and no branch exists

### Requirement: With a branch that exists, the command enters it and brings it up to date
When the branch exists here or on `origin`, the command SHALL enter it:

- Without `--worktree`, when the checkout is not on `<name>`, it SHALL run `git fetch origin <name>` when `origin` has the branch, then `git switch <name>`.
- With `--worktree`, it SHALL look for a worktree that has `refs/heads/<name>` checked out, in `git worktree list --porcelain`. When there is one, it SHALL check it with `git -C <path> status --porcelain --untracked-files=all -- . ':(exclude).workspace'`. When that prints nothing, it SHALL use that worktree and add none. When that prints a line, it SHALL stop with `worktree-changed` and the message `its worktree at <path> has changes that are not committed`, before any write, and leave the worktree as it is. When there is no such worktree, it SHALL fetch the branch when `origin` has it, then run `git worktree add <path> <name>`.

Then, when `origin` has the branch, it SHALL bring the branch up to date in the checkout or the worktree, with one fetch in the call: a branch behind `origin/<name>` SHALL be fast-forwarded with `git merge --ff-only origin/<name>`, and a branch ahead of it, or equal to it, stays as it is. A branch that has diverged from `origin/<name>` SHALL be the stop `diverged`, with the message `The branch <name> and origin/<name> have diverged.`

#### Scenario: A stale local branch
- **WHEN** the local branch `lets-go-chore` is two commits behind `origin/lets-go-chore`, has no commit of its own, and the checkout is on `main`
- **THEN** after `lets go enter 149 --name lets-go-chore --schema lets-minimal`, the checkout is on `lets-go-chore` at the commit of `origin/lets-go-chore`, and the line has `"created":false` and `"stop":null`

#### Scenario: A diverged branch
- **WHEN** the local branch `lets-go-chore` and `origin/lets-go-chore` each have a commit that the other does not have
- **THEN** the line has the stop `diverged` with the message `The branch lets-go-chore and origin/lets-go-chore have diverged.`, and the local branch is at the commit it was at before

#### Scenario: A clean worktree is reused
- **WHEN** `git worktree list --porcelain` shows `refs/heads/epic-run-failures` checked out at `/repo/.workspace/lets-go/worktrees/epic-run-failures` with no changes outside `.workspace/`, and the user runs `lets go enter 281 --name epic-run-failures --schema lets-standard --worktree`
- **THEN** it runs no `git worktree add`, and `path` is `/repo/.workspace/lets-go/worktrees/epic-run-failures`

#### Scenario: A worktree with changes
- **WHEN** that worktree holds a modified `skills/lets-go/SKILL.md`
- **THEN** the line has the stop `worktree-changed` with the message `its worktree at /repo/.workspace/lets-go/worktrees/epic-run-failures has changes that are not committed`, and the modified file is still there

### Requirement: A worktree is prepared with lets sync when git ignores the lets-spec skills
With `--worktree`, after the command has added or reused the worktree, it SHALL run `git check-ignore -q .agents/skills/lets-go` in the checkout it was started in. When that exits 0, it SHALL run `lets sync` with the worktree as its working folder and the command's own environment. On any other exit it SHALL run no `lets sync`. It SHALL prepare nothing else in the worktree. When `lets sync` fails, the command SHALL stop with `sync-failed` and the message `lets sync failed in its worktree: ` followed by its error, on one line. An error that `lets sync` throws, in place of a non-zero exit, SHALL be a failure of `lets sync` too, so the undo runs.

#### Scenario: Ignored skills
- **WHEN** the checkout ignores `.agents/skills/lets-go`, and the user runs `lets go enter 279 --name epic-run-skeleton --schema lets-standard --worktree`
- **THEN** `.workspace/lets-go/worktrees/epic-run-skeleton/.agents/skills/lets-go/SKILL.md` exists afterwards

#### Scenario: Committed skills
- **WHEN** git tracks `.agents/skills/lets-go` in the checkout
- **THEN** the command runs no `lets sync` in the worktree, and the worktree holds only what Git tracks

### Requirement: The schema comes from the change, then the archived change, then the route
After it has entered the branch, the command SHALL set `schema` from the `schema:` line of the first of these files that exists, read in the checkout, or in the worktree with `--worktree`:

- `openspec/changes/<name>/.openspec.yaml`;
- `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`, in the folder whose whole name is a date and `<name>`.

When neither exists, `schema` SHALL be the value of `--schema`. When the first file that exists cannot be read, or has no `schema:` line, the command SHALL stop with `schema-unreadable`, and its message SHALL name the file.

#### Scenario: A started change keeps its schema
- **WHEN** `origin/lets-go-chore` holds `openspec/changes/lets-go-chore/.openspec.yaml` with `schema: lets-minimal`, and the user runs `lets go enter 149 --name lets-go-chore --schema lets-standard`
- **THEN** the line has `"schema":"lets-minimal"`

#### Scenario: An archived change keeps its schema
- **WHEN** the branch holds no `openspec/changes/lets-go-chore/` and holds `openspec/changes/archive/2026-12-01-lets-go-chore/.openspec.yaml` with `schema: lets-minimal`, and `--schema` is `lets-standard`
- **THEN** the line has `"schema":"lets-minimal"`

#### Scenario: A new change takes the route's schema
- **WHEN** the command creates the branch, and neither file exists
- **THEN** the line has the `schema` that `--schema` gave

### Requirement: A failure after a write undoes only what this call made
When a step fails after the command has written something, it SHALL undo what this call made, in reverse order, and then stop:

- a worktree it added, with `git worktree remove --force <path>`;
- a branch it created from the base, with `git branch -D <name>`. When the checkout is on `<name>`, the command SHALL first switch it back to where it started: with `git switch <branch>` to the branch it started on, or, on a detached HEAD, with `git switch --detach <commit>` to the commit it started on, which it records before its first write;
- the claim it made, with the release that `lets backlog release <i> --claim <claim>` makes.

It SHALL never remove a worktree it reused, and never delete a branch that existed before the call or that exists on `origin`. When an undo fails, `remains` SHALL list each thing that remains, with the command that cleans it up: `git worktree remove --force <path>`, `git branch -D <name>` or `lets backlog release <i> --claim <claim>`. The message SHALL end with one sentence for each entry, naming it and its command. When the release prints `result: failed`, the message SHALL also hold the release's `write` field and its `message` field, and say that the issue may still list you as an assignee or hold its In Progress Status. When the release fails with an error, such as a failed read of the claim comments, the command SHALL treat the claim as not released: `remains` holds the entry for the claim, the message holds the error's message, and the undo goes on. When the release prints `result: not-found`, the message SHALL ask the user to inspect the issue before a retry, and `remains` SHALL hold no entry for the claim. `claim` SHALL be the claim token while an entry for the claim remains, else `null`. The command SHALL redact every secret setting of the backlog from each message it prints, as `lets backlog` redacts the message of a failed result. The stops after a write SHALL be:

- `branch-failed`: creating the branch, or the branch and its worktree together, failed. Its message SHALL start with Git's error;
- `git-failed`: a fetch, a switch, a `git worktree add` of an existing branch, or a fast-forward failed for a reason other than a divergence. Its message SHALL be Git's error, on one line;
- `diverged`, `sync-failed` and `schema-unreadable`, as their requirements say.

#### Scenario: A local branch made after the lookup
- **WHEN** the command has claimed #149, and `git switch --no-track -c lets-go-chore main` fails because a local branch `lets-go-chore` appeared
- **THEN** it releases the claim, the stand-in `gh` shows #149 with no assignee and its Status back at Todo, the line has the stop `branch-failed` whose message starts with Git's error, `"claim":null` and `"remains":[]`, and the branch `lets-go-chore` that appeared is still there

#### Scenario: lets sync fails in a new worktree
- **WHEN** the command has claimed #279, created `epic-run-skeleton` and its worktree, and `lets sync` fails in the worktree with `no release folder`
- **THEN** the worktree is gone, the branch `epic-run-skeleton` is gone, the claim is released, and the line has the stop `sync-failed` with the message `lets sync failed in its worktree: no release folder` and `"remains":[]`

#### Scenario: The release fails after a branch failure
- **WHEN** creating the branch `lets-go-chore` fails, and the release prints `"result": "failed"` with `"write": "unassign"` and `"message": "HTTP 502"`
- **THEN** the line has the stop `branch-failed`, `claim` is the token, `remains` is `[{"what":"the claim of #149","cleanup":"lets backlog release 149 --claim <claim>"}]` with the token in place of `<claim>`, and the message holds Git's error, `unassign`, `HTTP 502` and `lets backlog release 149 --claim`

#### Scenario: The release fails with an error
- **WHEN** creating the branch `lets-go-chore` fails, and the release's read of the claim comments fails with `HTTP 503`
- **THEN** the line has the stop `branch-failed`, `claim` is the token, `remains` holds the entry for the claim of #149, and the message holds Git's error and `HTTP 503`

#### Scenario: A branch made on a detached HEAD is deleted
- **WHEN** the checkout is on a detached HEAD at commit `C`, the command has claimed #308 and created `step-strategy` from `--start <C>`, and the schema read stops with `schema-unreadable`
- **THEN** the checkout is on a detached HEAD at `C`, no branch `step-strategy` exists, the claim is released, and the line has `"created":null` and `"remains":[]`

#### Scenario: A reused worktree is never removed
- **WHEN** the command reused the clean worktree of `epic-run-failures`, and the fast-forward in it finds the branch has diverged
- **THEN** the worktree is still there, the branch is at the commit it was at before, and the line has the stop `diverged`, `"remains":[]`, `"created":false` and the worktree's absolute path as `path`

### Requirement: A backlog error, a failed read or a bad argument stops the command
When the backlog cannot answer the claim, or before it, the command SHALL print the object that `lets backlog claim <i>` would print, `{ error, message }` with any other field the error carries, such as `claim` when the claim had written something, on stdout, and exit 1, with every secret setting redacted. It SHALL then create no branch and no worktree. It SHALL exit 4, with stdout empty and one line on stderr that starts `lets go: ` and names the command that failed and its error, when a read before any write fails: `git` or `gh` cannot start, the current folder is not in a Git repository, `gh repo view` fails, `git branch --list`, `git ls-remote`, `git worktree list` or `git status` fails. It SHALL exit 2, with stdout empty and one line on stderr that starts `lets go: `, for a usage error: no key, an empty key or more than one argument, a missing or bad `--name`, a missing or empty `--schema`, a bad `--start`, or a `--base` that is empty or starts with `-`. On exit 2 and exit 4 it SHALL write nothing.

#### Scenario: No Project
- **WHEN** no Project is linked to the repository, and the user runs `lets go enter 149 --name lets-go-chore --schema lets-minimal`
- **THEN** it exits 1, stdout is the `error: no-backlog` object that `lets backlog claim 149` prints, and no branch exists

#### Scenario: ls-remote fails
- **WHEN** `git ls-remote --heads origin refs/heads/lets-go-chore` fails with `fatal: unable to access`
- **THEN** it exits 4, stdout is empty, stderr starts `lets go: ` and holds `unable to access`, and the stand-in `gh` got no write

### Requirement: The help says what each key and each stop holds
`lets go --help` SHALL name `enter`. `lets go enter --help` SHALL name the seven keys; the options `--name`, `--schema`, `--start`, `--base` and `--worktree`; the stop reasons `worktree-changed`, `taken`, `claim-failed`, `branch-failed`, `git-failed`, `diverged`, `sync-failed` and `schema-unreadable`; what the command undoes after a failure; and the exit codes 0, 1, 2 and 4. It SHALL say that an assigned issue gives `taken` before any write, that two sessions that claim at once normally give one winner and one `taken`, and that the claim comment's format and read-lag risk are in the issue comments reference.

#### Scenario: The command's help
- **WHEN** the user runs `lets go enter --help`
- **THEN** the output names `created`, `claim`, `path`, `schema`, `assignees`, `remains`, `stop`, `--name`, `--schema`, `--start`, `--base`, `--worktree`, each of the eight stop reasons, and the exit codes `0`, `1`, `2` and `4`
