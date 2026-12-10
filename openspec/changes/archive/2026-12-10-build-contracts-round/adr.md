<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-10

## Review Summary

ADR review completed for this change. Of design.md's six decisions, one
qualifies: decision 2, the record format that `lets-build` writes and
`lets go records` reads. A later reader of the code could swap the
trailer for a pull request line without seeing why, and the swap would
change two skills, a command and the test step that depends on it.

The other decisions are recoverable from the code or follow from
existing records: the `build-contracts` row and its `--for build`
session (decision 1) follow the walk's existing `<step>` and `<for>`
split; the shared plan rule (decision 3) applies ADR-031's rule 4; the
needs-a-round rule (decision 4) is a requirement in the go-records spec;
`lets-build` owning both rounds' rules (decision 5) applies ADR-029; and
the prose edits (decision 6) are not a fork.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-019: Reviews record in the pull request](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-031: lets code applies a step skill's done rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-032: lets names the plan step's author](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)

## New Durable ADRs Created

- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
