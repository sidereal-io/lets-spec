# shape-backlog-writes Specification

## Purpose
Says how `lets-shape` writes issues, their Project fields, parents and blockers through `lets backlog`, so that shaping works the same way for every backlog provider and a retried write never makes a duplicate issue.

## Requirements

### Requirement: lets-shape writes the backlog only through lets backlog
`skills/lets-shape/SKILL.md` SHALL create and edit issues, and set Kind, Priority, Size, Status, parents, blockers and its own assignment, only with `lets backlog create`, `lets backlog edit` and `lets backlog add`. It SHALL hold no `gh issue create`, no `gh issue edit`, no `gh project item-edit`, no `gh project item-add` and no `projectsV2` query. It SHALL read an issue's comment thread with `lets backlog thread <i>` and post its reply with `lets backlog comment <i> --body-file <file>`, as the *Issue comments* reference says, and SHALL hold no `gh issue comment`. The `gh` calls left in the skill are the discovery reads and the close that #380 moves.

#### Scenario: The skill's commands
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog where`, `lets backlog create`, `lets backlog edit`, `lets backlog add` and `lets backlog comment <i> --body-file <file>`, and finds no `gh issue create`, `gh issue edit`, `gh issue comment`, `gh project item-edit`, `gh project item-add` or `projectsV2`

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
When `lets backlog create` or `lets backlog edit` returns `result: failed`, `lets-shape` SHALL stop, and tell the user which write failed, from its `write` field, and the backend's error, from its `message` field. To retry, it SHALL run the same command again; it SHALL never search for the issue itself, and never create it another way. When `create` returns `result: found`, it SHALL tell the user that the issue already existed and that lets reused it, naming its `label` field. When `create` returns `result: several`, it SHALL list the issues and ask the user which one is this work, and SHALL make no write until the user answers. When the user names one, `lets-shape` SHALL run `lets backlog edit <key>` with every option of the `create` except `--title` and `--body-file`, so the issue's title and body stay as they are, and SHALL go on with that key as it would after `result: found`. When the user names none, it SHALL ask for another title and run `create` again with it.

#### Scenario: The user picks one of several
- **WHEN** `lets backlog create --title 't' --body-file packet.md --kind Story --priority Must --size S --status Todo --parent 52` returns `result: several` with #200 and #301, and the user says #301 is this work
- **THEN** `lets-shape` runs `lets backlog edit 301 --kind Story --priority Must --size S --status Todo --parent 52`, with no `--title` and no `--body-file`

#### Scenario: A retry after a failed Size write
- **WHEN** `lets backlog create` made #390 and returned `write: size`, and the user asks `lets-shape` to retry
- **THEN** `lets-shape` runs the same `lets backlog create` command, says that #390 already existed and was reused, and creates no second issue

### Requirement: Discovery creates its parent and its stories with lets backlog create
At Ingest, `lets-shape` SHALL create the parent issue with `lets backlog create --title 'Epic: <capability>' --body-file <file> --kind Epic`. When that returns `result: found`, `lets-shape` SHALL read the issue with `lets backlog item <key>`, and SHALL go on with it only when its body's `Input:` line names this run's input. Otherwise the issue is another run's parent: `lets-shape` SHALL name it to the user, write nothing more to it, and ask for another capability name for the title. In Phase 5, it SHALL create each story with one `lets backlog create`, with `--kind Story`, its Priority, its Size, `--status Todo`, `--parent <parent>`, and `--blocked-by` naming the stories that block it, blockers first. When the whole run fits one story, it SHALL turn the parent into that story with one `lets backlog edit <parent>`, with `--title`, `--body-file`, `--kind Story`, its Priority, its Size and `--status Todo`.

#### Scenario: Ingest finds another run's parent
- **WHEN** Ingest for the input `returns-prd.md` runs `lets backlog create --title 'Epic: Returns' …`, and it returns `result: found` with #250, whose `Input:` line names `#240`
- **THEN** `lets-shape` names #250 to the user, writes nothing more to #250, and asks for another capability name

#### Scenario: Two stories, one blocked
- **WHEN** the user confirms a Phase 5 table for the parent #300 with the story A and the story B, which A blocks
- **THEN** `lets-shape` runs `lets backlog create` for A, then for B with `--parent 300` and `--blocked-by` naming A's key

#### Scenario: The run fits one story
- **WHEN** the user confirms a Phase 5 table that makes the parent #300 one story with Priority Should and Size M
- **THEN** `lets-shape` runs one `lets backlog edit 300` with `--kind Story --priority Should --size M --status Todo`, and creates no issue

### Requirement: Discovery writes the parent's body with lets backlog edit
Every write `lets-shape` makes to a parent issue's body SHALL be `lets backlog edit <parent> --body-file <file>`: each phase's checkpoint and status line, the empty epic's body at Ingest, a point taken into the parent, a parent's new `Map:` line, and Finalize's removal of the status line.

#### Scenario: A phase checkpoint
- **WHEN** the user confirms the Personas phase for the parent #300
- **THEN** `lets-shape` writes #300's body, with `Discovery status: in-progress — next phase: journey-map`, by `lets backlog edit 300 --body-file <file>`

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
