## ADDED Requirements

### Requirement: The stack call decides the picked story's stack
`stack <parent> <story>` SHALL decide whether `<story>` stacks on the branch of one of its blockers. `<story>` SHALL be a story whose run started in this epic run, through `picked`, and that is not settled. The call SHALL read whether the story's change's branch exists, here or on `origin`, when the call runs, and SHALL apply the first of these rules that matches:

1. **The branch exists, and the story's pull request is open:** the story's pull request SHALL be chosen as `start` chooses it, from the pull requests whose head branch is the story's change name, with every pull request from a fork dropped. The open one SHALL decide the stack by the first of these rules that matches its base, whether or not it is a draft:
   1. **The default branch:** `not-stacked`.
   2. **The head branch of a pull request of this repository that merged into the default branch:** the base move that *A merged blocker's base moves to the default branch* says, then `not-stacked`.
   3. **The change name of another story of the epic, in this repository, that is met:** `stacked`, on that story. A story is met as the `next` call says: an open pull request from this repository, not a draft, has its change name as its head branch. The blocker's branch SHALL be the base, and its pull request that open pull request.
   4. **Any other base, or the change name of a story that is not met:** `not-stacked`. The call SHALL leave the base as it is.
2. **The branch exists, and the story's chosen pull request is merged or closed:** `not-stacked`, and the call SHALL settle nothing. The `merged`, `reshaped` or `rejected` stop of `lets go request` is the skill's to act on.
3. **The story has an open blocker, and no open pull request:** the stack rule below.
4. **Any other story:** `not-stacked`.

The open blockers SHALL be the story's blockers whose state is open, from an item read in this call. The stack rule SHALL be this, in this order:

1. When an open blocker is not met, the call SHALL settle the story with `#<story> <story-name>: not built, blocked by <blockers>`, naming each open blocker that is not met, and give `settled`.
2. Otherwise the call SHALL run `git fetch origin <blocker-branch>` for each open blocker, where `<blocker-branch>` is the blocker's change name.
3. The base SHALL be the open blocker whose branch contains every other open blocker's branch: for each other open blocker, `git merge-base --is-ancestor origin/<other-branch> origin/<blocker-branch>` exits 0. With one open blocker, that blocker SHALL be the base. When several open blockers can be the base, the base SHALL be the first of them in the epic's order.
4. When no open blocker can be the base, the call SHALL settle the story with `#<story> <story-name>: not built, blocked by <blockers>, on different branches`, naming every open blocker, and give `settled`.
5. With a base, `print` SHALL hold `Stacks on #<blocker>: <blocker-branch>, pull request #<blocker-pr>.`, and the call SHALL give `stacked`, on the base.

When a read or a command fails, the call SHALL settle the story with one of these lines, give `settled`, and exit 0:

- the read of the story's branch, with `git branch --list` or `git ls-remote`, fails: `#<story> <story-name>: stopped: the story's branch could not be read: <error>`;
- `git fetch` fails: `#<story> <story-name>: stopped: the branch <blocker-branch> could not be fetched: <error>`;
- `git merge-base` exits other than 0 or 1: `#<story> <story-name>: stopped: the branches <other-branch> and <blocker-branch> could not be compared: <error>`;
- the read of the story's pull requests fails: `#<story> <story-name>: stopped: the story's pull request could not be read: <error>`;
- the read of the open pull requests fails: `#<story> <story-name>: stopped: the open pull requests could not be read: <error>`;
- the read of the pull requests merged from the base fails: `#<story> <story-name>: stopped: the merged pull requests of <base> could not be read: <error>`;
- the base move fails: the lines that *A merged blocker's base moves to the default branch* says for a failed edit.

`<error>` SHALL be the command's error on one line: its stderr, or else that it timed out, was killed or exited with a code. A story that the call settles with a `stopped: ` line SHALL settle its dependents, as *A stop settles the stories that depend on it* says.

The `stack` key SHALL be an object with exactly these keys, in this order:

- `result`: `stacked`, `not-stacked` or `settled`;
- `blocker`: for `stacked`, the key of the story it stacks on; else `null`;
- `blocker-branch`: for `stacked`, that story's branch; else `null`;
- `blocker-pr`: for `stacked`, the number of that story's open pull request; else `null`.

`print` SHALL hold the lines that the call gives, in the order it gives them: the `Stacks on` line; the base move's line; or, for a story that the call settles, the line of the failed base move when there is one, then the story's line, then each dependent's line.

#### Scenario: One met blocker
- **WHEN** `picked 278 280` has run, #280 has no change's branch, its only open blocker is #279, and #279's pull request #290 from `epic-run-skeleton` is open and not a draft
- **THEN** `stack 278 280` runs `git fetch origin epic-run-skeleton`, `print` is `["Stacks on #279: epic-run-skeleton, pull request #290."]`, and `stack` is `{"result":"stacked","blocker":"279","blocker-branch":"epic-run-skeleton","blocker-pr":290}`

#### Scenario: Two blockers on one stack
- **WHEN** #281's open blockers are #279 and #280, both met, and `origin/epic-run-stacks` contains `origin/epic-run-skeleton`
- **THEN** `stack 278 281` gives `stacked` on #280, with `"blocker-branch":"epic-run-stacks"`

#### Scenario: Two blockers on the same commit
- **WHEN** #287's open blockers #284 and #285 are both met, the epic lists #284 before #285, and their branches point at the same commit
- **THEN** `stack 278 287` gives `stacked` on #284

#### Scenario: Two blockers on different branches
- **WHEN** #286's open blockers #284 and #285 are both met, and neither one's branch contains the other's
- **THEN** `stack 278 286` gives `settled`, and `print` is `["#286 <story-name>: not built, blocked by #284 and #285, on different branches"]`

#### Scenario: A blocker that stopped being met
- **WHEN** `next` gave #280 while #279 was met, `picked 278 280` has run, and #279's pull request is now a draft
- **THEN** `stack 278 280` fetches nothing, gives `settled`, and `print` is `["#280 epic-run-stacks: not built, blocked by #279"]`

#### Scenario: A branch that cannot be fetched
- **WHEN** #280's only open blocker #279 is met, and `git fetch origin epic-run-skeleton` fails with `fatal: couldn't find remote ref epic-run-skeleton`
- **THEN** `stack 278 280` exits 0, gives `settled`, and `print` starts with `#280 epic-run-stacks: stopped: the branch epic-run-skeleton could not be fetched: fatal: couldn't find remote ref epic-run-skeleton`

#### Scenario: A branch read that fails
- **WHEN** `picked 278 280` has run, and `git ls-remote --heads origin refs/heads/epic-run-stacks` fails with `fatal: unable to access 'origin'`
- **THEN** `stack 278 280` exits 0, gives `settled`, and `print` starts with `#280 epic-run-stacks: stopped: the story's branch could not be read: fatal: unable to access 'origin'`

#### Scenario: A merged read that fails
- **WHEN** #281's draft pull request #292 has the base `epic-run-stacks`, and `gh pr list --head epic-run-stacks --state merged` fails with `HTTP 502`
- **THEN** `stack 278 281` exits 0, gives `settled`, runs no `pr edit`, and `print` starts with `#281 epic-run-failures: stopped: the merged pull requests of epic-run-stacks could not be read: HTTP 502`

#### Scenario: A resumed story with a branch and no pull request
- **WHEN** #282's branch `epic-run-resume` exists and has no pull request, and its only open blocker #281 has the pull request #292 from `epic-run-failures`, open and not a draft
- **THEN** `stack 278 282` gives `stacked` on #281, with `"blocker-pr":292`, and `print` is `["Stacks on #281: epic-run-failures, pull request #292."]`

#### Scenario: A resumed story stacked on a met story
- **WHEN** #281's branch exists, its draft pull request #292 has the base `epic-run-stacks`, #280's change name is `epic-run-stacks`, and #280's pull request #291 is open and not a draft
- **THEN** `stack 278 281` gives `stacked` on #280, with `"blocker-branch":"epic-run-stacks"` and `"blocker-pr":291`, runs no `git fetch` and no `pr edit`, and `print` is `[]`

