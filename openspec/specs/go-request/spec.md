# go-request Specification

## Purpose
Says how `lets go request` reads where a `lets-go` run starts: the checkout, what the request names, the issue with its blockers, the change's branch and pull request, or the ready candidates, and why the run cannot continue, as one JSON object that a test can check.

## Requirements

### Requirement: lets go request prints one object that says where the run starts
`lets go request` SHALL take at most one argument, the rest of the request after the question mode word is taken off, after `--`. It SHALL print one JSON line on stdout and exit 0 whenever it can say where the run starts, a stop included. The line SHALL be an object with exactly these twelve keys, in this order:

- `default`: the repository's default branch, as `gh repo view` names it;
- `branch`: the current branch, as `git branch --show-current` prints it, or `null` on a detached HEAD;
- `at-default`: `true` when the checkout is a checkout at the default branch, else `false`;
- `start`: the full commit that HEAD and `origin/<default>` shared, for a checkout at the default branch on a branch of its own, else `null`;
- `request`: `issue`, `idea` or `next`;
- `issue`: the object that `lets backlog item <i>` prints for the run's issue, or `null`;
- `name`: the change's name, or `null`;
- `blockers`: the entries of the issue's `blockedBy` whose `state` is `OPEN`, in the same order, or `null` when `issue` is `null`;
- `change-branch`: `{"here":<bool>,"origin":<bool>}`, whether the change's branch exists in this repository and on `origin`, or `null`;
- `pull-request`: `{"number":<n>,"url":<url>,"state":<state>}` for the change's pull request, or `null`;
- `candidates`: the ready issues, for `next`, or `null`;
- `stop`: `{"reason":<reason>,"message":<message>}` when the run cannot continue, else `null`.

When the command stops, each key it did not reach SHALL be `null`. The command SHALL change no file, no branch and nothing on the backlog or the pull request. Its one write SHALL be the fetch of `origin/<default>` that the checkout decision makes.

#### Scenario: An issue on the default branch
- **WHEN** the current branch is `main`, the default branch, and the user runs `lets go request -- 149` for #149, titled `lets-go-chore — lets-go runs a chore`, which has no blocker, no branch and no pull request
- **THEN** it exits 0, stdout is one line, and the line parses as an object whose keys are `default`, `branch`, `at-default`, `start`, `request`, `issue`, `name`, `blockers`, `change-branch`, `pull-request`, `candidates` and `stop`, in that order, with `"default":"main"`, `"branch":"main"`, `"at-default":true`, `"start":null`, `"request":"issue"`, `"name":"lets-go-chore"`, `"blockers":[]`, `"change-branch":{"here":false,"origin":false}`, `"pull-request":null`, `"candidates":null` and `"stop":null`, and `issue` is what `lets backlog item 149` prints

#### Scenario: The command writes nothing
- **WHEN** `lets go request -- 149` runs in a checkout with a clean tree
- **THEN** `git status --porcelain` prints nothing afterwards, HEAD is the same commit, the local branches are the same, and the stand-in `gh` was called with no `issue edit`, `pr edit`, `api` mutation or `project item-edit`

### Requirement: The rest of the request is an issue, an idea or nothing
The command SHALL read its argument, with the white space at each end taken off, as one of three things:

- **Nothing:** no argument, or one that holds only white space. `request` SHALL be `next`.
- **An issue:** one word that the backlog provider parses as one of its item keys, as `lets backlog key` does. `request` SHALL be `issue`, and the key that the provider parses SHALL be the run's issue.
- **An idea:** anything else, such as one word that is not a key, or several words. `request` SHALL be `idea`.

The command SHALL select the backlog provider only when it needs it: for one word, for `next`, for an issue, and for the first check of the checkout decision. Several words in a checkout whose current branch is the default branch SHALL need no backlog provider. One word SHALL need only the provider's key parser, as `lets backlog key` does: a word that is not a key SHALL resolve no setting and run no backend command.

