## Purpose

Says how `lets go epic` keeps the record of a `lets-go` epic run: the epic's stories, each one's state, pull request and line, the waves, and the stories that can start now, as one JSON object that a test can check.

## ADDED Requirements

### Requirement: lets go epic has one call for each event of an epic run
`lets go epic` SHALL take a call name and the epic's key, `<parent>`, as `lets go epic <call> <parent>`. The calls SHALL be these:

- `start <parent>`: the first call of an epic run. It writes the record afresh.
- `next <parent>`: gives the stories of the current wave that can start now.
- `picked <parent> <story>`: the epic run picked `<story>`, and its run starts.
- `skipped <parent> <story> --why <why>`: the epic run skipped the candidate `<story>`. `<why>` SHALL be `packet` or `glossary`.
- `settle <parent> <story>`, with exactly one of the settle options that *The settle call gives a story its line* names.
- `lines <parent>`: gives every line settled so far.

Each call SHALL print one JSON line on stdout and exit 0 when it succeeds. The line SHALL be an object with exactly these seven keys, in this order:

- `parent`: the epic's key;
- `stories`: one entry for each story of the epic, in the epic's order, as *Each story has a state* says;
- `wave`: the number of the current wave, counted from 1, or `null` when the run has no current wave;
- `candidates`: for `next` with `then: pick`, the ranked candidates, each with the keys that `lets backlog ready` prints for an issue; else `null`;
- `base-moves`: for `start`, one `{"key","pull-request","base"}` entry for each story whose pull request's base must move, as *The start settles the stories an earlier run finished* says; else `[]`;
- `print`: the lines of text that `lets-go` shows now, as they are, in order;
- `then`: for `start` and `next`, what the epic run does next, as *The start settles the stories an earlier run finished* and *The next call gives the stories that can start now* say; for every other call `null`.

The command SHALL write no file but the record and, for `settle`, the worktree removal that *A built story's worktree is removed* says. It SHALL change nothing on the backlog or on a pull request.

#### Scenario: The keys of the line
- **WHEN** `lets go epic start 278` runs for #278, whose open sub-issues are #279 and #280
- **THEN** it exits 0, stdout is one line, and the line parses as an object whose keys are `parent`, `stories`, `wave`, `candidates`, `base-moves`, `print` and `then`, in that order, with `"parent":"278"` and two entries in `stories`, for #279 and then #280

#### Scenario: The command changes nothing on GitHub
- **WHEN** `lets go epic start 278` and `lets go epic next 278` run
- **THEN** the stand-in `gh` was called with no `issue edit`, `pr edit`, `api` mutation or `project item-edit`

### Requirement: Only lets writes the epic run's record, and start writes it afresh
The command SHALL keep the epic run's record in `.workspace/lets-go/epic-<parent>.json`, under the root of the Git checkout it runs in. `start` SHALL write the record afresh, so that nothing of an earlier epic run on the same epic mixes into this one. Every other call SHALL read the record, and the calls that change it SHALL write it again. The command SHALL write the record through a new file that moves into place, so that a failed write leaves the earlier record whole. The record SHALL hold the waves, each story's line in the order it settled, the stories whose run started, and the candidates skipped with their reason. The waves SHALL stay as `start` sorted them for the whole epic run.

#### Scenario: A second start
- **WHEN** an earlier epic run on #278 settled #283 with `stopped: tests fail on main`, and `lets go epic start 278` runs again
- **THEN** the new record holds no line for #283 unless this start settles it, and `lets go epic lines 278` prints only the lines of the new run

#### Scenario: A call with no record
- **WHEN** `.workspace/lets-go/epic-278.json` does not exist, and `lets go epic next 278` runs
- **THEN** it exits 2, stdout is empty, and stderr says to run `lets go epic start 278` first

### Requirement: The epic's stories are its open sub-issues at the start
`start` SHALL read the epic with the backlog provider. The epic's stories SHALL be its open sub-issues, in the order the provider gives them. They SHALL stay the same set for the whole epic run: a sub-issue added or closed during the run does not change the record. A story whose `url` names a repository other than the checkout's SHALL be settled at the start with the line `#<story> <story-name>: not built, in another repository`, and the command SHALL read nothing else for it. `<story-name>` SHALL be the part of the story's title before ` — `, or the whole title when it has none. When the item is not an epic, or has no open sub-issue, `start` SHALL exit 2.