#### Scenario: A resumed story whose blocker has merged
- **WHEN** #281's draft pull request #292 has the base `epic-run-stacks`, #280 is closed, and #291 from `epic-run-stacks` has merged into `main`
- **THEN** `stack 278 281` runs `gh pr edit 292 --base main`, gives `not-stacked`, and `print` is `["Moved the base of pull request #292 from epic-run-stacks to main: pull request #291 merged epic-run-stacks into main."]`

#### Scenario: A resumed story whose base cannot move
- **WHEN** #281's draft pull request #292 has the base `epic-run-stacks`, #291 from `epic-run-stacks` has merged into `main`, #282 is blocked only by #281, and `gh pr edit 292 --base main` fails with `GraphQL: Resource not accessible`
- **THEN** `stack 278 281` exits 0, gives `settled`, and `print` is `The base of pull request #292 could not be moved from epic-run-stacks to main.`, then `#281 epic-run-failures: stopped: GraphQL: Resource not accessible`, then `#282 epic-run-resume: not built, it depends on #281, which did not finish`

#### Scenario: A resumed story whose blockers have all closed
- **WHEN** #282's branch exists, it has no open blocker, and its draft pull request has the default branch as its base
- **THEN** `stack 278 282` gives `not-stacked`, edits no base, and `print` is `[]`

#### Scenario: A story with no blocker and no branch
- **WHEN** `picked 278 279` has run, #279 has no change's branch and no open blocker
- **THEN** `stack 278 279` gives `{"result":"not-stacked","blocker":null,"blocker-branch":null,"blocker-pr":null}`, runs no `git fetch`, and `print` is `[]`

#### Scenario: A story not picked
- **WHEN** `stack 278 280` runs before `picked 278 280`
- **THEN** it exits 2, stdout is empty, and the record does not change

### Requirement: A merged blocker's base moves to the default branch
When `start` or `stack` finds a story's open pull request whose base is the head branch of a pull request of this repository that merged into the default branch, the call SHALL run `gh pr edit <story-pr> --base <default>`, by the pull request's number, and SHALL rebase nothing. This SHALL be the only change the command makes on a pull request. When the edit succeeds, `print` SHALL hold `Moved the base of pull request #<story-pr> from <base> to <default>: pull request #<merged-pr> merged <base> into <default>.`, where `<merged-pr>` is the merged pull request from `<base>` into the default branch, and the story's `pull-request` SHALL have the default branch as its `base`. When the edit fails, `print` SHALL hold `The base of pull request #<story-pr> could not be moved from <base> to <default>.`, and right after it the story SHALL get the line `#<story> <story-name>: stopped: <error>`, with gh's error as *The stack call decides the picked story's stack* says, and the call SHALL exit 0.

#### Scenario: The move line
- **WHEN** `start` finds #280's ready pull request #291 on `epic-run-skeleton`, and #290 from `epic-run-skeleton` merged into `main`
- **THEN** `print` holds `Moved the base of pull request #291 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.`

#### Scenario: A base whose pull request merged into another branch
- **WHEN** #281's draft pull request #292 has the base `epic-run-stacks`, and #291 from `epic-run-stacks` merged into `epic-run-skeleton`, not into the default branch
- **THEN** `stack 278 281` runs no `pr edit`, and the base stays `epic-run-stacks`

## MODIFIED Requirements

### Requirement: lets go epic has one call for each event of an epic run
`lets go epic` SHALL take a call name and the epic's key, `<parent>`, as `lets go epic <call> <parent>`. The calls SHALL be these:

- `start <parent>`: the first call of an epic run. It writes the record afresh.
- `next <parent>`: gives the stories of the current wave that can start now.
- `picked <parent> <story>`: the epic run picked `<story>`, and its run starts.
- `skipped <parent> <story> --why <why>`: the epic run skipped the candidate `<story>`. `<why>` SHALL be `packet` or `glossary`.
- `stack <parent> <story>`: decides the stack of `<story>`, which the epic run just picked, as *The stack call decides the picked story's stack* says.
- `settle <parent> <story>`, with exactly one of the settle options that *The settle call gives a story its line* names.
- `lines <parent>`: gives every line settled so far.