#### Scenario: A number with a hash
- **WHEN** the user runs `lets go request -- '#149'` on `main` with the GitHub backlog provider
- **THEN** `request` is `issue`, and `issue` is the item whose key is `149`

#### Scenario: One word that is not a key
- **WHEN** the user runs `lets go request -- refactor` on `main`
- **THEN** it exits 0, `request` is `idea`, `issue` is `null`, `stop` is `null`, and the stand-in `gh` was not asked for an item

#### Scenario: One word that is not a key, with no Project
- **WHEN** no Project is linked to the repository, and the user runs `lets go request -- refactor` on `main` with the GitHub backlog provider
- **THEN** it exits 0, `request` is `idea`, and the stand-in `gh` was not called with `api graphql`

#### Scenario: One word with an apostrophe
- **WHEN** the user runs `lets go request -- "can't"` on `main`
- **THEN** `request` is `idea`, and `stop` is `null`

#### Scenario: Several words
- **WHEN** the user runs `lets go request -- 'add a --quiet flag to lets sync'` on `main`, and the lets config names a backlog provider that does not exist
- **THEN** it exits 0, and `request` is `idea`

#### Scenario: Nothing
- **WHEN** the user runs `lets go request` with no argument on `main`
- **THEN** `request` is `next`

#### Scenario: A key of another backlog provider
- **WHEN** the lets config selects a backlog provider plugin whose keys look like `PROJ-12`, and the user runs `lets go request -- PROJ-12` on `main`
- **THEN** `request` is `issue`, and `issue` is the item whose key is `PROJ-12`

### Requirement: The command decides once whether the checkout is at the default branch
The command SHALL decide whether the checkout is a checkout at the default branch, as the glossary's *Checkout at the default branch* defines it, and print the answer in `at-default`. The first of these that matches SHALL win:

- **The current branch is the default branch:** `at-default` SHALL be `true` and `start` `null`. The command SHALL run none of the checks below, whatever changes the checkout holds.
- **The `--start <commit>` option is given:** an earlier `lets go request` of the same run decided that the checkout is at the default branch, and printed `<commit>` as `start`. `at-default` SHALL be `true`, and `start` SHALL be `<commit>`. The command SHALL run none of the checks below. A value that is not a full commit hash of 40 hexadecimal digits SHALL be a usage error.
- **Any other branch, or a detached HEAD:** the command SHALL run these three checks in order, and stop at the first that fails. `at-default` SHALL be `true` only when all three pass.
  1. No open issue's title starts with the branch's name and ` — `, by a search of the open issues' titles, as `lets backlog find <branch>` searches. A detached HEAD passes this check.
  2. `git status` lists no path outside `.workspace/`, staged, unstaged or untracked. Ignored files do not count.
  3. After `git fetch origin <default>`, HEAD is the commit of `origin/<default>`. That commit SHALL be `start`.

#### Scenario: A clean T3 Code worktree
- **WHEN** the current branch is `t3/d0dcada9`, no open issue's title starts with `t3/d0dcada9 — `, the checkout has no changes, and HEAD is the commit `C` of `origin/main` after `git fetch origin main`
- **THEN** `at-default` is `true`, and `start` is the full hash of `C`

#### Scenario: Changes only in the scratch folder
- **WHEN** the checkout on `t3/d0dcada9` holds the untracked file `.workspace/notes.md` and no other change, and HEAD is the commit of `origin/main`
- **THEN** `at-default` is `true`

#### Scenario: A change outside the scratch folder
- **WHEN** the checkout on `t3/d0dcada9` has an uncommitted edit to `openspec/discovery.md`, and HEAD is the commit of `origin/main`
- **THEN** `at-default` is `false`, `start` is `null`, and the command ran no `git fetch`

#### Scenario: A checkout behind origin
- **WHEN** the checkout on `t3/d0dcada9` has no changes, and HEAD is one commit behind `origin/main` after `git fetch origin main`
- **THEN** `at-default` is `false`, and `start` is `null`

