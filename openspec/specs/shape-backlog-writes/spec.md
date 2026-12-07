# shape-backlog-writes Specification

## Purpose
Says how `lets-shape` writes issues, their Project fields, parents and blockers through `lets backlog`, so that shaping works the same way for every backlog provider and a retried write never makes a duplicate issue.

## Requirements

### Requirement: lets-shape writes the backlog only through lets backlog
`skills/lets-shape/SKILL.md` SHALL create and edit issues, and set Kind, Priority, Size, Status, parents, blockers, the discovery-parent mark and its own assignment, only with `lets backlog create`, `lets backlog edit` and `lets backlog add`. It SHALL hold no `gh issue create`, no `gh issue edit`, no `gh project item-edit`, no `gh project item-add` and no `projectsV2` query. It SHALL read an issue's comment thread with `lets backlog thread <i>` and post its reply with `lets backlog comment <i> --body-file <file>`, as the *Issue comments* reference says, and SHALL hold no `gh issue comment`. It SHALL make the discovery reads with `lets backlog parents`, `lets backlog item <i>` and `lets backlog list`, and close a superseded story with `lets backlog supersede`, as *Discovery reads the backlog through lets backlog* says. It SHALL hold no `gh issue` command and no `gh label` command.

#### Scenario: The skill's commands
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog where`, `lets backlog create`, `lets backlog edit`, `lets backlog add`, `lets backlog comment <i> --body-file <file>`, `lets backlog parents`, `lets backlog list`, `lets backlog supersede` and `--discovery-parent`, and finds no `gh issue`, `gh label`, `gh project item-edit`, `gh project item-add`, `projectsV2` or `in:body`

### Requirement: lets-shape checks the backlog before its first question
`lets-shape` SHALL run `lets backlog where` before it asks the user anything. On `error: no-backlog`, it SHALL say to run the `lets-setup-backlog` skill, and stop. On `error: several-backlogs`, it SHALL list each Project's title and URL, ask the user to unlink all but the backlog, and stop, and SHALL never pick one. On any other error, it SHALL show the error's message and stop.

#### Scenario: No backlog
- **WHEN** a user runs `lets-shape` with the idea `add a --quiet flag to lets sync`, and `lets backlog where` returns `error: no-backlog`
- **THEN** `lets-shape` says to run `lets-setup-backlog`, asks no question and writes nothing

### Requirement: Shape one issue reads and writes through lets backlog
In Shape one issue, `lets-shape` SHALL search open issue titles with `lets backlog find <words>`, and read a named or confirmed issue with `lets backlog item <i>`. When that issue's `kind`, `priority`, `size` and `status` fields are all null, it SHALL put the issue on the backlog with `lets backlog add <i>`. After the user confirms the packet, it SHALL write a new issue with one `lets backlog create`, with `--kind`, `--priority`, `--size` and `--status Todo`, and with `--parent` and `--blocked-by` when the issue has them. It SHALL write an existing issue with one `lets backlog edit <i>`, with `--title`, `--body-file`, `--kind`, `--priority`, `--size` and `--status Todo`. A later body change after the thread is fetched again SHALL be one `lets backlog edit <i> --body-file <file>`.

#### Scenario: A new bug
- **WHEN** the user confirms a new Bug packet with Priority Must and Size S
- **THEN** `lets-shape` runs one `lets backlog create` with `--kind Bug --priority Must --size S --status Todo`

#### Scenario: A split-off story
- **WHEN** `lets-brainstorm` sends a split-off story to Shape one issue with the parent #52 and the blocker #137, and the user confirms its packet
- **THEN** `lets-shape` runs one `lets backlog create` with `--parent 52 --blocked-by 137`

### Requirement: lets-shape retries a failed write with the same command
When `lets backlog create` or `lets backlog edit` returns `result: failed`, `lets-shape` SHALL stop, and tell the user which write failed, from its `write` field, and the backend's error, from its `message` field. To retry, it SHALL run the same command again; it SHALL never search for the issue itself, and never create it another way. When `create` returns `result: found`, it SHALL tell the user that the issue already existed and that lets reused it, naming its `label` field. When `create` returns `result: several`, it SHALL list the issues and ask the user which one is this work, and SHALL make no write until the user answers. When the user names one, `lets-shape` SHALL run `lets backlog edit <key>` with every option of the `create` except `--title`, `--body-file` and `--discovery-parent`, so the issue's title and body stay as they are and it gets no mark before Ingest checks it, and SHALL go on with that key as it would after `result: found`. When the user names none, it SHALL ask for another title and run `create` again with it.

#### Scenario: The user picks one of several
- **WHEN** `lets backlog create --title 't' --body-file packet.md --kind Story --priority Must --size S --status Todo --parent 52` returns `result: several` with #200 and #301, and the user says #301 is this work
- **THEN** `lets-shape` runs `lets backlog edit 301 --kind Story --priority Must --size S --status Todo --parent 52`, with no `--title` and no `--body-file`

#### Scenario: The user picks one of several discovery parents
- **WHEN** Ingest's `lets backlog create --title 'Epic: plugin backlog' --body-file parent.md --kind Epic --discovery-parent` returns `result: several` with #200 and #301, and the user says #301 is this work
- **THEN** `lets-shape` runs `lets backlog edit 301 --kind Epic`, with no `--title`, no `--body-file` and no `--discovery-parent`, then reads #301 with `lets backlog item 301` and marks it only as Ingest says for `result: found`

#### Scenario: A retry after a failed Size write
- **WHEN** `lets backlog create` made #390 and returned `write: size`, and the user asks `lets-shape` to retry
- **THEN** `lets-shape` runs the same `lets backlog create` command, says that #390 already existed and was reused, and creates no second issue

### Requirement: Discovery creates its parent and its stories with lets backlog create
At Ingest, `lets-shape` SHALL create the run's map from the discovery template, when the file is missing, before it writes the parent, so a later run that resumes the parent finds the map its `Map:` line names. It SHALL then create the parent issue with `lets backlog create --title 'Epic: <capability>' --body-file <file> --kind Epic --discovery-parent`. When that returns `result: found`, `create` has not marked the issue. `lets-shape` SHALL read it with `lets backlog item <key>`, and SHALL go on with it only when its `state` field is `OPEN` and its body's `Input:` line names this run's input. It SHALL then mark it with `lets backlog edit <key> --discovery-parent` before any other write to it, unless the user said no to marking that issue, in this run's marking question or in the `## Answers` section that settles that question. In that case `lets-shape` SHALL write nothing to the issue, stop, and ask the user, with no recommendation: `<label> <title> is this input's parent, and you said no to marking it. Mark it and go on with it?` On a yes it SHALL mark the issue and go on; on anything else it SHALL write nothing and stop. When the issue is closed, or its `Input:` line names another input, or it has none, the issue is not this run's open parent: `lets-shape` SHALL name it to the user, say that `create` gave it the Kind Epic, mark nothing, write nothing more to it, and ask for another capability name for the title. In Phase 5, it SHALL create each story with one `lets backlog create`, with `--kind Story`, its Priority, its Size, `--status Todo`, `--parent <parent>`, and `--blocked-by` naming the stories that block it, blockers first, and without `--discovery-parent`. When the whole run fits one story, it SHALL turn the parent into that story with one `lets backlog edit <parent>`, with `--title`, `--body-file`, `--kind Story`, its Priority, its Size and `--status Todo`; the parent keeps its mark.