Each call SHALL print one JSON line on stdout and exit 0 when it succeeds. The line SHALL be an object with exactly these seven keys, in this order:

- `parent`: the epic's key;
- `stories`: one entry for each story of the epic, in the epic's order, as *Each story has a state* says;
- `wave`: the number of the current wave, counted from 1, or `null` when the run has no current wave;
- `candidates`: for `next` with `then: pick`, the ranked candidates, each with the keys that `lets backlog ready` prints for an issue; else `null`;
- `stack`: for `stack`, the object that *The stack call decides the picked story's stack* describes; for every other call `null`;
- `print`: the lines of text that `lets-go` shows now, as they are, in order;
- `then`: for `start` and `next`, what the epic run does next, as *The start settles the stories an earlier run finished* and *The next call gives the stories that can start now* say; for every other call `null`.

The command SHALL write no file but the record; for `settle`, the worktree removal that *A built story's worktree is removed* says; and for `stack`, the remote-tracking branches that its `git fetch` updates. It SHALL change nothing on the backlog. It SHALL change nothing on a pull request but its base, and SHALL change a base only as *A merged blocker's base moves to the default branch* says.

#### Scenario: The keys of the line
- **WHEN** `lets go epic start 278` runs for #278, whose open sub-issues are #279 and #280
- **THEN** it exits 0, stdout is one line, and the line parses as an object whose keys are `parent`, `stories`, `wave`, `candidates`, `stack`, `print` and `then`, in that order, with `"parent":"278"`, `"stack":null` and two entries in `stories`, for #279 and then #280

#### Scenario: The command changes nothing on GitHub
- **WHEN** `lets go epic start 278` and `lets go epic next 278` run, and no story's pull request has a base whose pull request merged
- **THEN** the stand-in `gh` was called with no `issue edit`, `pr edit`, `api` mutation or `project item-edit`

#### Scenario: A base move is the only change
- **WHEN** `lets go epic start 278` runs, and #280's pull request #291 has the base `epic-run-skeleton`, whose pull request #290 merged into `main`
- **THEN** the stand-in `gh` was called with `pr edit 291 --base main`, and with no other `pr edit`, no `issue edit`, no `api` mutation and no `project item-edit`

### Requirement: The start settles the stories an earlier run finished
`start` SHALL look for each story's change's branch, here and on `origin`. It SHALL read the story's pull requests whose head branch is the story's change name, from this repository and not from a fork. The story's pull request SHALL be the open one when there is one; otherwise the merged one; otherwise the closed one created last.

For a pull request that is open and not a draft, `start` SHALL apply the first of these rules that matches its base:

1. **The default branch:** the built line, `#<story> <story-name>: <pr-url>`.
2. **The head branch of a pull request of this repository that merged into the default branch:** the base move that *A merged blocker's base moves to the default branch* says, then the built line. This rule SHALL hold even when the merged pull request's story is one of the epic's stories.
3. **The change name of another story of the epic:** the stacked line, `#<story> <story-name>: <pr-url>, stacked on #<blocker>`, naming that story.
4. **Any other base:** the built line.

For every other pull request, `start` SHALL settle the story in this way:

- **Merged:** `#<story> <story-name>: merged, <pr-url>`.
- **Closed, and the issue's body was last edited, or else created, after the pull request closed:** `#<story> <story-name>: not built, shaped again after its pull request was closed: <pr-url>; give it a new change name with the lets-shape skill`.
- **Closed otherwise, or with a backlog provider that keeps no thread:** `#<story> <story-name>: not built, its pull request was closed: <pr-url>`.
- **An open draft, or no pull request:** no line.

`start` SHALL finish every read of Git, GitHub and the backlog before its first base move. `start` SHALL settle the stories in the epic's order, and `print` SHALL hold the lines in that order, each base move's line right before the line of its story. `then` SHALL be `end` when every story is settled, else `next`. The branches that `start` finds SHALL hold for the whole epic run.

