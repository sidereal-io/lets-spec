<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-10

## Review Summary

ADR review completed for this change. One choice qualifies: the family
preference lives in the order of the options that
`lets delegate step instructions` prints, with no setting and no skill
rule. A later reader could add a `require` setting, or move the rule
into `lets-go`, without knowing that the user chose short skills and
runs that never stop for lack of a family.

design.md's decisions D1 to D7 are how that choice is built, and each
is recoverable from the code: finding the commits through the records'
helpers (D1) applies ADR-045 and ADR-046; the branch as the change's
name (D2), the trailer parsing (D3), the stable partition (D4), the
quiet fallback (D5) and the two intents (D6) are small and visible in
`instructions.ts`; the prose edits (D7) are not a fork.

## In-Force ADRs Reviewed

- [ADR-006: The caller chooses the model](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md)
- [ADR-008: lets tries the ranked models](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-032: lets names the plan step's author](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md)
- [ADR-033: Each guidance key names the step it steers](../../../docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md)
- [ADR-043: A review step keeps the author's guidance](../../../docs/decisions/ADR-043-a-review-step-keeps-the-authors-guidance.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)

## New Durable ADRs Created

- [ADR-047: Step instructions lists another family's models first for the test step and the build step](../../../docs/decisions/ADR-047-step-instructions-lists-another-family-first.md)