#### Scenario: A change's branch
- **WHEN** the current branch is `lets-go-chore`, and the open issue #149's title starts with `lets-go-chore — `
- **THEN** `at-default` is `false`, and the command ran no `git status` and no `git fetch`

#### Scenario: The default branch with changes
- **WHEN** the current branch is `main`, the default branch, and `README.md` has an uncommitted edit
- **THEN** `at-default` is `true`, and the command searched no issue title and ran no `git fetch`

#### Scenario: A later call of the same run
- **WHEN** the current branch is `t3/d0dcada9`, `origin/main` has moved past HEAD since the first call, and the user runs `lets go request --start <C> -- 152`, where `<C>` is the full hash the first call printed as `start`
- **THEN** `at-default` is `true`, `start` is `<C>`, and the command searched no issue title and ran no `git fetch`

#### Scenario: A start that is not a full hash
- **WHEN** the user runs `lets go request --start HEAD -- 152`
- **THEN** it exits 2, stdout is empty, and stderr starts `lets go: ` and names `--start`

### Requirement: Outside the default branch, the request must name the change's issue
When `at-default` is `false`, the run's issue SHALL be one of the matches: the open issues whose title starts with the branch's name and ` — `. The command SHALL stop, with the `stop` reason and message below, when:

- `request` is `idea`: reason `idea-needs-default-branch`, message `An idea needs the default branch. Run lets-go with the idea in a checkout at the default branch.`
- `request` is `next`, and no issue matches: reason `no-change-issue`, message `No open issue's title starts with "<branch> — ". lets-go runs in a checkout at the default branch or on a change's branch, and needs the issue number on a change's branch.`
- `request` is `next`, and several issues match: reason `several-change-issues`, message `Several open issues' titles start with "<branch> — ": <labels>. lets-go needs the issue number.`, where `<labels>` are the matches' labels, joined with `, `.
- `request` is `issue`, and the issue is not one of the matches: reason `issue-branch-mismatch`, message `<label> and the branch <branch> do not match: the issue's title does not start with "<branch> — ".`

On a detached HEAD, `<branch>` SHALL read `HEAD` in each of these messages.

When `request` is `next` and exactly one issue matches, that issue SHALL be the run's issue, and `request` SHALL stay `next`.

#### Scenario: An idea on a change's branch
- **WHEN** the user runs `lets go request -- 'fix the typo in the README'` on `lets-go-chore`, a change's branch
- **THEN** it exits 0, `at-default` is `false`, `stop` is `{"reason":"idea-needs-default-branch","message":"An idea needs the default branch. Run lets-go with the idea in a checkout at the default branch."}`, and `issue` is `null`

#### Scenario: Nothing on a change's branch with one match
- **WHEN** the user runs `lets go request` on `lets-go-chore`, and #149 is the one open issue whose title starts with `lets-go-chore — `
- **THEN** `request` is `next`, `issue` is #149's item, `name` is `lets-go-chore`, and `stop` is `null`

#### Scenario: Two issues match the branch
- **WHEN** the user runs `lets go request` on `lets-go-chore`, and #149 and #150 both have titles that start with `lets-go-chore — `
- **THEN** `stop` is `{"reason":"several-change-issues","message":"Several open issues' titles start with \"lets-go-chore — \": #149, #150. lets-go needs the issue number."}`

