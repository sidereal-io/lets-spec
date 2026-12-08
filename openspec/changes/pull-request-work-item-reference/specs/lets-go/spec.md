## ADDED Requirements

### Requirement: The draft pull request carries the work item reference
The brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml` SHALL tell the step, before it opens the draft pull request, to run `lets backlog item <i>` and to put its `reference` field, unchanged, on its own line in the pull request's description. When that command prints an `error` field, the instruction SHALL tell the step to show the user its `message` field and to stop without opening the pull request. The instruction SHALL name no fixed `Closes #<n>`. `skills/lets-review-build/SKILL.md` and `skills/lets-review-plan/SKILL.md` SHALL tell the agent to keep the work item reference when it rewrites the pull request's body. `overlays/AGENTS.md` SHALL say that a piece of work's pull request holds the work item reference that `lets backlog item` gives. Of the skills, the schemas and the overlay, only the documentation pull request of `lets-shape` SHALL still name `Closes #`, until shaping reaches the backlog only through `lets backlog`.

#### Scenario: The schemas copy the reference
- **WHEN** a reader reads the brainstorm instruction of `schemas/lets-standard/schema.yaml` and `schemas/lets-minimal/schema.yaml`
- **THEN** each says to run `lets backlog item <i>` and to put its `reference` field unchanged in the draft pull request's description, and neither holds `Closes #`

#### Scenario: A run on a plugin's backlog
- **WHEN** the brainstorm step of `ACME-12` opens its draft pull request, and `lets backlog item ACME-12` returns `"reference": "Refs ACME-12"`
- **THEN** the pull request's description holds the line `Refs ACME-12`, and no line that starts `Closes`

#### Scenario: The backlog cannot give the reference
- **WHEN** the brainstorm step runs `lets backlog item ACME-12` before it opens the draft pull request, and the command prints `"error": "backend-failed"`
- **THEN** the step shows the user the `message`, and opens no pull request

#### Scenario: The review skills keep the reference
- **WHEN** a reader reads where `skills/lets-review-build/SKILL.md` and `skills/lets-review-plan/SKILL.md` say what to keep of the pull request's body
- **THEN** each names the work item reference, and neither names `Closes #<n>`

#### Scenario: Only lets-shape names Closes
- **WHEN** a test searches every file under `skills/` and `schemas/`, and `overlays/AGENTS.md`, for `Closes #`
- **THEN** it finds it only in `skills/lets-shape/SKILL.md`
