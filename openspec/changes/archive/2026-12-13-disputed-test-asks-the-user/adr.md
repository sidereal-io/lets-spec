<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-13

## Review Summary

ADR review completed for this change. Of design.md's six decisions,
decisions 3 and 4 together qualify, as one record: a Deviations Ledger
note made before the first tick travels in a commit message, and the
first ticking commit copies it into `tasks.md`. A later reader could
plausibly write the note to `tasks.md` at once, not seeing that this
voids the contracts and test records and reruns two sessions.

The others are recoverable from the skill text or follow from existing
records: asking through the step prompt (decision 1) applies ADR-023;
the question holding the exact change (decision 2) and an accepted
answer failing the step (decision 5) are requirements in the
contract-first-builds spec; the builder's `test:` commit carrying no
`Lets-Step: test` trailer follows from ADR-046; and the marker check
(decision 6) is a test, not a fork.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub, and keeps no log of its own](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-022: A step reports through its final message, and exit 0 means a report](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md)
- [ADR-023: A step asks the user through its report, never in its session](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md)
- [ADR-029: A step skill owns its rules, and the step prompt only names it](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)

## New Durable ADRs Created

- [ADR-047: A Deviations Ledger note made before the first tick travels in a commit message](../../../docs/decisions/ADR-047-a-note-made-before-the-first-tick-travels-in-a-commit-message.md)