#### Scenario: A story ready for review from an earlier run
- **WHEN** #279's pull request #290, from `epic-run-skeleton` into the default branch, is open and not a draft
- **THEN** `print` holds `#279 epic-run-skeleton: <#290's url>`, and #279's entry in `stories` has `"state":"built"`

#### Scenario: A ready story stacked on an open story
- **WHEN** #280's pull request #291 is open and not a draft, its base is `epic-run-skeleton`, #279's change name is `epic-run-skeleton`, and no pull request from `epic-run-skeleton` has merged
- **THEN** `print` holds `#280 epic-run-stacks: <#291's url>, stacked on #279`, and #280's state is `stacked`

#### Scenario: A ready story whose blocker has merged
- **WHEN** #280's pull request #291 is open and not a draft, its base is `epic-run-skeleton`, #279 is still one of the epic's stories, and #290 from `epic-run-skeleton` has merged into `main`, the default branch
- **THEN** `start` runs `gh pr edit 291 --base main`, `print` holds `Moved the base of pull request #291 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.` and then `#280 epic-run-stacks: <#291's url>`, #280's state is `built`, and its `pull-request` has `"base":"main"`

#### Scenario: A base-moves story is in no wave
- **WHEN** `start` moved #280's base and gave it its built line, #283 is not settled, and `next` runs for the first time
- **THEN** no wave line in `print` names #280

#### Scenario: A failed read stops start before any base move
- **WHEN** #280's ready pull request #291 has the base `epic-run-skeleton`, #290 from `epic-run-skeleton` merged into `main`, and the backlog cannot read #283's item
- **THEN** `start` exits 1, the stand-in `gh` was called with no `pr edit`, and no record is written

#### Scenario: A rejected story
- **WHEN** #281's only pull request #292 was closed on 2026-12-10, and #281's body was last edited on 2026-12-01
- **THEN** `print` holds `#281 epic-run-failures: not built, its pull request was closed: <#292's url>`, and #281's state is `closed`

#### Scenario: A story shaped again
- **WHEN** #281's only pull request #292 was closed on 2026-12-10, and #281's body was last edited on 2026-12-12
- **THEN** `print` holds `#281 epic-run-failures: not built, shaped again after its pull request was closed: <#292's url>; give it a new change name with the lets-shape skill`

#### Scenario: A draft pull request
- **WHEN** #282's only pull request is an open draft, its branch `epic-run-resume` is on `origin`, it is assigned only to the signed-in user, it has no open blocker, its Status is In Progress and its Priority is Should
- **THEN** `print` holds no line for #282, and #282's state is `ready`, not `started`

#### Scenario: A pull request from a fork
- **WHEN** the only pull request whose head branch is `epic-run-resume` comes from a fork and has merged
- **THEN** `print` holds no line for #282

#### Scenario: Every story settled at the start
- **WHEN** every story of #278 has a merged pull request
- **THEN** `then` is `end`, `wave` is `null`, and `print` holds no `Waves for` line

### Requirement: Each story has a state
Each entry of `stories` SHALL be an object with exactly these keys, in this order: `key`, `label`, `title`, `name`, `url`, `state`, `pull-request`, `reason` and `line`.

- `name` SHALL be the story's change name, or `null` when it has none.
- `pull-request` SHALL be `{"number","url","state","isDraft","base"}`, as the last `start`, `stack` or `settle` read of the story's pull request gave it, with the base that a base move set, or `null` when that read found none, or made none. `next` SHALL not change it: its read of the open pull requests only finds the met stories, and gives no `state` or `base`.
- `line` SHALL be the story's line once it is settled, else `null`.

A settled story's `state` SHALL come from its line:

| The line | `state` |
|---|---|
| the built line | `built` |
| the stacked line | `stacked` |
| `merged, <pr-url>` | `merged` |
| `not built, its pull request was closed: <pr-url>`, or `not built, shaped again after its pull request was closed: ` and the rest | `closed` |
| `not built, in another repository` | `another-repository` |
| `failed at <step name>: <reason>`, or `stopped: <reason>` | `started` |
| `not built, it depends on #<failed>, which did not finish`, or any other `not built, blocked by` line | `blocked` |
| any other `not built` line | `not-ready` |