#### Scenario: Ingest marks the new parent
- **WHEN** Ingest for the idea `rewrite the backlog around a plugin model` creates its parent
- **THEN** `lets-shape` runs `lets backlog create --title 'Epic: <capability>' --body-file <file> --kind Epic --discovery-parent`

#### Scenario: Ingest finds another run's parent
- **WHEN** Ingest for the input `returns-prd.md` runs `lets backlog create --title 'Epic: Returns' …`, and it returns `result: found` with #250, whose `Input:` line names `#240` and which does not carry the mark
- **THEN** `lets-shape` names #250 to the user, runs no `lets backlog edit 250`, and asks for another capability name; #250 still does not carry the mark

#### Scenario: Ingest finds a closed issue
- **WHEN** Ingest's `create` returns `result: found` with #200, which is closed and whose `Input:` line names this run's input
- **THEN** `lets-shape` names #200 to the user, runs no `lets backlog edit 200`, and asks for another capability name

#### Scenario: Ingest finds its own parent from an earlier try
- **WHEN** an earlier try's `create` made #390 for the idea `rewrite the backlog around a plugin model` and failed with `write: discovery-parent`, and Ingest's `create` for the same idea returns `result: found` with #390, whose `Input:` line names that idea
- **THEN** `lets-shape` runs `lets backlog edit 390 --discovery-parent` before any other write to #390, and goes on with #390