#### Scenario: A sub-issue in another repository
- **WHEN** #278's open sub-issues are #279 and `other-org/tools#5`
- **THEN** `print` holds one line for the sub-issue in `other-org/tools`, which ends `: not built, in another repository`, its state is `another-repository`, and no wave holds it

#### Scenario: A story issue in place of an epic
- **WHEN** `lets go epic start 279` runs, and #279's Kind is Story
- **THEN** it exits 2, and writes no record

### Requirement: The start settles the stories an earlier run finished
`start` SHALL look for each story's change's branch, here and on `origin`, and read its pull requests whose head branch is the story's change's name, from this repository and not from a fork. The story's pull request SHALL be the open one when there is one; otherwise the merged one; otherwise the closed one created last. `start` SHALL then settle each story, in the epic's order:

- **Open and not a draft, with the default branch as its base, or a base that is no story's branch and no merged blocker's branch:** the built line, `#<story> <story-name>: <pr-url>`.
- **Open and not a draft, with the branch of another open story of the epic as its base:** the stacked line, `#<story> <story-name>: <pr-url>, stacked on #<blocker>`, naming that story.
- **Open and not a draft, with a base that is the head branch of a pull request of this repository that merged into the default branch:** no line. `base-moves` SHALL name the story, the pull request's number and the default branch, and the story SHALL wait for a `settle` call.
- **Merged:** `#<story> <story-name>: merged, <pr-url>`.
- **Closed, and the issue's body was last edited, or else created, after the pull request closed:** `#<story> <story-name>: not built, shaped again after its pull request was closed: <pr-url>; give it a new change name with the lets-shape skill`.
- **Closed otherwise, or with a backlog provider that keeps no thread:** `#<story> <story-name>: not built, its pull request was closed: <pr-url>`.
- **An open draft, or no pull request:** no line.

`print` SHALL hold the lines in the order they settled. `then` SHALL be `move-bases` when `base-moves` is not empty, else `end` when every story is settled, else `next`. The branches that `start` finds SHALL hold for the whole epic run.

#### Scenario: A story ready for review from an earlier run
- **WHEN** #279's pull request #290, from `epic-run-skeleton` into the default branch, is open and not a draft
- **THEN** `print` holds `#279 epic-run-skeleton: <#290's url>`, and #279's entry in `stories` has `"state":"built"`

#### Scenario: A ready story stacked on an open story
- **WHEN** #280's pull request #291 is open and not a draft, its base is `epic-run-skeleton`, and #279, whose change's name is `epic-run-skeleton`, is open
- **THEN** `print` holds `#280 epic-run-stacks: <#291's url>, stacked on #279`, and #280's state is `stacked`

#### Scenario: A ready story whose blocker has merged
- **WHEN** #280's pull request #291 is open and not a draft, its base is `epic-run-skeleton`, and #290 from `epic-run-skeleton` has merged into `main`, the default branch
- **THEN** `print` holds no line for #280, `base-moves` is `[{"key":"280","pull-request":291,"base":"main"}]`, and `then` is `move-bases`

#### Scenario: A rejected story
- **WHEN** #281's only pull request #292 was closed on 2026-12-10, and #281's body was last edited on 2026-12-01
- **THEN** `print` holds `#281 epic-run-failures: not built, its pull request was closed: <#292's url>`, and #281's state is `closed`

#### Scenario: A story shaped again
- **WHEN** #281's only pull request #292 was closed on 2026-12-10, and #281's body was last edited on 2026-12-12
- **THEN** `print` holds `#281 epic-run-failures: not built, shaped again after its pull request was closed: <#292's url>; give it a new change name with the lets-shape skill`

#### Scenario: A draft pull request
- **WHEN** #282's only pull request is an open draft
- **THEN** `print` holds no line for #282, and #282's state is `started`

