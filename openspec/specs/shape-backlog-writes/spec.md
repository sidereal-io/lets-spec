# shape-backlog-writes Specification

## Purpose
Says how `lets-shape` writes issues, their Project fields, parents and blockers through `lets backlog`, so that shaping works the same way for every backlog provider and a retried write never makes a duplicate issue.

## Requirements

### Requirement: lets-shape writes the backlog only through lets backlog
`skills/lets-shape/SKILL.md` SHALL create and edit issues, and set Kind, Priority, Size, Status, parents, blockers, the discovery-parent mark and its own assignment, only with `lets backlog create`, `lets backlog edit` and `lets backlog add`. It SHALL hold no `gh issue create`, no `gh issue edit`, no `gh project item-edit`, no `gh project item-add` and no `projectsV2` query. It SHALL read an issue's comment thread with `lets backlog thread <i>` and post its reply with `lets backlog comment <i> --body-file <file>`, as the *Issue comments* reference says, and SHALL hold no `gh issue comment`. It SHALL make the discovery reads with `lets backlog parents`, `lets backlog item <i>`, `lets backlog list`, `lets backlog list --after <key>` and `lets backlog list --match <term>`, and close a superseded story with `lets backlog supersede`, as *Discovery reads the backlog through lets backlog* says. It SHALL hold no `gh issue` command and no `gh label` command.

