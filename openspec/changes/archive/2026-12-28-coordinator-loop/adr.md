<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-28

## Review Summary

ADR review completed for this change. Of design.md's six decisions, one
qualifies: D-1, the ordered `steps` list in `lets go records`. Later
stories of the coordinator epic build on that list, and moving the order
back into the skill, or splitting it in two keys, would change every
reader. D-2 is a behavior that the `lets-go` delta specifies, so the
spec owns it. D-3, D-4, D-5 and D-6 say where code and text go, and are
cheap to change.

## In-Force ADRs Reviewed

Read in full for this change, as the records it builds on or must not
contradict:

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-020: lets-go is the only runner](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md)
- [ADR-027: A story run is a child lets-go session](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-031: lets code applies a step skill's done rule mechanically](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-034: One delegate command starts every session](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md)
- [ADR-053: One skill ranks the models for every delegated session](../../../docs/decisions/ADR-053-one-skill-ranks-the-models-for-every-delegated-session.md)
- [ADR-056: A step that stops to ask leaves the records in agreement](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md)

The other records in `docs/decisions/`, ADR-001 to ADR-055, were listed
by title. None of them decides where the order of the steps is kept.

## New Durable ADRs Created

- [ADR-057: lets go records holds the order of the steps, and lets-go holds no step table](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md)