#### Scenario: A pull request from a fork
- **WHEN** the only pull request whose head branch is `epic-run-resume` comes from a fork and has merged
- **THEN** `print` holds no line for #282

#### Scenario: Every story settled at the start
- **WHEN** every story of #278 has a merged pull request
- **THEN** `then` is `end`, `wave` is `null`, and `print` holds no `Waves for` line

### Requirement: Each story has a state
Each entry of `stories` SHALL be an object with exactly these keys, in this order: `key`, `label`, `title`, `name`, `url`, `state`, `pull-request`, `reason` and `line`. `name` SHALL be the story's change name. `pull-request` SHALL be `{"number","url","state","isDraft","base"}` for the story's pull request, or `null`. `line` SHALL be the story's line once it is settled, else `null`. `state` SHALL be the first of these that holds:

- `built`: its pull request is open and not a draft, and is not stacked;
- `stacked`: its pull request is open and not a draft, and its base is the branch of another open story of the epic;
- `merged`: its pull request merged;
- `closed`: its pull request closed without merging;
- `another-repository`: its `url` names another repository;
- `started`: its change's branch existed at the start, or its run started in this epic run;
- `ready`: `lets backlog ready` lists it, with the met and started stories of the run;
- `blocked`: it has an open blocker that is not a met story;
- `not-ready`: any other story, such as one assigned to someone else, or one whose Status, Kind or Priority keeps it out.

`reason` SHALL say why for a `closed`, `blocked` or `not-ready` story, in the words of its `not built` line, and SHALL be `null` for every other state.

#### Scenario: A blocked story
- **WHEN** #283's only open blocker is #263, which is not a story of the epic
- **THEN** #283's entry has `"state":"blocked"` and `"reason":"blocked by #263"`

#### Scenario: A story assigned to someone else
- **WHEN** #285 is assigned to `hubot`, who is not the signed-in user, and it has no change's branch
- **THEN** #285's entry has `"state":"not-ready"` and `"reason":"assigned to hubot"`

### Requirement: The next call gives the stories that can start now
`next` SHALL read the open pull requests once. A story SHALL be met when an open pull request whose head branch is its change's name is not a draft and comes from this repository. The current wave SHALL be the first wave that holds a story not settled yet, other than a story whose run started in this epic run. A wave that holds no such story before its turn SHALL be skipped. The candidates SHALL be the stories of the current wave that `lets backlog ready` lists with `--only` the current wave's stories, `--exclude` every story settled, started or skipped in this epic run, `--met-blockers` every met story and `--started` every story whose change's branch existed at the start, in its rank order. A story of a later wave SHALL not be a candidate while the current wave holds a story not settled yet.

On the first `next` call of an epic run, `print` SHALL first hold the waves: `Waves for #<parent>:`, then for each wave `Wave <wave>: <wave-stories>`, with the labels of its stories joined by `, `, and after each wave's line but the first, `#<story> waits for #<other>: <reason>.` for each of its stories, as `lets backlog waves` gives them. A later call SHALL print no wave line.

With candidates, `then` SHALL be `pick`. With none, `next` SHALL settle each story of the current wave that is not settled yet and whose run has not started, in the epic's order, with `#<story> <story-name>: not built, <reason>`, where the reason is the first of these:

- for a story skipped in this run: `its packet is not complete` for `packet`, or `its glossary prerequisite is unresolved` for `glossary`;
- `blocked by #<blocker>`, naming each open blocker that is not a met story;
- `assigned to <login>`, naming each assignee. For a story whose change's branch existed at the start, the signed-in user SHALL not be named, and with no other assignee the next reason applies;
- `its Status is <status>`, `its Kind is <kind>` or `its Priority is <priority>`.

Then, when a story of the current wave runs, `then` SHALL be `wait`. When none runs and a later wave holds a story not settled yet, `next` SHALL go on to that wave in the same call. When every story is settled, `then` SHALL be `end` and `wave` SHALL be `null`.

