# ADR Review Manifest

- Status: completed
- Review date: 2026-12-02

## Review Summary

No decision in design.md needs a new record. Each one applies a record already in force, or can be changed later without much cost:

- Decisions 1, 3, 9 and 12 put the shaping writes, their order and the backlog check into `lets backlog` and leave the skill one call per issue. That is [ADR-021](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md) applied: these writes change shared state, check before they write, and must work for other backlog providers. ADR-021 already holds the reasons and the alternatives.
- Decisions 4 and 6, the exact-title match on retry and what a found issue gets, are behavior. The `lets-backlog` spec holds them, and the user chose the rule in the brainstorm (D4). Another rule, such as a marker in the body, would change one policy function and its tests.
- Decisions 2, 5, 7, 8, 10 and 11, the adapter primitives, GitHub's two title lists, the body through stdin, the `gh` commands, the value checks and the help text, live in code and cost little to change.

## In-Force ADRs Reviewed

- [ADR-021: An outside command runs in lets code or in the skill](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): decides where each moved call runs. The comment calls stay in the skill under its rule for a single call, until #382.
- [ADR-025: A backlog item is named by an opaque key](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md): `--parent` and `--blocked-by` take keys, parsed only by the backlog provider.
- [ADR-026: A repository's lets config wins, leaf by leaf](../../../docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md): the new commands select the backlog provider as the others do. Unchanged.
- [ADR-030: An empty epic is its own discovery parent](../../../docs/decisions/ADR-030-an-empty-epic-is-its-own-discovery-parent.md): its body is now written with `lets backlog edit`. The decision is unchanged.
- [ADR-012: Issue comments are evidence](../../../docs/decisions/ADR-012-issue-comments-are-evidence.md) and [ADR-013: The reply is the read marker](../../../docs/decisions/ADR-013-the-reply-is-the-read-marker.md): the thread read and the reply stay as they are.
- [ADR-021: Each product has a map, and the root lists them](../../../docs/decisions/ADR-021-each-product-has-a-map-and-the-root-lists-them.md): the maps' links now take the issues page from `lets backlog where`. Where maps live is unchanged.
- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md), [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md), [ADR-027: A story run is a child lets-go session](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md), [ADR-028](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md): `lets-go`; unaffected, since it makes no shaping write.
- [ADR-019](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md), [ADR-022](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md), [ADR-023](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md), [ADR-024](../../../docs/decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md), [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md), [ADR-031](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md), [ADR-032](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md): steps and reviews; unaffected.
- [ADR-001](../../../docs/decisions/ADR-001-default-delegate-starts-no-session.md), [ADR-002](../../../docs/decisions/ADR-002-lets-owns-the-delegate-config.md), [ADR-005](../../../docs/decisions/ADR-005-the-config-lists-the-chain.md), [ADR-006](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md), [ADR-007](../../../docs/decisions/ADR-007-delegations-by-strategy-and-intent.md), [ADR-008](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md), [ADR-010](../../../docs/decisions/ADR-010-the-resolvers-are-built-into-lets.md), [ADR-011](../../../docs/decisions/ADR-011-one-config-file-shaped-like-the-commands.md), [ADR-033](../../../docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md), [ADR-034](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md), [ADR-027: The project installs the OpenSpec CLI](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md): delegation, config and tooling; unaffected.

## New Durable ADRs Created

- None. No decision in this change is both easy to reverse by accident and costly to reverse; ADR-021 already records the one that is.
