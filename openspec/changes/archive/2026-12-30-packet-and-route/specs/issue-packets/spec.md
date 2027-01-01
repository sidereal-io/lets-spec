## MODIFIED Requirements

### Requirement: A packet without Changed paths is still complete
The packet check of `lets go request` SHALL not require the **Changed paths** list item. A story or bug packet that has every other line its Kind requires SHALL return `complete` with or without it.

#### Scenario: A packet filed before this change
- **WHEN** `lets go request` reads a bug packet that holds its one-line outcome, **Expected**, **Actual**, **How to reproduce**, **Relevant code** and **Scope**, and no **Changed paths**
- **THEN** its `packet`'s `result` is `complete`, and no shape step runs for the bug