A story not settled yet SHALL have this `state`:

- `started`, while its run has started in this epic run;
- otherwise `ready`, `blocked` or `not-ready`, as the call's reads give it. `start` and `settle` take it from the story's item read, as *A story's reason comes from one rule* says. `next` takes it from its candidate read, as *The next call gives the stories that can start now* says.

A change's branch from an earlier run SHALL not make a story `started`.

`reason` SHALL be the part of a `not built` line after `not built, `. For a story not settled yet whose state is `blocked` or `not-ready`, it SHALL be the reason that *A story's reason comes from one rule* gives from the story's last item read, or `null` when that rule gives none. For every other story it SHALL be `null`.

Each call SHALL print the states, pull requests and reasons that the record holds after the call. `picked`, `skipped` and `lines` SHALL read nothing from Git, GitHub or the backlog.

#### Scenario: A blocked story
- **WHEN** #283's only open blocker is #263, which is not a story of the epic
- **THEN** after `start`, #283's entry has `"state":"blocked"` and `"reason":"blocked by #263"`

#### Scenario: A story assigned to someone else
- **WHEN** #285 is assigned to `hubot`, who is not the signed-in user, and it has no change's branch
- **THEN** after `start`, #285's entry has `"state":"not-ready"` and `"reason":"assigned to hubot"`

#### Scenario: A story with a branch, assigned to someone else
- **WHEN** #285 is assigned to `hubot`, and `origin` has its change's branch
- **THEN** after `start`, #285's entry has `"state":"not-ready"` and `"reason":"assigned to hubot"`

#### Scenario: A story with a branch and an open blocker
- **WHEN** #282 is assigned to the signed-in user, its branch `epic-run-resume` is on `origin`, and its only open blocker #281 has a draft pull request
- **THEN** after `start`, #282's entry has `"state":"blocked"` and `"reason":"blocked by #281"`

#### Scenario: The state of a settled line
- **WHEN** `settle 278 391 --failed build --reason 'tests fail on main'` has given #391's line and #392's `it depends on` line, and `settle 278 283 --taken octocat` has given #283's line
- **THEN** #391 has `"state":"started"` and `"reason":null`, #392 has `"state":"blocked"` and `"reason":"it depends on #391, which did not finish"`, and #283 has `"state":"not-ready"` and `"reason":"taken by octocat"`

#### Scenario: A picked story
- **WHEN** `picked 278 280` runs
- **THEN** #280's entry has `"state":"started"` and `"reason":null`

#### Scenario: A stacked story keeps its state
- **WHEN** `picked 278 280` has run, and `stack 278 280` gives `"result":"stacked"`
- **THEN** #280's entry has `"state":"started"` and `"line":null`

### Requirement: The next call gives the stories that can start now
`next` SHALL read the open pull requests once, and the backlog's candidates once. A story SHALL be met when an open pull request whose head branch is its change name is not a draft and comes from this repository.

The current wave SHALL be the first wave that holds a story not settled yet. A story whose run has started, and that is not settled yet, keeps its wave the current wave. A wave that holds no story not settled yet before its turn SHALL be skipped.

The candidates SHALL be the stories of the current wave that `lets backlog ready` lists, in its rank order, with these options:

- `--only`: the current wave's stories;
- `--exclude`: every story settled, started or skipped in this epic run;
- `--met-blockers`: every met story;
- `--started`: every story whose change's branch existed at the start.

A story of a later wave SHALL not be a candidate while the current wave holds a story not settled yet.

`next` SHALL give each story that is not settled, not started and not skipped its state from the same candidate read. The state SHALL be `ready` when `lets backlog ready` lists it with those options and every such story in `--only`. Otherwise the state SHALL be `blocked` when the story's last item read has an open blocker that is not a met story of this call, and `not-ready` when it has none. Its reason SHALL be the one that *A story's reason comes from one rule* gives from that item read and the met stories of this call.

