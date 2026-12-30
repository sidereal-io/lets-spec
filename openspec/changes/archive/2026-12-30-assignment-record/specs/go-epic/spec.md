## ADDED Requirements

### Requirement: Settle ends the hand-off of a walked story
When `lets go epic settle <parent> <story>` gives the story its line, and the pointer of the epic run's checkout names an `open` assignment record, the call SHALL record the end of the story's `<story-name>-story` assignment when the record holds it as `handed-back`: the epic run walked the story in its own session, and the walk is over. The end SHALL hold no outcome and no exit code. When the record holds no such assignment, or there is no pointer or no open record, the call SHALL record nothing. It SHALL give the same line in each case.

#### Scenario: A story the epic run walked
- **WHEN** the record of 278 holds `epic-run-skeleton-story` as `handed-back`, and `lets go epic settle 278 279 --done --worktree .workspace/lets-go/worktrees/epic-run-skeleton` runs
- **THEN** `lets go assignments 278` lists `epic-run-skeleton-story` with `"state":"ended"`, and not in `handed-back`

#### Scenario: A story whose child reported
- **WHEN** the record of 278 holds `epic-run-stacks-story` as `ended` with exit 0, and `lets go epic settle 278 280 --child 0` runs
- **THEN** the call changes nothing in the record
