## MODIFIED Requirements

### Requirement: lets-shape writes the backlog only through lets backlog
`skills/lets-shape/SKILL.md` SHALL create and edit issues, and set Kind, Priority, Size, Status, parents, blockers and its own assignment, only with `lets backlog create`, `lets backlog edit` and `lets backlog add`. It SHALL hold no `gh issue create`, no `gh issue edit`, no `gh project item-edit`, no `gh project item-add` and no `projectsV2` query. It SHALL read an issue's comment thread with `lets backlog thread <i>` and post its reply with `lets backlog comment <i> --body-file <file>`, as the *Issue comments* reference says, and SHALL hold no `gh issue comment`. The `gh` calls left in the skill are the discovery reads and the close that #380 moves.

#### Scenario: The skill's commands
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog where`, `lets backlog create`, `lets backlog edit`, `lets backlog add` and `lets backlog comment <i> --body-file <file>`, and finds no `gh issue create`, `gh issue edit`, `gh issue comment`, `gh project item-edit`, `gh project item-add` or `projectsV2`