#### Scenario: The skill's commands
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog where`, `lets backlog create`, `lets backlog edit`, `lets backlog add`, `lets backlog comment <i> --body-file <file>`, `lets backlog parents`, `lets backlog list --after <key>`, `lets backlog list --match <term>`, `lets backlog supersede` and `--discovery-parent`, and finds no `lets backlog list --page`, `lets backlog unmarked`, `gh issue`, `gh label`, `gh project item-edit`, `gh project item-add`, `projectsV2` or `in:body`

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
At Ingest, `lets-shape` SHALL create the run's map from the discovery template, when the file is missing, before it writes the parent, so a later run that resumes the parent finds the map its `Map:` line names. It SHALL then create the parent issue with `lets backlog create --title 'Epic: <capability>' --body-file <file> --kind Epic --discovery-parent`. When that returns `result: found`, `create` has not marked the issue. `lets-shape` SHALL read it with `lets backlog item <key>`. It is this run's parent from an earlier try only when its `state` field is `OPEN`, its body's `Input:` line names this run's input, and its body's status line says `next phase: personas`, the status line Ingest writes. Then `lets-shape` SHALL mark it, and SHALL go on with it. When its body is the text the user confirmed, it SHALL run `lets backlog edit <key> --discovery-parent`. When its body differs, it SHALL run one `lets backlog edit <key> --body-file <file> --discovery-parent` with the confirmed text, which writes the body before the mark, so the issue carries the mark only once its body is right. In every other case, the issue is not this run's open parent: it is closed, its `Input:` line names another input or it has none, or its status line is missing or names another phase, as in an older discovery of the same input that went past Ingest or finished. `lets-shape` SHALL then name it to the user, say that `create` gave it the Kind Epic, mark nothing, write nothing more to it, and ask for another capability name for the title. In Phase 5, it SHALL create each story with one `lets backlog create`, with `--kind Story`, its Priority, its Size, `--status Todo`, `--parent <parent>`, and `--blocked-by` naming the stories that block it, blockers first, and without `--discovery-parent`. When the whole run fits one story, it SHALL turn the parent into that story with one `lets backlog edit <parent>`, with `--title`, `--body-file`, `--kind Story`, its Priority, its Size and `--status Todo`; the parent keeps its mark.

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
- **WHEN** an earlier try's `create` made #390 for the idea `rewrite the backlog around a plugin model` and failed with `write: discovery-parent`, and Ingest's `create` for the same idea returns `result: found` with #390, whose `Input:` line names that idea, whose status line says `next phase: personas`, and whose body is the text the user just confirmed
- **THEN** `lets-shape` runs `lets backlog edit 390 --discovery-parent` and no other write to #390, and goes on with #390

#### Scenario: Ingest finds its own parent with an older body
- **WHEN** Ingest's `create` returns `result: found` with open #390, whose `Input:` line names this run's input, whose status line says `next phase: personas`, and whose body differs from the text the user just confirmed
- **THEN** `lets-shape` runs one `lets backlog edit 390 --body-file <file> --discovery-parent` with the confirmed text

#### Scenario: Ingest finds an older discovery of the same input
- **WHEN** Ingest's `create` for the idea `rewrite the backlog around a plugin model` returns `result: found` with open #52, which does not carry the mark, whose `Input:` line names that idea and whose status line says `next phase: moscow`
- **THEN** `lets-shape` names #52 to the user, runs no `lets backlog edit 52`, and asks for another capability name; #52 still does not carry the mark and its body is unchanged

#### Scenario: Ingest finds a finished discovery of the same input
- **WHEN** Ingest's `create` returns `result: found` with open #53, whose `Input:` line names this run's input and whose body has no status line
- **THEN** `lets-shape` names #53 to the user, runs no `lets backlog edit 53`, and asks for another capability name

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
- Phase 5, before it cuts the stories: `lets backlog list` and `lets backlog list --match <term>`, each read to its last page, to find an open, unassigned story that the work fits.
- Revision mode: `lets backlog list`, read to its last page, for the shipped and open stories, and for the closed issues: an issue whose `state` field is `CLOSED`. A map's link is stale when its target equals the `url` field of a closed issue.

`lets-shape` SHALL never resume, finish, retarget or edit as a parent an issue that `parents` does not list, with two exceptions, both writes of Ingest that give an issue the mark: the empty epic's edit with `--discovery-parent`, as *Discovery writes the parent's body with lets backlog edit* says, and the mark of its own earlier try, as *Discovery creates its parent and its stories with lets backlog create* says. It SHALL not run `lets backlog unmarked`, and SHALL not ask whether to mark older parents. The skill SHALL hold no limit on the number of issues for any of these reads.

#### Scenario: No input and one run in progress
- **WHEN** a user runs `lets-shape` with no input, and the `parents` field of `lets backlog parents` holds #300, whose `body` holds `> Discovery status: in-progress — next phase: moscow`, and #278, whose `body` has no status line
- **THEN** `lets-shape` resumes #300 at MoSCoW, and does not resume #278

#### Scenario: A parent named by the input's URL
- **WHEN** the input is `#180`, and the `parents` field holds #300, whose `body` holds `> Input: https://github.com/acme/app/issues/180` and `> Discovery status: in-progress — next phase: personas`
- **THEN** `lets-shape` resumes #300 at Personas, and creates no second parent

#### Scenario: An issue without the mark is not resumed
- **WHEN** the input is `#180`, and open #52, without the mark, holds `> Discovery status: in-progress` and `> Input: #180`, so `lets backlog parents` does not list it
- **THEN** `lets-shape` does not resume #52, and asks no question about marking it

#### Scenario: An issue input at Ingest
- **WHEN** discovery runs from Ingest for the input `#180`
- **THEN** `lets-shape` reads #180 with `lets backlog item 180`

#### Scenario: A stale link in Revision mode
- **WHEN** `openspec/discovery.md` links `https://github.com/acme/app/issues/250` and `https://github.com/acme/app/issues/251`, and a page of `lets backlog list` returns #250 with `"state": "CLOSED"` and `"url": "https://github.com/acme/app/issues/250"`, and #251 with `"state": "OPEN"`
- **THEN** Revision mode re-checks the stage that links #250 against the code, and does not count the link to #251 as stale

#### Scenario: A plugin's closed issue
- **WHEN** a map links `https://tracker.example/browse/ACME-250`, and a page of `lets backlog list` returns `ACME-250` with `"state": "CLOSED"` and that `url`
- **THEN** Revision mode counts that link as stale