#### Scenario: A branch that is no change's branch
- **WHEN** the user runs `lets go request` on `fix-typo`, no open issue's title starts with `fix-typo — `, and the checkout has an uncommitted edit
- **THEN** `stop`'s `reason` is `no-change-issue`, and its `message` starts `No open issue's title starts with "fix-typo — ".`

#### Scenario: The number does not match the branch
- **WHEN** the user runs `lets go request -- 149` on `step-strategy`, a change's branch, and #149's title does not start with `step-strategy — `
- **THEN** `stop` is `{"reason":"issue-branch-mismatch","message":"#149 and the branch step-strategy do not match: the issue's title does not start with \"step-strategy — \"."}`, and the command read no item

### Requirement: Nothing in a checkout at the default branch lists the ready candidates
When `at-default` is `true` and `request` is `next`, `candidates` SHALL be the list in the `issues` field that `lets backlog ready` prints, in the same order, and `issue` SHALL be `null`. The command SHALL read no item, no branch and no pull request then: `lets-go` checks each candidate itself, and runs the command again with the key it picks. The `--exclude <keys>` option SHALL leave those keys out, as `lets backlog ready --exclude` does. `--exclude` with an issue or an idea SHALL be a usage error.

#### Scenario: The ready list
- **WHEN** the user runs `lets go request` on `main`, and `lets backlog ready` would list #149 and then #152
- **THEN** `request` is `next`, `candidates` holds #149 and then #152 as `lets backlog ready` prints them, `issue` is `null`, and `stop` is `null`

#### Scenario: A lost claim left out
- **WHEN** the user runs `lets go request --exclude 149` on `main`, and #149 and #152 are ready
- **THEN** `candidates` holds #152 alone

#### Scenario: Nothing is ready
- **WHEN** the user runs `lets go request` on `main`, and no issue is ready
- **THEN** it exits 0, `candidates` is `[]`, and `stop` is `null`

#### Scenario: Exclude with an issue
- **WHEN** the user runs `lets go request --exclude 149 -- 152`
- **THEN** it exits 2, stdout is empty, and stderr starts `lets go: ` and names `--exclude`

### Requirement: The command reads the issue, its blockers and the change's branch
When the run has an issue, the command SHALL read it as `lets backlog item <i>` does, and print that object in `issue`. `name` SHALL be the part of its title before ` — ` when that part is lower-case kebab-case, else `null`. On a change's branch, it SHALL be the branch's name. `blockers` SHALL hold the issue's open blockers. When the issue's Kind is not `Epic` and `name` is not `null`, `change-branch` SHALL say whether a branch `<name>` exists in this repository and whether `origin` has `refs/heads/<name>`. On a change's branch, `here` SHALL be `true`. For an epic, or when `name` is `null`, `change-branch` and `pull-request` SHALL be `null`: an epic has no change's branch.

#### Scenario: A started change
- **WHEN** the user runs `lets go request -- 149` on `main`, and `origin` has the branch `lets-go-chore`, which this repository does not
- **THEN** `change-branch` is `{"here":false,"origin":true}`

#### Scenario: On the change's branch
- **WHEN** the user runs `lets go request` on `lets-go-chore`, the one match is #149, and `origin` has no branch `lets-go-chore`
- **THEN** `change-branch` is `{"here":true,"origin":false}`

#### Scenario: An open blocker
- **WHEN** #152 is blocked by #149, which is open, and by #150, which is closed, and `origin` has the branch `lets-go-story`, #152's change
- **THEN** `blockers` holds #149 alone, and `stop` is `null`

#### Scenario: An epic
- **WHEN** the user runs `lets go request -- 278` on `main`, and #278's Kind is `Epic`
- **THEN** `issue` is #278's item, `change-branch` is `null`, `pull-request` is `null`, and the command ran no `git ls-remote` and no `gh pr view`

#### Scenario: A title with no change's name
- **WHEN** #160's title is `Fix the README`, with no ` — `
- **THEN** `name` is `null`, `change-branch` is `null`, and `pull-request` is `null`

### Requirement: A merged or closed pull request stops the run before the claim
When `change-branch` is not `null`, the command SHALL read the change's pull request by the change's name, with `gh pr view <name>`, whether the branch still exists or not. `pull-request` SHALL hold its number, URL and state, or `null` when there is none. The command SHALL stop when the state is `MERGED` or `CLOSED`:

- `MERGED`: reason `merged`, message `The change <name> is merged, in <url>. The run is finished.`
- `CLOSED`, and the issue's body was last edited after the pull request closed: the story was shaped again. Reason `reshaped`, message `<label> was shaped again after its pull request <url> closed. Give the issue a new change name with the lets-shape skill: change the part of its title before " — ". Then run lets-go again.`
- `CLOSED` otherwise: reason `rejected`, message `The change <name> was rejected: its pull request <url> is closed. There is nothing to resume.`

The body's last edit SHALL be the issue's `lastEditedAt` as `lets backlog thread <i>` prints it, or its `createdAt` when `lastEditedAt` is `null`. It SHALL count only when it is later than the pull request's `closedAt`, with the two compared as points in time, whatever offset each timestamp is written in. When the backlog provider keeps no comments, so `lets backlog thread` returns `error: unsupported`, the reason SHALL be `rejected`. The command SHALL read the thread only for a closed pull request.

#### Scenario: A merged pull request
- **WHEN** the user runs `lets go request -- 202` on `main`, and `gh pr view lets-go-one-rule-once` prints `{"number":214,"url":"https://github.com/acme/app/pull/214","state":"MERGED","closedAt":"2026-12-01T10:00:00Z"}`
- **THEN** `pull-request` is `{"number":214,"url":"https://github.com/acme/app/pull/214","state":"MERGED"}`, and `stop` is `{"reason":"merged","message":"The change lets-go-one-rule-once is merged, in https://github.com/acme/app/pull/214. The run is finished."}`

#### Scenario: A rejected change whose branch was deleted
- **WHEN** the user runs `lets go request -- 149` on `main`, no branch `lets-go-chore` exists here or on `origin`, pull request #170 for `lets-go-chore` closed on 2026-12-10 without merging, and #149's body was last edited on 2026-12-01
- **THEN** `change-branch` is `{"here":false,"origin":false}`, `stop`'s `reason` is `rejected`, and its `message` is `The change lets-go-chore was rejected: its pull request https://github.com/acme/app/pull/170 is closed. There is nothing to resume.`

