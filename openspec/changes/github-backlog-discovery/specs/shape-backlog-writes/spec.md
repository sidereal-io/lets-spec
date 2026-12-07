<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## ADDED Requirements

### Requirement: Discovery reads the backlog through lets backlog
`lets-shape` SHALL make each discovery read with one `lets backlog` command:

- *Locate the discovery*, for an input: `lets backlog parents`, keeping each parent whose `Input:` line, read from its `body` field, names this input, and each parent that is the input itself.
- *Locate the discovery*, with no input: `lets backlog parents`, keeping each parent whose `body` field says `Discovery status: in-progress`.
- *Add a second product*: `lets backlog parents`, keeping each parent whose `body` field has no `Map:` line or says `Map: openspec/discovery.md`.
- Ingest, for an issue input: `lets backlog item <i>`, for the issue's title and body.
- Phase 5, before it cuts the stories: `lets backlog list`, to find an open, unassigned story that the work fits.
- Revision mode: `lets backlog list`, for the shipped and open stories, and for the closed issues: an issue whose `state` field is `CLOSED`. A map's link to `issues/<n>` is stale when `<n>` is the `key` field of a closed issue.

The skill SHALL hold no limit on the number of issues for any of these reads.

#### Scenario: No input and one run in progress
- **WHEN** a user runs `lets-shape` with no input, and `lets backlog parents` returns #300, whose `body` holds `> Discovery status: in-progress — next phase: moscow`, and #278, whose `body` has no status line
- **THEN** `lets-shape` resumes #300 at MoSCoW, and does not resume #278

#### Scenario: A parent named by the input's URL
- **WHEN** the input is `#180`, and `lets backlog parents` returns #300, whose `body` holds `> Input: https://github.com/acme/app/issues/180` and `> Discovery status: in-progress — next phase: personas`
- **THEN** `lets-shape` resumes #300 at Personas, and creates no second parent

#### Scenario: An issue input at Ingest
- **WHEN** discovery runs from Ingest for the input `#180`
- **THEN** `lets-shape` reads #180 with `lets backlog item 180`

#### Scenario: A stale link in Revision mode
- **WHEN** `openspec/discovery.md` links `issues/250` and `issues/251`, and `lets backlog list` returns #250 with `"state": "CLOSED"` and #251 with `"state": "OPEN"`
- **THEN** Revision mode re-checks the stage that links #250 against the code, and does not count the link to #251 as stale

### Requirement: A failed discovery read stops lets-shape
When `lets backlog parents`, `lets backlog item <i>` or `lets backlog list` returns an `error` field during discovery, `lets-shape` SHALL stop and write nothing more. On `error: no-backlog`, it SHALL say to run the `lets-setup-backlog` skill. On any other error, it SHALL show the error's `message` field. It SHALL never go on as if the read had found no issue: a run that cannot list the parents could start a second discovery for an input that has one.

#### Scenario: The parent list is incomplete
- **WHEN** the input is the idea `rewrite the backlog around a plugin model`, and `lets backlog parents` returns `"error": "backend-failed"` with a `message` that says the read is incomplete
- **THEN** `lets-shape` shows that message, stops, asks no question and creates no parent

### Requirement: Revision mode closes a superseded story with lets backlog supersede
When the user agrees in Revision mode that a story is superseded, `lets-shape` SHALL close it with one `lets backlog supersede <i> --by <m> --reason <reason>`, where `<m>` is the story that supersedes it and `<reason>` is one line. When the command returns `result: failed`, `lets-shape` SHALL stop, and tell the user which write failed, from its `write` field, and the backend's error, from its `message` field. To retry, it SHALL run the same command again.

#### Scenario: A story superseded by another
- **WHEN** the user agrees in Revision mode that #302 is superseded by #391, because it was merged into the plugin story
- **THEN** `lets-shape` runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`, and runs no `gh issue close`

#### Scenario: The close fails
- **WHEN** `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'` returns `result: failed` with `write: close` and a `message` of `HTTP 502`
- **THEN** `lets-shape` stops, and tells the user that the close of #302 failed with `HTTP 502`

## MODIFIED Requirements

### Requirement: lets-shape writes the backlog only through lets backlog
`skills/lets-shape/SKILL.md` SHALL create and edit issues, and set Kind, Priority, Size, Status, parents, blockers and its own assignment, only with `lets backlog create`, `lets backlog edit` and `lets backlog add`. It SHALL hold no `gh issue create`, no `gh issue edit`, no `gh project item-edit`, no `gh project item-add` and no `projectsV2` query. It SHALL read an issue's comment thread with `lets backlog thread <i>` and post its reply with `lets backlog comment <i> --body-file <file>`, as the *Issue comments* reference says, and SHALL hold no `gh issue comment`. It SHALL make the discovery reads with `lets backlog parents`, `lets backlog item <i>` and `lets backlog list`, and close a superseded story with `lets backlog supersede`, as *Discovery reads the backlog through lets backlog* says. It SHALL hold no `gh issue` command.

#### Scenario: The skill's commands
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog where`, `lets backlog create`, `lets backlog edit`, `lets backlog add`, `lets backlog comment <i> --body-file <file>`, `lets backlog parents`, `lets backlog list` and `lets backlog supersede`, and finds no `gh issue`, `gh project item-edit`, `gh project item-add`, `projectsV2` or `in:body`