### Requirement: lets-shape reads the backlog list a page at a time
Before it acts on the backlog list, `lets-shape` SHALL read every page of it: `lets backlog list`, then `lets backlog list --after <key>` with the `next` field of the page before, until a page's `next` field is null. Phase 5 SHALL also run `lets backlog list --match <term>` with the new work's key terms, such as paths, command names and nouns from its scope, one `--match` for each term, read every page of it the same way, with the same `--match` options and `--after <key>`, and read in full each issue it returns with `lets backlog item <key>`. When any of these reads exits with a code other than 0, `lets-shape` SHALL stop and cut no story: it SHALL show the `message` field when stdout holds one, and the command's stderr otherwise. The skill SHALL save no list to a file, run no script over it, and pipe no output into `jq`.

#### Scenario: A large backlog
- **WHEN** Phase 5 cuts stories for a change to `lets backlog waves`, `lets backlog list` returns 100 issues and `"next": "180"`, `lets backlog list --after 180` returns 100 issues and `"next": "290"`, `lets backlog list --after 290` returns 100 issues and `"next": "385"`, and `lets backlog list --after 385` returns 5 issues and `"next": null`
- **THEN** `lets-shape` runs those four commands, runs no fifth, runs `lets backlog list --match 'lets backlog waves' --match waves.ts`, and reads each issue that returns with `lets backlog item <key>`

#### Scenario: The list fails
- **WHEN** `lets backlog list --after 180` exits 1 with `"error": "backend-failed"` and a `message` that holds `HTTP 502`
- **THEN** `lets-shape` shows `HTTP 502`, stops, and cuts no story

#### Scenario: A list read that prints nothing
- **WHEN** `lets backlog list --after 180` exits 2 with nothing on stdout and a usage error on stderr
- **THEN** `lets-shape` shows the usage error, stops, and cuts no story

### Requirement: A failed discovery read stops lets-shape
When `lets backlog parents`, `lets backlog item <i>` or a `lets backlog list` command returns an `error` field during discovery, or a `lets backlog list` command exits with a code other than 0, `lets-shape` SHALL stop and write nothing more. On `error: no-backlog`, it SHALL say to run the `lets-setup-backlog` skill. On any other error, it SHALL show the error's `message` field. It SHALL never go on as if the read had found no issue: a run that cannot list the parents could start a second discovery for an input that has one.

#### Scenario: The parent list is incomplete
- **WHEN** the input is the idea `rewrite the backlog around a plugin model`, and `lets backlog parents` returns `"error": "backend-failed"` with a `message` that says the read is incomplete
- **THEN** `lets-shape` shows that message, stops, asks no question and creates no parent

### Requirement: Older parents are marked only with the user's yes
`lets-setup-backlog`'s check SHALL run `lets backlog unmarked` after its field check. When the `unmarked` field is not empty, it SHALL ask the user this confirmation question, with no recommendation: `Mark these open issues as discovery parents: <list>?`, where `<list>` holds each entry of the `unmarked` field as its label and title, in the field's order, separated by `; `. On a yes, it SHALL run `lets backlog edit <i> --discovery-parent` for each entry, in order. When an edit returns `result: failed` or an `error` field, it SHALL stop, and name each entry it has not marked, with the `message` field. On anything else, it SHALL mark nothing. When `lets backlog unmarked` returns an `error` field, the check SHALL show its `message` field and mark nothing. No other skill SHALL run `lets backlog unmarked` or ask this question.

#### Scenario: Two older parents, and a yes
- **WHEN** a user runs `lets-setup-backlog`'s check, `lets backlog unmarked` lists #52 `Epic: support multiple backlog programs through adapters` and #65 `Epic: one guided setup for a repository`, and the user says yes
- **THEN** the check asks `Mark these open issues as discovery parents: #52 Epic: support multiple backlog programs through adapters; #65 Epic: one guided setup for a repository?`, runs `lets backlog edit 52 --discovery-parent` and `lets backlog edit 65 --discovery-parent`, and a later `lets backlog parents` lists #52 and #65