#### Scenario: A story shaped again after its pull request closed
- **WHEN** pull request #170 for `lets-go-chore` closed on 2026-12-10 without merging, and #149's body was last edited on 2026-12-12
- **THEN** `stop` is `{"reason":"reshaped","message":"#149 was shaped again after its pull request https://github.com/acme/app/pull/170 closed. Give the issue a new change name with the lets-shape skill: change the part of its title before \" — \". Then run lets-go again."}`

#### Scenario: An issue created after the pull request closed
- **WHEN** pull request #170 for `lets-go-chore` closed on 2026-12-10, and #188, a new issue whose title starts `lets-go-chore — `, was created on 2026-12-15 and never edited
- **THEN** `stop`'s `reason` is `reshaped`

#### Scenario: A backlog with no comments
- **WHEN** the change's pull request is `CLOSED`, and `lets backlog thread ACME-12` would return `error: unsupported`
- **THEN** `stop`'s `reason` is `rejected`

#### Scenario: An open pull request
- **WHEN** `gh pr view lets-go-chore` prints the state `OPEN`
- **THEN** `pull-request`'s `state` is `OPEN`, `stop` is `null`, and the command read no thread

### Requirement: An open blocker with no change's branch stops the run
When `blockers` is not empty, and `change-branch` is `null` or says that the branch exists neither here nor on `origin`, the command SHALL stop with reason `blocked` and message `Open issues block <label>: <labels>. Stack its branch on a blocker's branch by hand.`, where `<labels>` are the open blockers' labels, joined with `, `. A blocker in another repository SHALL show by its label, which names that repository. An epic, and an issue whose `name` is `null`, have no change's branch, so an open blocker stops them too. When the branch exists, here or on `origin`, the command SHALL not stop for a blocker: the user stacked the branch by hand. A merged or closed pull request SHALL stop the run first, as *A merged or closed pull request stops the run before the claim* says.

#### Scenario: A blocked story with no branch
- **WHEN** the user runs `lets go request -- 152` on `main`, #149 blocks #152 and is open, and no branch `lets-go-story` exists here or on `origin`
- **THEN** `stop` is `{"reason":"blocked","message":"Open issues block #152: #149. Stack its branch on a blocker's branch by hand."}`

