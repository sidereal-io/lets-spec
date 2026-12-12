<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-10

## Review Summary

ADR review completed for this change. Of design.md's six decisions, two
qualify:

- D-1, the issue's Kind as `issue_kind` in `.openspec.yaml`. A later
  reader could move the Kind to a backlog read, or rename the key,
  without seeing that the records must come from the branch, that the
  test writer may read only that file, or that changes in flight carry
  the line.
- D-3, the `test` record without a contracts commit. It changes
  ADR-046's rule that the record is always `null` then. A later reader
  could restore that rule and silently make every bug with no spec
  change rerun its test step. ADR-046 now notes that it is partly
  superseded.

The other decisions are recoverable from the code or follow from
existing records: reading the key from `HEAD` line by line (D-2) is how
`lets go records` already reads the delta specs and the `schema:` line;
`lets-test` check 5 reading `done` (D-4) applies ADR-031, which has
`lets go records` decide whether a step is due; the `- bug` line in
the test commit (D-5) is a format the test-step spec states; and
`lets-build` reading the `test` record in every case (D-6) applies
ADR-029.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-025: An item key is opaque](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md)
- [ADR-027: The project installs the OpenSpec CLI](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-031: lets code applies a step skill's done rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-042: The backlog provider writes the work item reference](../../../docs/decisions/ADR-042-the-backlog-provider-writes-the-work-item-reference.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)

## New Durable ADRs Created

- [ADR-047: A change records its issue's Kind in its .openspec.yaml](../../../docs/decisions/ADR-047-a-change-records-its-issues-kind-in-openspec-yaml.md)
- [ADR-048: Without a contracts commit, the test record counts since the plan last changed](../../../docs/decisions/ADR-048-without-a-contracts-commit-the-test-record-counts-since-the-plan-changed.md)