#### Scenario: The waves print once
- **WHEN** `start` left #283, #285, #286 and #287 not settled, the waves are #283 and #285, then #286, waiting for #285 with `blocked by #285`, and #287, waiting for #283 with `both name skills/lets-go/references/shape.md`, and `next` runs for the first time
- **THEN** `print` starts with `Waves for #278:`, `Wave 1: #283, #285`, `Wave 2: #286, #287`, `#286 waits for #285: blocked by #285.` and `#287 waits for #283: both name skills/lets-go/references/shape.md.`, and a second `next` call prints none of these lines

#### Scenario: Two stories of one wave
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280, #281`, #279's pull request from `epic-run-skeleton` is open and not a draft, #280 and #281 are both blocked only by #279, and nothing runs
- **THEN** `next` gives #280 and #281 as candidates, `wave` is 2 and `then` is `pick`; after `picked 278 280`, a second `next` gives only #281

#### Scenario: A later wave waits, whatever its Priority
- **WHEN** wave 1 holds #283, whose Priority is Could, and wave 2 holds #287, whose Priority is Must
- **THEN** `next` gives only #283 as a candidate

#### Scenario: A blocker whose pull request is a draft
- **WHEN** #280's only open blocker is #279, #279's pull request is a draft, and nothing runs in #280's wave
- **THEN** `next` settles #280 with `#280 epic-run-stacks: not built, blocked by #279`

#### Scenario: A skipped candidate
- **WHEN** `next` gave #281 and #282, `skipped 278 281 --why packet` ran, #282's run started, and #282's child still runs
- **THEN** the next `next` gives no candidate, settles #281 with `#281 <story-name>: not built, its packet is not complete`, gives #282 no line, and `then` is `wait`

#### Scenario: A started story left out for its Status
- **WHEN** #282 is assigned to the signed-in user `octocat`, its branch `epic-run-resume` existed at the start, it has no open blocker, and its Status is Done
- **THEN** `next` settles it with `#282 epic-run-resume: not built, its Status is Done`

#### Scenario: The last wave settles
- **WHEN** the current wave is the last, nothing of it runs, and no story of it is a candidate
- **THEN** `next` settles each of its stories not settled yet, `then` is `end`, and `wave` is `null`

### Requirement: picked and skipped record the pick
`picked` SHALL record that `<story>`'s run has started, so that no later `next` gives it and no `not built` line names it. `print` SHALL hold `Picked #<story>: <title>, the next ready story under #<parent>.`, or, for a story whose change's branch existed at the start, `Resumed #<story>: <title>, started in an earlier run, under #<parent>.`. `skipped` SHALL record the story and its reason, so that no later `next` gives it, and SHALL print nothing. A story that is settled, or that is not one of the epic's stories in this repository, SHALL make both calls exit 2.

#### Scenario: A resumed story
- **WHEN** #282's branch `epic-run-resume` was on `origin` at the start, and `lets go epic picked 278 282` runs
- **THEN** `print` is `["Resumed #282: epic-run-resume — running lets-go on the epic again goes on with its unfinished stories, started in an earlier run, under #278."]`

#### Scenario: A story already settled
- **WHEN** #279 is settled, and `lets go epic picked 278 279` runs
- **THEN** it exits 2, and the record does not change

### Requirement: The settle call gives a story its line
`settle` SHALL take exactly one of these options, give the story its line, and print it:

- `--done`: the story's run reported done. The command SHALL read the story's pull request with `gh pr view <name>`. When it is open and not a draft, the line SHALL be the built line, or the stacked line when its base is the branch of another open story of the epic. Otherwise the line SHALL be `stopped: the story run reported done, but ` and what the record holds: `the pull request is a draft`, `the pull request is merged`, `the pull request is closed` or `the branch has no pull request`.
- `--child <exit>`: the story's child ended with `<exit>`, the code that `lets delegate step wait` gave. The command SHALL read `.workspace/lets-go/<name>-story-report.json` and `.workspace/lets-go/<name>-story-meta.txt`. On exit 0 with a `done` report it SHALL act as `--done`. On exit 0 with a `failed` report, a reason that starts `failed at <step name>: ` or `stopped: ` SHALL follow the story's name as it is; any other reason SHALL give `stopped: <reason>`. On exit 2, 4 or 6, the line SHALL be `stopped: ` and the error in the meta file. Exit 3, any other code and a `needs-input` report SHALL make the call exit 2, with nothing settled.
- `--failed <step name> --reason <reason>`: the line SHALL be `failed at <step name>: <reason>`.
- `--stopped <reason>`: the line SHALL be `stopped: <reason>`.
- `--taken <logins>`: the line SHALL be `not built, taken by <login>`, naming each login.
- `--blocked`: the line SHALL be `not built, blocked by #<blocker>`, naming each open blocker that is not a met story, a blocker in another repository by its `url`.
- `--on-different-branches`: the line SHALL be `not built, blocked by #<a> and #<b>, on different branches`, naming every open blocker, three or more as `#<a>, #<b> and #<c>`.