#### Scenario: Ingest finds a parent the user declined to mark
- **WHEN** the user said no to marking #52 in this run, and Ingest's `create` returns `result: found` with #52, whose `Input:` line names this run's input
- **THEN** `lets-shape` writes nothing to #52, stops, and asks `#52 <title> is this input's parent, and you said no to marking it. Mark it and go on with it?` with no recommendation

#### Scenario: Two stories, one blocked
- **WHEN** the user confirms a Phase 5 table for the parent #300 with the story A and the story B, which A blocks
- **THEN** `lets-shape` runs `lets backlog create` for A, then for B with `--parent 300` and `--blocked-by` naming A's key, and passes `--discovery-parent` to neither

#### Scenario: The run fits one story
- **WHEN** the user confirms a Phase 5 table that makes the parent #300 one story with Priority Should and Size M
- **THEN** `lets-shape` runs one `lets backlog edit 300` with `--kind Story --priority Should --size M --status Todo`, and creates no issue

### Requirement: Discovery writes the parent's body with lets backlog edit
Every write `lets-shape` makes to a parent issue's body SHALL be `lets backlog edit <parent> --body-file <file>`: each phase's checkpoint and status line, the empty epic's body at Ingest, a point taken into the parent, a parent's new `Map:` line, and Finalize's removal of the status line. The write of the empty epic's body at Ingest SHALL also pass `--discovery-parent`, so the epic becomes its own discovery parent in the same command.

#### Scenario: A phase checkpoint
- **WHEN** the user confirms the Personas phase for the parent #300
- **THEN** `lets-shape` writes #300's body, with `Discovery status: in-progress — next phase: journey-map`, by `lets backlog edit 300 --body-file <file>`

#### Scenario: An empty epic at Ingest
- **WHEN** the input is the empty epic #263, and the user confirms its parent text at Ingest
- **THEN** `lets-shape` runs `lets backlog edit 263 --body-file <file> --discovery-parent`

### Requirement: Revision mode sets a Priority with lets backlog edit
When Revision mode changes an existing story's priority, `lets-shape` SHALL update the story's MoSCoW line and set its Priority with `lets backlog edit <i>`, and SHALL write no other field.

#### Scenario: A story moves from Should to Must
- **WHEN** the user agrees in Revision mode that #390 is now Must
- **THEN** `lets-shape` runs `lets backlog edit 390` with `--priority Must` and a body whose MoSCoW line says Must, with its reason, and with no `--status`

### Requirement: The glossary handoff writes through lets backlog
When the user chooses a documentation pull request, `lets-shape` SHALL create its Chore with one `lets backlog create`, with `--kind Chore`, a Priority, a Size, `--assign-self` and `--status 'In Progress'`. When that command returns `result: failed`, `lets-shape` SHALL tell the user the setup is incomplete, and SHALL finish it by running the same command again, never by creating a second issue. When the user agrees to blocker links, `lets-shape` SHALL add each with `lets backlog edit <dependent> --blocked-by <owner>`.

#### Scenario: The documentation Chore
- **WHEN** the user chooses a documentation pull request for the definitions of #390
- **THEN** `lets-shape` runs one `lets backlog create` with `--kind Chore`, `--assign-self` and `--status 'In Progress'`