#### Scenario: An edit stops the marking
- **WHEN** the user says yes to marking #52 and #65, and `lets backlog edit 52 --discovery-parent` returns `"error": "not-found"`
- **THEN** the check runs no edit of #65, and names #52 and #65 as not marked, with the `message` field

#### Scenario: A no
- **WHEN** a user runs `lets-setup-backlog`'s check, `lets backlog unmarked` lists #52, and the user says no
- **THEN** the check runs no edit, and #52 stays without the mark

#### Scenario: No older parents
- **WHEN** a user runs `lets-setup-backlog`'s check, and `lets backlog unmarked` returns `"unmarked": []`
- **THEN** the check asks no marking question

#### Scenario: Discovery asks nothing about marking
- **WHEN** a user runs `lets-shape` on an idea, and open #52, without the mark, has an opening quote block with an `Input:` line
- **THEN** `lets-shape` runs no `lets backlog unmarked`, asks no marking question, and does not use #52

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

### Requirement: Shape one issue gives an issue a new change name when its pull request closed or merged
In Shape one issue, for an existing open issue, `lets-shape` SHALL run `lets go change-name --issue <i>` after it reads the issue, also when the user later confirms that the packet stands unchanged. Shape one issue SHALL also take an open issue that has a packet when `lets go request` stopped on it with the reason `reshaped`. When the line's `rename` is true, `lets-shape` SHALL propose a new change name before it shows the packet: lower-case kebab-case, saying the issue's new scope, and not the old name with a number added. It SHALL check each proposed name with `lets go change-name --name <name>`, and show the user only a name whose `usable` is true. The new title SHALL be the new name, ` — `, and the rest of the old title or of the new packet's title. The new title SHALL be part of what step 7 shows, under the same one yes. When the packet changes, the title SHALL go in the same `lets backlog edit <i>` as the body. When the user confirms that the packet stands unchanged, `lets-shape` SHALL write only the title, with `lets backlog edit <i> --title '<title>'`, and leave the body and the Project fields as they are. When `rename` is false, the title SHALL keep its change name. When `lets go change-name` exits with a code other than 0, `lets-shape` SHALL stop and write nothing: it SHALL show the `message` field when stdout holds one, and the command's stderr otherwise. Revision mode SHALL not run `lets go change-name`.

#### Scenario: A reshaped issue gets a new name
- **WHEN** the user shapes again open issue #374, titled `test-step — the test writer writes the failing tests`, whose pull request `test-step` was closed, and `lets go change-name --name test-writer-step` prints `usable` true
- **THEN** step 7 shows the title `test-writer-step — the test writer writes the failing tests`, and after the user's yes `lets-shape` runs one `lets backlog edit 374` with `--title 'test-writer-step — the test writer writes the failing tests'` and the packet's other options

#### Scenario: The packet stands unchanged
- **WHEN** the user comes back to #374 after `lets go request` stopped with `reshaped`, the packet was already rewritten, and the user confirms that it stands unchanged
- **THEN** after the user's yes to the new title, `lets-shape` runs `lets backlog edit 374 --title '<title>'` with no other option

#### Scenario: A proposed name is in use
- **WHEN** `lets go change-name --name test-writer-step` prints `usable` false
- **THEN** `lets-shape` does not show that name to the user, and proposes and checks another

#### Scenario: The pull request is open
- **WHEN** the issue's change name has an open pull request, and `lets go change-name --issue <i>` prints `rename` false
- **THEN** `lets-shape` keeps the title's change name

#### Scenario: The check fails
- **WHEN** `lets go change-name --issue 374` exits 4
- **THEN** `lets-shape` shows its stderr, stops, and writes nothing
