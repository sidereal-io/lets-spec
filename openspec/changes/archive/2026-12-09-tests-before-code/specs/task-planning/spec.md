<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: Size a task as one behavior through contract, code and test

The tasks skill SHALL define one task as one behavior, taken through all
three phases of the `lets-verify-contracts` skill in their order: its
contract, then its black-box test, which fails, then its code. The task is
done when its test passes after its code exists. The skill SHALL say that
the build runs each phase for every task before the next phase starts, so a
task's three phases do not run back to back. It SHALL not split a
behavior's phases into separate tasks. It SHALL keep the
shared-contracts-first section, and SHALL not describe a task as a
red-green cycle. The tasks template of `lets-standard` and of
`lets-minimal` SHALL describe a task in the same order.

#### Scenario: A behavior is planned
- **WHEN** task planning plans "return a CSV file from GET /export for a signed-in user"
- **THEN** it writes one task that covers the endpoint's contract, its black-box test and its code, not three tasks

#### Scenario: Shared types come first
- **WHEN** several behaviors depend on one new interface
- **THEN** task planning puts that interface in a first, sequential section of shared contracts

#### Scenario: The skill is read for red-green wording
- **WHEN** a reader searches `skills/lets-write-tasks/SKILL.md` for "red-green" and "test-first"
- **THEN** the search finds neither

#### Scenario: The skill is read for the phase order
- **WHEN** a reader reads the *Size* section of `skills/lets-write-tasks/SKILL.md`
- **THEN** it names a task's contract, then its test, then its code, and says the build runs each phase for every task before the next

#### Scenario: A tasks template is read
- **WHEN** a reader opens `schemas/lets-standard/templates/tasks.md` or `schemas/lets-minimal/templates/tasks.md`
- **THEN** its comment says "One task is one behavior: its contract, its black-box test, then its code."
