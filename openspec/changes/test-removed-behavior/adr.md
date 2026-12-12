<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-11

## Review Summary

ADR review completed for this change. None of design.md's eight
decisions qualifies for a record. Each is cheap to reverse, and none
changes how a step finds its commit:

- Decision 1, one fact for both rounds, is an internal refactor of
  `lets go records`; the go-records spec holds the rule.
- Decision 2 is how the delta spec is written, not a design choice.
- Decision 3, the fixed reason `about wording that no test can check`,
  is a text both skills hold, and a test checks they agree. Changing it
  means editing two skills and that test.
- Decisions 4 to 7 put the rules in the step skill that runs them, as
  ADR-029 already says.
- Decision 8 is prose that follows the rule.

The test step still records itself as ADR-046 says, and the contracts
round as ADR-045 says. This change only widens when the test step is
due, which the go-records spec states.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub, and keeps no log of its own](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-029: A step skill owns its rules, and the step prompt only names it](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-031: lets code applies a step skill's done rule mechanically, and the skill's text stays the rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)

## New Durable ADRs Created

- None - no major durable architectural decisions were introduced.