Each line SHALL start `#<story> <story-name>: `. `--worktree <path>` SHALL name the story's worktree, with `--done`, `--child`, `--failed` and `--stopped` only. A line that is not a built or stacked line SHALL end with `; its worktree is at <path>` when `--worktree` is given. A story that is settled already, or that is not one of the epic's stories in this repository, SHALL make the call exit 2.

#### Scenario: A built story from its child
- **WHEN** #284's child ended with exit 0, its report is `done`, and `gh pr view story-run-child-sessions` shows the pull request open and not a draft
- **THEN** `lets go epic settle 278 284 --child 0 --worktree .workspace/lets-go/worktrees/story-run-child-sessions` prints `#284 story-run-child-sessions: <pr-url>`

#### Scenario: Done, but the pull request is a draft
- **WHEN** `settle 278 284 --done --worktree .workspace/lets-go/worktrees/story-run-child-sessions` runs, and the pull request is a draft
- **THEN** the line is `#284 story-run-child-sessions: stopped: the story run reported done, but the pull request is a draft; its worktree is at .workspace/lets-go/worktrees/story-run-child-sessions`

#### Scenario: A failed step in the child
- **WHEN** the child's report is `failed` with the reason `failed at review build: the review found two blockers`
- **THEN** the line is `#<story> <story-name>: failed at review build: the review found two blockers; its worktree is at <path>`

#### Scenario: A report lets could not read
- **WHEN** the child's report is `failed` with the reason `the final message has no step-report block`
- **THEN** the line is `#<story> <story-name>: stopped: the final message has no step-report block; its worktree is at <path>`

#### Scenario: A child that timed out
- **WHEN** `settle 278 284 --child 6 --worktree <path>` runs, and the meta file holds `the step did not finish in 600 minutes`
- **THEN** the line is `#284 story-run-child-sessions: stopped: the step did not finish in 600 minutes; its worktree is at <path>`

#### Scenario: A child with no session
- **WHEN** `settle 278 284 --child 3` runs
- **THEN** it exits 2, and #284 is not settled

#### Scenario: A lost claim
- **WHEN** `settle 278 283 --taken octocat` runs
- **THEN** the line is `#283 <story-name>: not built, taken by octocat`, with no worktree ending

#### Scenario: Two blockers on different branches
- **WHEN** #286's open blockers are #284 and #285, and `settle 278 286 --on-different-branches` runs
- **THEN** the line is `#286 <story-name>: not built, blocked by #284 and #285, on different branches`

### Requirement: A stop settles the stories that depend on it
When `settle` gives a story a line that is not a built, stacked or `not built` line, the story is `<failed>`, and the command SHALL settle its dependents in the same call. A dependent SHALL be a story of the epic, in this repository and not settled yet, one of whose open blockers is `<failed>` or another dependent, through any number of stories. A blocker SHALL match a story by its `url`, never by its key alone. A link through an issue outside the epic, or through a story settled before this stop, SHALL make no dependent. Each dependent SHALL get `#<story> <story-name>: not built, it depends on #<failed>, which did not finish`, in the epic's order, right after the line of `<failed>`, naming `<failed>` itself.