#### Scenario: A blocker link
- **WHEN** the user agrees that #391 needs the definitions owned by #390
- **THEN** `lets-shape` runs `lets backlog edit 391 --blocked-by 390`

### Requirement: A discovery map links issues through the issues page lets backlog names
`lets-shape` SHALL take the address of the repository's issues page from the `issuesUrl` field that `lets backlog where` prints. A journey stage SHALL link its issue as `[#<n>](<issuesUrl>/<n>)`, and the map's `## Backlog` section SHALL be a single link to `issuesUrl`.

#### Scenario: A gap stage
- **WHEN** `lets backlog where` prints `"issuesUrl": "https://github.com/acme/app/issues"`, and Finalize links a gap stage to #390
- **THEN** the stage ends with `gap ([#390](https://github.com/acme/app/issues/390))`

### Requirement: Discovery reads the backlog through lets backlog
`lets-shape` SHALL make each discovery read with one `lets backlog` command:

- *Locate the discovery*, for an input: `lets backlog parents`, keeping each entry of its `parents` field whose `Input:` line, read from its `body` field, names this input, and each entry that is the input itself.
- *Locate the discovery*, with no input: `lets backlog parents`, keeping each entry of its `parents` field whose `body` field says `Discovery status: in-progress`.
- *Add a second product*: `lets backlog parents`, as the `discovery-maps` capability says.
- Ingest, for an issue input: `lets backlog item <i>`, for the issue's title and body.
- Phase 5, before it cuts the stories: `lets backlog list`, to find an open, unassigned story that the work fits.
- Revision mode: `lets backlog list`, for the shipped and open stories, and for the closed issues: an issue whose `state` field is `CLOSED`. A map's link is stale when its target equals the `url` field of a closed issue.

`lets-shape` SHALL never resume, finish, retarget or edit as a parent an entry of the `unmarked` field, or an issue that `parents` does not list. The skill SHALL hold no limit on the number of issues for any of these reads.

#### Scenario: No input and one run in progress
- **WHEN** a user runs `lets-shape` with no input, and the `parents` field of `lets backlog parents` holds #300, whose `body` holds `> Discovery status: in-progress — next phase: moscow`, and #278, whose `body` has no status line
- **THEN** `lets-shape` resumes #300 at MoSCoW, and does not resume #278

#### Scenario: A parent named by the input's URL
- **WHEN** the input is `#180`, and the `parents` field holds #300, whose `body` holds `> Input: https://github.com/acme/app/issues/180` and `> Discovery status: in-progress — next phase: personas`
- **THEN** `lets-shape` resumes #300 at Personas, and creates no second parent

#### Scenario: An unmarked issue is not resumed
- **WHEN** the input is `#180`, the user said no to marking the older parents, and the `unmarked` field holds #52, whose `body` holds `> Discovery status: in-progress` and `> Input: #180`
- **THEN** `lets-shape` does not resume #52

#### Scenario: An issue input at Ingest
- **WHEN** discovery runs from Ingest for the input `#180`
- **THEN** `lets-shape` reads #180 with `lets backlog item 180`

#### Scenario: A stale link in Revision mode
- **WHEN** `openspec/discovery.md` links `https://github.com/acme/app/issues/250` and `https://github.com/acme/app/issues/251`, and `lets backlog list` returns #250 with `"state": "CLOSED"` and `"url": "https://github.com/acme/app/issues/250"`, and #251 with `"state": "OPEN"`
- **THEN** Revision mode re-checks the stage that links #250 against the code, and does not count the link to #251 as stale

#### Scenario: A plugin's closed issue
- **WHEN** a map links `https://tracker.example/browse/ACME-250`, and `lets backlog list` returns `ACME-250` with `"state": "CLOSED"` and that `url`
- **THEN** Revision mode counts that link as stale