On the first `next` call of an epic run that has a wave, `print` SHALL first hold the waves:

- `Waves for #<parent>:`;
- then, for each wave, `Wave <wave>: <wave-stories>`, with the labels of its stories joined by `, `;
- after each wave's line but the first, `#<story> waits for #<other>: <reason>.` for each of its stories, as `lets backlog waves` gives them.

A later call SHALL print no wave line. A record with no wave SHALL print no wave line.

With candidates, `then` SHALL be `pick`. With none, `next` SHALL read the item of each story of the current wave that is not settled and not started. It SHALL settle each one, in the epic's order, with `#<story> <story-name>: not built, <reason>`. The reason SHALL be the one that *A story's reason comes from one rule* gives, or `its Status is <status>` when the rule gives none. Then:

- When a story of the current wave has started and is not settled, `then` SHALL be `wait`.
- Otherwise, when a later wave holds a story not settled yet, `next` SHALL go on to that wave in the same call.
- When every story is settled, `then` SHALL be `end` and `wave` SHALL be `null`.

#### Scenario: The waves print once
- **WHEN** `start` left #283, #285, #286 and #287 not settled, the waves are #283 and #285, then #286, waiting for #285 with `blocked by #285`, and #287, waiting for #283 with `both name skills/lets-go/references/shape.md`, and `next` runs for the first time
- **THEN** `print` starts with `Waves for #278:`, `Wave 1: #283, #285`, `Wave 2: #286, #287`, `#286 waits for #285: blocked by #285.` and `#287 waits for #283: both name skills/lets-go/references/shape.md.`, and a second `next` call prints none of these lines

#### Scenario: Two stories of one wave
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280, #281`, #279's pull request from `epic-run-skeleton` is open and not a draft, #280 and #281 are both blocked only by #279, and nothing runs
- **THEN** `next` gives #280 and #281 as candidates, `wave` is 2 and `then` is `pick`; after `picked 278 280`, a second `next` gives only #281

#### Scenario: A running wave stays current
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280`, #280 has no open blocker, `picked 278 279` has run, and #279 is not settled
- **THEN** `next` gives no candidate, settles no story, `wave` is 1 and `then` is `wait`; after `settle 278 279 --done`, the next `next` gives #280, and `wave` is 2

#### Scenario: A later wave waits, whatever its Priority
- **WHEN** wave 1 holds #283, whose Priority is Could, and wave 2 holds #287, whose Priority is Must
- **THEN** `next` gives only #283 as a candidate

#### Scenario: A blocker whose pull request is a draft
- **WHEN** #280's only open blocker is #279, #279's pull request is a draft, and nothing runs in #280's wave
- **THEN** `next` settles #280 with `#280 epic-run-stacks: not built, blocked by #279`

#### Scenario: A skipped candidate
- **WHEN** `next` gave #281 and #282, `skipped 278 281 --why packet` ran, #282's run started, and #282's child still runs
- **THEN** the next `next` gives no candidate, settles #281 with `#281 <story-name>: not built, its packet is not complete`, gives #282 no line, and `then` is `wait`

#### Scenario: The last wave settles
- **WHEN** the current wave is the last, nothing of it runs, and no story of it is a candidate
- **THEN** `next` settles each of its stories not settled yet, `then` is `end`, and `wave` is `null`

#### Scenario: Before the bases move
- **WHEN** #280's ready pull request #291 has a base whose pull request merged into `main`, and `start 278` then `next 278` run
- **THEN** `start` has moved #291's base and given #280 its line before it returns, and `next` exits 0

#### Scenario: Only base-moves stories were left
- **WHEN** `start` settled every story, and moved #280's base before it gave #280 its built line
- **THEN** `start` gives `then` `end`, and `next` gives `then` `end`, `wave` `null`, and an empty `print`