#### Scenario: A failed build with two dependents
- **WHEN** #392 is blocked by #391, #393 is blocked by #392, #394 has no open blocker, and `settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>` runs
- **THEN** `print` is the line `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`, then `#392 <story-name>: not built, it depends on #391, which did not finish`, then `#393 <story-name>: not built, it depends on #391, which did not finish`, and #394 is not settled

#### Scenario: A link through an issue outside the epic
- **WHEN** #395 is blocked only by #263, which is not a story of the epic and is blocked by #391, and #391's run stops
- **THEN** #395 gets no `depends on` line

#### Scenario: A blocker in another repository with the same key
- **WHEN** #396 is blocked only by `other-org/tools#391`, and the story #391 of this repository stops
- **THEN** #396 gets no `depends on` line

### Requirement: A built story's worktree is removed
When `settle` gives a story its built or stacked line with `--worktree <path>`, and `<path>` is under `.workspace/lets-go/worktrees/` of the checkout, the command SHALL run `git worktree remove <path>`, without `--force`, and SHALL keep the branch. When the removal fails, it SHALL keep the worktree, and the line SHALL end with `; its worktree at <path> could not be removed: ` and Git's error. A worktree outside that folder SHALL stay as it is, with no ending on the line.

#### Scenario: A built story's worktree
- **WHEN** `settle 278 279 --done --worktree .workspace/lets-go/worktrees/epic-run-skeleton` runs, and #279's pull request is open and not a draft
- **THEN** the worktree is gone, `git branch --list epic-run-skeleton` still prints the branch, and the line is `#279 epic-run-skeleton: <pr-url>`

#### Scenario: A worktree that cannot be removed
- **WHEN** the worktree holds an untracked file
- **THEN** the worktree is kept, and the line is `#279 epic-run-skeleton: <pr-url>; its worktree at .workspace/lets-go/worktrees/epic-run-skeleton could not be removed: ` followed by Git's error

#### Scenario: A worktree reused from elsewhere
- **WHEN** `--worktree` names `../story-checkout`, a worktree outside `.workspace/lets-go/worktrees/`
- **THEN** the command removes no worktree, and the line has no worktree ending

### Requirement: lines gives every line in the order it settled
`lines` SHALL put every story line settled in this epic run in `print`, in the order the lines settled, and no wave line, `Picked` line or `Resumed` line. It SHALL change nothing.

#### Scenario: Built, failed and skipped stories
- **WHEN** the run settled #279 built, then #391 failed at build, then #392 as its dependent, then #394 built
- **THEN** `print` is the lines of #279, #391, #392 and #394, in that order, and no count line

### Requirement: A backlog error, a failed read or a bad argument stops the command
The command SHALL exit 1 when the backlog cannot answer, with the object that `lets backlog` prints on stdout, every secret redacted. It SHALL exit 2 on a usage error, with stdout empty: a call name it does not know, a missing or extra argument, a settle option missing or doubled, `--why` with another value, `--worktree` with a settle option that does not take it, no record, a story the record does not hold, a story settled already, or a child exit that settles nothing. It SHALL exit 4 when a `git` or `gh` read fails, or the record cannot be read or written, with stdout empty. Exit 2 and exit 4 SHALL print one line on stderr that starts `lets go: `. On any exit but 0, the record SHALL be as it was before the call.

#### Scenario: A gh read fails
- **WHEN** the stand-in `gh` fails on `pr list` during `next`
- **THEN** it exits 4, stdout is empty, stderr starts `lets go: ` and names `gh pr list`, and the record is unchanged

#### Scenario: No Project
- **WHEN** no Project is linked to the repository, and `lets go epic start 278` runs
- **THEN** it exits 1, stdout holds `"error":"no-backlog"`, and no record is written

### Requirement: The help says what each call, key and state holds
`lets go epic --help` SHALL name each call, each key of the line, each key of a story's entry, each state, each value of `then`, each settle option and each exit code.

#### Scenario: The help names the states
- **WHEN** a reader runs `lets go epic --help`
- **THEN** it names `built`, `stacked`, `merged`, `closed`, `another-repository`, `started`, `ready`, `blocked` and `not-ready`, and the values `move-bases`, `next`, `pick`, `wait` and `end`