### Requirement: lets-shape reads the backlog list from a saved file
`lets-shape` SHALL never read `lets backlog list` from the command's own output. It SHALL save stdout to a file in `.workspace/`, and SHALL stop when the command exits nonzero, showing the `message` field from the file, or saying that the command printed nothing. It SHALL then print from the file a compact table of every issue, without bodies: the `key` field, the `state` field, the `closedAs` field, the `assignees` field, the `parent` field and the `title` field, with a short `node -e` script. It SHALL cut each title in the table to its first 120 characters, print the table in pages of at most 100 rows, and read every page before it acts on the table; it reads a whole title from the saved file when it needs one. Phase 5 SHALL search the saved bodies for the new work's key terms, such as paths, command names and nouns from its scope, and read in full each issue whose body matches; it SHALL use `lets backlog item <key>` when it needs one issue's body. The skill SHALL pipe no output into `jq`.

#### Scenario: A large backlog
- **WHEN** `lets backlog list` prints 705 KB on one line for 390 issues, and Phase 5 cuts stories for a change to `lets backlog waves`
- **THEN** `lets-shape` saves the output to a file in `.workspace/`, prints one table row for each issue in four pages of at most 100 rows, reads all four pages, and reads in full each issue whose body names `lets backlog waves` or `waves.ts`

#### Scenario: The list fails
- **WHEN** `lets backlog list` exits 1 and the saved file holds `"error": "backend-failed"` with a `message` that holds `HTTP 502`
- **THEN** `lets-shape` shows `HTTP 502`, stops, and cuts no story

### Requirement: A failed discovery read stops lets-shape
When `lets backlog parents`, `lets backlog item <i>` or `lets backlog list` returns an `error` field during discovery, `lets-shape` SHALL stop and write nothing more. On `error: no-backlog`, it SHALL say to run the `lets-setup-backlog` skill. On any other error, it SHALL show the error's `message` field. It SHALL never go on as if the read had found no issue: a run that cannot list the parents could start a second discovery for an input that has one.

#### Scenario: The parent list is incomplete
- **WHEN** the input is the idea `rewrite the backlog around a plugin model`, and `lets backlog parents` returns `"error": "backend-failed"` with a `message` that says the read is incomplete
- **THEN** `lets-shape` shows that message, stops, asks no question and creates no parent

### Requirement: Older parents are marked only with the user's yes
When the `unmarked` field of `lets backlog parents` is not empty, `lets-shape` SHALL ask the user, before it matches any parent to its input, this confirmation question, with no recommendation: `Mark these open issues as discovery parents: <list>?`, where `<list>` holds each entry of the `unmarked` field as its label and title, in the field's order, separated by `; `. It SHALL ask it at most once in a run, and never when its `## Answers` section settles it. On a yes, it SHALL run `lets backlog edit <i> --discovery-parent` for each entry, in order, then run `lets backlog parents` again and use that result. When an edit returns `result: failed`, it SHALL stop, and name each entry it has not marked. On a no, it SHALL mark nothing and use none of them. `lets-shape` SHALL then write nothing to an issue the user said no to marking, unless the user says yes to `<label> <title> is this input's parent, and you said no to marking it. Mark it and go on with it?`. It SHALL ask that question with no recommendation when Ingest's `create` finds such an issue, as *Discovery creates its parent and its stories with lets backlog create* says, and when *Locate the discovery* finds that the input is such an issue, an empty epic included, before it takes any path. On a yes to that question for the input, it SHALL mark the issue, run `lets backlog parents` again and pick the path again; on anything else it SHALL write nothing and stop. `skills/lets-shape/SKILL.md` SHALL hold both questions as written. `lets-setup-backlog`'s check SHALL run `lets backlog parents` and, when the `unmarked` field is not empty, ask the same question and mark on a yes in the same way.

#### Scenario: Two older parents, and a yes
- **WHEN** `lets backlog parents` lists #52 `Epic: support multiple backlog programs through adapters` and #65 `Epic: one guided setup for a repository` in its `unmarked` field, and the user says yes
- **THEN** `lets-shape` runs `lets backlog edit 52 --discovery-parent` and `lets backlog edit 65 --discovery-parent`, reads `lets backlog parents` again, and finds #52 and #65 in its `parents` field

#### Scenario: A no
- **WHEN** `lets backlog parents` lists #52 in its `unmarked` field, and the user says no
- **THEN** `lets-shape` writes nothing to #52, does not resume or retarget it, and does not ask again in this run

#### Scenario: An empty epic the user declined to mark
- **WHEN** a user runs `lets-shape #263`, `lets backlog parents` lists #263 in its `unmarked` field, the user says no to marking it, and `lets backlog item 263` returns Kind Epic and no sub-issues
- **THEN** `lets-shape` writes nothing to #263, does not run Ingest on it, stops, and asks `#263 <title> is this input's parent, and you said no to marking it. Mark it and go on with it?` with no recommendation