#### Scenario: A blocked epic
- **WHEN** the user runs `lets go request -- 278` on `main`, #278's Kind is `Epic`, and #263 blocks #278 and is open
- **THEN** `change-branch` is `null`, `stop`'s `reason` is `blocked`, and its `message` starts `Open issues block #278: #263.`

#### Scenario: A blocked story on its own branch
- **WHEN** #149 blocks #152 and is open, and `origin` has the branch `lets-go-story`
- **THEN** `blockers` holds #149, and `stop` is `null`

#### Scenario: A blocker in another repository
- **WHEN** `acme/lib#7` blocks #152 and is open, and #152 has no branch
- **THEN** `stop`'s `message` is `Open issues block #152: acme/lib#7. Stack its branch on a blocker's branch by hand.`

### Requirement: A backlog error, a failed read or a bad argument stops the command
When the backlog cannot answer, the command SHALL print the object that the `lets backlog` command would print, `{ error, message }` with any other field the error carries, such as `projects` for `error: several-backlogs`, on stdout, and exit 1. Every secret setting SHALL stay redacted, as in `lets backlog`. It SHALL exit 4, with stdout empty and one line on stderr that starts `lets go: ` and names the command that failed and its error, when `git` or `gh` cannot start, the current folder is not in a Git repository, `gh repo view` fails, `git fetch origin <default>` fails, `git ls-remote` fails, `gh pr view` fails for a reason other than finding no pull request, or `gh pr view` prints something other than a pull request with a whole-number `number`, a string `url`, a string `state` and, for `MERGED` or `CLOSED`, a timestamp `closedAt`. It SHALL exit 2, with stdout empty and one line on stderr that starts `lets go: `, for a usage error: more than one argument, a bad `--start`, or `--exclude` with an issue or an idea.

#### Scenario: No Project
- **WHEN** no Project is linked to the repository, and the user runs `lets go request` on `fix-typo`
- **THEN** it exits 1, and stdout is the `error: no-backlog` object that `lets backlog find fix-typo` prints

#### Scenario: The fetch fails
- **WHEN** the clean checkout on `t3/d0dcada9` matches no issue, and `git fetch origin main` fails with `fatal: unable to access 'https://github.com/o/r.git/'`
- **THEN** it exits 4, stdout is empty, and stderr starts `lets go: ` and holds `unable to access`

#### Scenario: gh is not signed in
- **WHEN** the stand-in `gh` exits 1 for `repo view` with `gh auth login` on stderr
- **THEN** it exits 4, stdout is empty, and stderr starts `lets go: ` and holds `gh auth login`

#### Scenario: A closed pull request with no closing time
- **WHEN** `gh pr view lets-go-chore` prints `{"number":170,"url":"https://github.com/acme/app/pull/170","state":"CLOSED","closedAt":null}`
- **THEN** it exits 4, stdout is empty, and stderr starts `lets go: ` and names `gh pr view`

#### Scenario: Two arguments
- **WHEN** the user runs `lets go request -- 149 152`
- **THEN** it exits 2, and stdout is empty

### Requirement: The help says what each key holds
`lets go --help` SHALL name `request`. `lets go request --help` SHALL name the twelve keys; the options `--start` and `--exclude`; the values `issue`, `idea` and `next` of `request`; the eight stop reasons `idea-needs-default-branch`, `no-change-issue`, `several-change-issues`, `issue-branch-mismatch`, `merged`, `reshaped`, `rejected` and `blocked`; and the exit codes 0, 1, 2 and 4.

#### Scenario: The command's help
- **WHEN** the user runs `lets go request --help`
- **THEN** the output names `default`, `branch`, `at-default`, `start`, `request`, `issue`, `name`, `blockers`, `change-branch`, `pull-request`, `candidates`, `stop`, `--start`, `--exclude`, `idea`, `next`, each of the eight stop reasons, and the exit codes `0`, `1`, `2` and `4`
