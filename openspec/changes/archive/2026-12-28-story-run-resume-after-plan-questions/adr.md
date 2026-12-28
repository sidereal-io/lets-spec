<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-28

## Review Summary

ADR review completed for this change. Of design.md's six decisions, only
the rule itself qualifies: callers and delegates will build on it, and a
reversal would change what every step leaves when it asks. Where the rule
is stated (decision 1), where it is checked (2), the order of the check
(3), commit or discard (4), the push (5) and the draft state (6) are each
a few lines of prompt or skill text, and cheap to change.

## In-Force ADRs Reviewed

Read in full for this change, as the records it builds on or must not
contradict:

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-022: A step reports through its final message](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md)
- [ADR-023: A step asks the user through its report](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md)
- [ADR-027: A story run is a child lets-go session](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md)
- [ADR-028: Each story run works in its own worktree](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-034: One delegate command starts every session](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md)
- [ADR-052: A dispute round's outcome reaches the builder as a marked answer](../../../docs/decisions/ADR-052-a-dispute-rounds-outcome-reaches-the-builder-as-a-marked-answer.md)

The other records in `docs/decisions/`, ADR-001 to ADR-055, were listed
by title. None of them decides what a step leaves when it asks.

## New Durable ADRs Created

- [ADR-056: A step that stops to ask leaves the records in agreement](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md)