#### Scenario: A resumed step with the answer
- **WHEN** the shape step resumes with an `## Answers` section that answers `Mark these open issues as discovery parents: #52 Epic: support multiple backlog programs through adapters?` with no
- **THEN** `lets-shape` asks no marking question and marks nothing

#### Scenario: The setup check
- **WHEN** a user runs `lets-setup-backlog`'s check, and `lets backlog parents` lists #52 in its `unmarked` field
- **THEN** the check names #52 and asks the marking question, and runs no edit before a yes

### Requirement: Resume mode and Finalize finish a parent's setup
Before Resume mode continues a parent, and before Finalize writes to one, `lets-shape` SHALL read the parent with `lets backlog item <parent>`. When its `kind` field is not `Epic`, which is also the case for an issue that is not on the Project, `lets-shape` SHALL run `lets backlog edit <parent> --kind Epic` before it goes on; that edit puts the issue on the Project too. The one exception is a parent that Phase 5 turned into one story: its `kind` field is `Story` and its title no longer starts with `Epic: `, and its Kind SHALL stay. When the edit returns `result: failed`, `lets-shape` SHALL stop, and tell the user the `write` field and the `message` field. When the read or the edit returns an `error` field, it SHALL stop as *A failed discovery read stops lets-shape* says.

#### Scenario: A parent whose Project add failed
- **WHEN** `openspec/discovery.md` did not exist before Ingest, Ingest's `create` made #390 with the mark and `Map: openspec/discovery.md` and failed with `write: add`, the run stopped, a later run resumes #390 at Personas, and `lets backlog item 390` returns `"kind": null`
- **THEN** `openspec/discovery.md` exists, and `lets-shape` runs `lets backlog edit 390 --kind Epic` and then asks the Personas questions

#### Scenario: A parent set up whole
- **WHEN** Resume mode picks up #300, and `lets backlog item 300` returns `"kind": "Epic"`
- **THEN** `lets-shape` runs no `lets backlog edit 300 --kind Epic`

#### Scenario: The one story at Finalize
- **WHEN** Phase 5 turned #300 into one story titled `one-story — the whole run`, and Finalize reads `lets backlog item 300`, which returns `"kind": "Story"`
- **THEN** `lets-shape` leaves #300's Kind as Story

### Requirement: Revision mode closes a superseded story with lets backlog supersede
When the user agrees in Revision mode that a story is superseded, `lets-shape` SHALL close it with one `lets backlog supersede <i> --by <m> --reason <reason>`, where `<m>` is the story that supersedes it and `<reason>` is one line. When the command returns `result: failed`, `lets-shape` SHALL stop, and tell the user which write failed, from its `write` field, and the backend's error, from its `message` field. To retry, it SHALL run the same command again. When the command returns an `error` field, `lets-shape` SHALL stop and show its `message` field.

#### Scenario: A story superseded by another
- **WHEN** the user agrees in Revision mode that #302 is superseded by #391, because it was merged into the plugin story
- **THEN** `lets-shape` runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`, and runs no `gh issue close`

#### Scenario: The close fails
- **WHEN** `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'` returns `result: failed` with `write: close` and a `message` of `HTTP 502`
- **THEN** `lets-shape` stops, and tells the user that the close of #302 failed with `HTTP 502`

#### Scenario: The state cannot be read
- **WHEN** `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'` returns `error: backend-failed` with a `message` of `HTTP 503`
- **THEN** `lets-shape` stops, and shows `HTTP 503`
