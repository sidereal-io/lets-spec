## MODIFIED Requirements

### Requirement: The next call gives the stories that can start now
`next` SHALL read the open pull requests once, and the backlog's candidates once. A story SHALL be met when an open pull request whose head branch is its change name is not a draft and comes from this repository.

The current wave SHALL be the first wave that holds a story not settled yet. A story whose run has started, and that is not settled yet, keeps its wave the current wave. A wave that holds no story not settled yet before its turn SHALL be skipped.

The ready stories SHALL be the stories of the current wave that `lets backlog ready` lists, in its rank order, with these options:

- `--only`: the current wave's stories;
- `--exclude`: every story settled, started or skipped in this epic run;
- `--met-blockers`: every met story;
- `--started`: every story whose change's branch existed at the start.

A story of a later wave SHALL not be a candidate while the current wave holds a story not settled yet.

At each call, before it reads anything from GitHub or the backlog, `next` SHALL read `team.limit` from the lets config in effect in the checkout that it runs in. *team-guidance* says what the limit counts and which values are valid. A story SHALL take one place from its `picked` call until it is settled, also while its child waits for an answer, and while it waits for the epic run to walk its steps. The free places SHALL be the limit less the number of places taken, and never less than none. With no limit, there SHALL always be a free place for every ready story.

The candidates SHALL be the first of the ready stories, in their order, and no more than the free places. So when `lets-go` skips a candidate, the next call can offer another story in its place. A limit that becomes lower than the number of places taken SHALL stop no story: it only holds back the next start.

`next` SHALL give each story that is not settled, not started and not skipped its state from the same candidate read. The state SHALL be `ready` when `lets backlog ready` lists it with those options and every such story in `--only`, also when no place is free for it. Otherwise the state SHALL be `blocked` when the story's last item read has an open blocker that is not a met story of this call, and `not-ready` when it has none. Its reason SHALL be the one that *A story's reason comes from one rule* gives from that item read and the met stories of this call.

On the first `next` call of an epic run that has a wave, `print` SHALL first hold the waves:

- `Waves for #<parent>:`;
- then, for each wave, `Wave <wave>: <wave-stories>`, with the labels of its stories joined by `, `;
- after each wave's line but the first, `#<story> waits for #<other>: <reason>.` for each of its stories, as `lets backlog waves` gives them.

A later call SHALL print no wave line. A record with no wave SHALL print no wave line.

With candidates, `then` SHALL be `pick`. With a ready story and no free place, `candidates` SHALL be `null`, `next` SHALL settle no story, and `then` SHALL be `wait`. With no ready story, `next` SHALL read the item of each story of the current wave that is not settled and not started. It SHALL settle each one, in the epic's order, with `#<story> <story-name>: not built, <reason>`. The reason SHALL be the one that *A story's reason comes from one rule* gives, or `its Status is <status>` when the rule gives none. Then:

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

#### Scenario: A limit of 2 in a wave of three
- **WHEN** the config holds `team.limit: 2`, the one wave holds #280, #281 and #282, all ready with the same Priority, and nothing runs
- **THEN** `next` gives #280 and #281 as candidates, and #282's entry has `"state":"ready"`; after `picked 278 280`, `next` gives only #281

#### Scenario: Every place is taken
- **WHEN** the config holds `team.limit: 2`, `picked` has run for #280 and #281, #282 of the same wave is ready, #283 of the same wave is blocked by #263, and neither #280 nor #281 is settled
- **THEN** `next` gives `then` `wait`, `candidates` `null` and an empty `print`, #282's entry has `"state":"ready"` and `"line":null`, and #283's entry has `"line":null`

#### Scenario: A settled story frees its place
- **WHEN** the config holds `team.limit: 2`, #280 and #281 are picked, #282 of the same wave waits for a place, and `settle 278 281 --done` runs
- **THEN** the next `next` gives #282 as its one candidate, `then` is `pick`, and `wave` has not changed

#### Scenario: Another story in place of a skipped one
- **WHEN** the config holds `team.limit: 1`, `next` gave #281 as its one candidate, #282 of the same wave is ready too, and `skipped 278 281 --why packet` runs
- **THEN** the next `next` gives #282 as its one candidate, and #281 has no line yet

#### Scenario: Every place is taken, and no story is ready
- **WHEN** the config holds `team.limit: 1`, #280 is picked and not settled, and #283, the only other story of the wave, is blocked by #263
- **THEN** `next` settles #283 with `#283 <story-name>: not built, blocked by #263`, and `then` is `wait`

#### Scenario: The limit changes during the run
- **WHEN** the config holds `team.limit: 2`, #280 and #281 are picked, #282 and #283 of the same wave are ready, and the operator then writes `team.limit: 3`
- **THEN** the next `next` gives #282 as its one candidate; with `team.limit: 1` in place of `3`, it gives no candidate, `then` is `wait`, and #280 and #281 have no line

#### Scenario: No limit
- **WHEN** no config file holds `team.limit`, and the wave holds #280, #281 and #282, all ready
- **THEN** `next` gives all three as candidates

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
- a child exit, or a `needs-input` report, that settles nothing;
- for `next`, a lets config or a `team` section that is not valid, as *team-guidance* says. The call SHALL then read nothing from GitHub or the backlog.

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

#### Scenario: A limit that is not valid
- **WHEN** the config holds `team.limit: 0`, and `lets go epic next 278` runs
- **THEN** it exits 2, stdout is empty, stderr starts `lets go: ` and names the config file, `team.limit` and `0`, no `gh` command runs, and the record is unchanged

### Requirement: The help says what each call, key and state holds
`lets go epic --help` SHALL name each call, each key of the line, each key of a story's entry, each key and result of `stack`, each state, each value of `then`, each settle option and each exit code. It SHALL say that `next` offers no more stories than `team.limit` in the lets config allows, and that a `ready` story can wait for a place.

#### Scenario: The help names the states
- **WHEN** a reader runs `lets go epic --help`
- **THEN** it names `built`, `stacked`, `merged`, `closed`, `another-repository`, `started`, `ready`, `blocked` and `not-ready`, the values `next`, `pick`, `wait` and `end`, and the results `stacked`, `not-stacked` and `settled`, it names `team.limit`, and it does not name `move-bases` or `base-moves`