### Requirement: A stop settles the stories that depend on it
When `settle` gives a story a line that is not a built, stacked or `not built` line, the story is `<failed>`, and the command SHALL settle its dependents in the same call. A dependent SHALL be a story of the epic, in this repository and not settled yet, one of whose open blockers is `<failed>` or another dependent, through any number of stories. A blocker SHALL match a story by its key and its label, never by its key alone. A link through an issue outside the epic, or through a story settled before this stop, SHALL make no dependent. Each dependent SHALL get `#<story> <story-name>: not built, it depends on #<failed>, which did not finish`, in the epic's order, right after the line of `<failed>`, naming `<failed>` itself. A story whose base move failed in `start` SHALL settle no dependent: its pull request stays ready, so its dependents can still stack on it. A story that `stack` settles with a `stopped: ` line SHALL settle its dependents, as any other stop does.

#### Scenario: A failed build with two dependents
- **WHEN** #392 is blocked by #391, #393 is blocked by #392, #394 has no open blocker, and `settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>` runs
- **THEN** `print` is the line `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`, then `#392 <story-name>: not built, it depends on #391, which did not finish`, then `#393 <story-name>: not built, it depends on #391, which did not finish`, and #394 is not settled

#### Scenario: A link through an issue outside the epic
- **WHEN** #395 is blocked only by #263, which is not a story of the epic and is blocked by #391, and #391's run stops
- **THEN** #395 gets no `depends on` line

#### Scenario: A blocker in another repository with the same key
- **WHEN** #396 is blocked only by `other-org/tools#391`, and the story #391 of this repository stops
- **THEN** #396 gets no `depends on` line

#### Scenario: A base move that stops
- **WHEN** `start` finds #280's ready pull request #291 on a merged blocker's branch, `gh pr edit 291 --base main` fails with `GraphQL: Resource not accessible`, and #281 is blocked only by #280
- **THEN** `start`'s `print` holds `The base of pull request #291 could not be moved from epic-run-skeleton to main.`, then `#280 epic-run-stacks: stopped: GraphQL: Resource not accessible`, no `depends on` line, and the next `next` gives #281 as a candidate

### Requirement: A backlog error, a failed read or a bad argument stops the command
The command SHALL exit 1 when the backlog cannot answer, with the object that `lets backlog` prints on stdout, every secret redacted.

It SHALL exit 2 on a usage error, with stdout empty. These are the usage errors:

- a call name it does not know;
- a missing or extra argument;
- a settle option missing or doubled;
- `--why` with a value other than `packet` or `glossary`;
- `--worktree` with a settle option that does not take it;
- no record, or a record for another epic;
- a story that the record does not hold, or holds in another repository;
- a story settled already, or, for `picked` and `skipped`, a story whose run has started;
- for `stack`, a story whose run has not started in this epic run;
- a child exit, or a `needs-input` report, that settles nothing.

It SHALL exit 4, with stdout empty, in these cases:

- a `git` or `gh` read fails, except where *The stack call decides the picked story's stack* settles the story;
- a read gives something the call cannot use, such as an item with no open blocker for `--blocked`;
- the record cannot be read, holds another `version`, or cannot be written.

Exit 2 and exit 4 SHALL print one line on stderr that starts `lets go: `. On any exit but 0, the record SHALL be as it was before the call.

#### Scenario: A gh read fails
- **WHEN** the stand-in `gh` fails on `pr list` during `next`
- **THEN** it exits 4, stdout is empty, stderr starts `lets go: ` and names `gh pr list`, and the record is unchanged

#### Scenario: No Project
- **WHEN** no Project is linked to the repository, and `lets go epic start 278` runs
- **THEN** it exits 1, stdout holds `"error":"no-backlog"`, and no record is written

### Requirement: The help says what each call, key and state holds
`lets go epic --help` SHALL name each call, each key of the line, each key of a story's entry, each key and result of `stack`, each state, each value of `then`, each settle option and each exit code.

#### Scenario: The help names the states
- **WHEN** a reader runs `lets go epic --help`
- **THEN** it names `built`, `stacked`, `merged`, `closed`, `another-repository`, `started`, `ready`, `blocked` and `not-ready`, the values `next`, `pick`, `wait` and `end`, and the results `stacked`, `not-stacked` and `settled`, and it does not name `move-bases` or `base-moves`
