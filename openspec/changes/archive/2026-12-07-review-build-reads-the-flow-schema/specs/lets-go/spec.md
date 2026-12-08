## MODIFIED Requirements

### Requirement: Review build ends the run
The review build step SHALL run the `lets-review-build` skill. When the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`, that skill reviews the code first, whatever the change's schema is. *Start* in `skills/lets-review-build/SKILL.md` SHALL say that only the flow's schema decides the code review, and that the change's schema and the route line in a `lets-go` step prompt do not. On every flow it then follows the project's finishing rules, verifies, archives, and marks the pull request ready. When it reports `done` and the check that *A done report is checked against its record* sets passes, or when the walk of *lets-go walks the step table* found every step done, the walk SHALL have printed one line per step, in order. A skipped step prints its skip line from *A skipped step's line carries its evidence and date*. A done step prints `Done`, the step's spoken name, a colon, the report's `date` and its evidence: `Done build: <date>. <evidence>`. Review plan prints the line *Review plan runs as a step, or is not in the route* sets. A failed step prints `Failed`, the spoken name, a colon and the reason: `Failed review build: <reason>`. The spoken name has a space, never a hyphen. `lets-go` SHALL then print the pull request's URL and stop. In an epic run, it SHALL instead settle the story with its line and go on, as *An epic run picks each story as next picks it* says. It SHALL keep no state of its own outside `.workspace/`, and SHALL need none: without its files in `.workspace/lets-go/`, a run reaches the same step.

#### Scenario: A finished run
- **WHEN** review build reports `done` with evidence `archive commit 9a1b2c3` and `pull request #167 ready`
- **THEN** `lets-go` prints a line for shape, plan, review plan, build and review build, then the pull request's URL

#### Scenario: A finished run on lets-standard
- **WHEN** the review plan step and the build step ran in this run on `lets-standard`, and review build reports `done`
- **THEN** the third line starts `Done review plan: ` and the fourth starts `Done build: `

#### Scenario: A finished story in an epic run
- **WHEN** an epic run on #278 is building #279, and review build reports `done` for it with pull request #392 ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: https://github.com/sidereal-io/lets-spec/pull/392`, switches to the default branch, and ranks the epic's stories again, and the run is not over

#### Scenario: Every step was already done
- **WHEN** Start finds the archive folder `openspec/changes/archive/2026-11-04-lets-go-chore`, and pull request #167 is ready for review with a `Code review` section
- **THEN** `lets-go` runs no step, prints five `Skipped` lines, then the pull request's URL

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** a reader reads *Start* in `skills/lets-review-build/SKILL.md`
- **THEN** it says that only the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, and that neither the change's schema nor the route line in a `lets-go` step prompt does

### Requirement: A story run's child walks only the step table
When the request starts with `You run a story run of a lets-go epic run:`, `lets-go` SHALL run as a story run's child. It SHALL take `<i>`, `<name>`, `<parent>`, `<schema>`, the route line, `<mode>` and any stack from the story prompt. It SHALL take `<schema>`, the change's schema, from the `Change schema:` label on the story prompt's second line, never from `Flow schema:`. When the current branch is not `<name>`, it SHALL end with a `failed` report whose reason is `stopped: the story run is on <branch>, not <name>`. Otherwise it SHALL run none of *Read the request*, *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, and SHALL claim nothing. It SHALL walk *The step table* from its top row on the branch `<name>`, as *Walk the step table* says, and run each step that is not done as *Run a step* says, the subagent step on exit 3 included. Each step's prompt SHALL hold `<mode>` from the story prompt, and the story prompt's `## Stack` section when it has one.

The child's part SHALL be written in `skills/lets-go/references/story-run.md`, whose first lines say to read it only in a story run's child session. *Read the request* in `SKILL.md` SHALL link it for a request that starts with the story prompt's first line.

#### Scenario: A child on its branch
- **WHEN** a child session starts on the branch `story-run-child-sessions` with a story prompt for #284
- **THEN** it runs no `lets backlog claim`, no *Route* and no *Set the question mode*, and reads the walk's three records first

#### Scenario: A child on another branch
- **WHEN** a child session starts on the branch `main` with a story prompt for the change `story-run-child-sessions`
- **THEN** it runs no step, and ends with a `failed` report whose reason is `stopped: the story run is on main, not story-run-child-sessions`

#### Scenario: A step prompt in a child
- **WHEN** the child writes the prompt for the plan step, and the story prompt says the question mode is `ask` and holds a `## Stack` section
- **THEN** the plan step's prompt says the question mode is `ask`, and holds the same `## Stack` section

#### Scenario: The child's part is in a reference file
- **WHEN** a reader reads `skills/lets-go/references/story-run.md` and *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** the reference file says to read it only in a story run's child session, and *Read the request* links `references/story-run.md` beside the text `You run a story run of a lets-go epic run:`

#### Scenario: The child takes the change's schema
- **WHEN** a reader reads step 1 of *Take up the story run* in `skills/lets-go/references/story-run.md`
- **THEN** it says to take `<schema>` from the `Change schema:` label on the story prompt's second line
