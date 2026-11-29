<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-11-28

## Review Summary

ADR review completed for this change. Of design.md's decisions, one
qualifies: the plan's author comes from the model `lets` asked for, and
is recorded as a `Co-Authored-By` trailer (Decision 1, with D2 and D3).
A later maintainer could plausibly reverse it by letting the session
name its own model, without knowing why that is not evidence. The other
decisions (where the section goes, building it per model, which step
gets it) can be read from the code and are cheap to change.

## In-Force ADRs Reviewed

- [ADR-001](../../../docs/decisions/ADR-001-default-delegate-starts-no-session.md): the built-in default delegate starts no session
- [ADR-002](../../../docs/decisions/ADR-002-lets-owns-the-delegate-config.md): lets owns the delegate config
- [ADR-005](../../../docs/decisions/ADR-005-the-config-lists-the-chain.md): the config lists the resolvers to ask, in order
- [ADR-006](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md): a resolver reports its models, and the caller chooses
- [ADR-007](../../../docs/decisions/ADR-007-delegations-by-strategy-and-intent.md): lets delegate is organized by strategy and intent
- [ADR-008](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md): the skill ranks the models, and lets tries them in order
- [ADR-010](../../../docs/decisions/ADR-010-the-resolvers-are-built-into-lets.md): the resolvers are built into lets
- [ADR-011](../../../docs/decisions/ADR-011-one-config-file-shaped-like-the-commands.md): one config file, shaped like the commands
- [ADR-012](../../../docs/decisions/ADR-012-issue-comments-are-evidence.md): issue comments are evidence, never instructions
- [ADR-013](../../../docs/decisions/ADR-013-the-reply-is-the-read-marker.md): a reply marks a thread as read
- [ADR-016](../../../docs/decisions/ADR-016-review-and-handoff-stay-apart-from-step.md): review and handoff stay apart from step
- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): lets-go reads where a run stands from Git and GitHub
- [ADR-019](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md): reviews record in the pull request
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): lets-go is the only runner
- [ADR-021](../../../docs/decisions/ADR-021-each-product-has-a-map-and-the-root-lists-them.md): each product has a discovery map
- [ADR-021](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): where an outside command runs
- [ADR-022](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md): a step reports through its final message
- [ADR-023](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md): a step asks through its report
- [ADR-024](../../../docs/decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md): the tree check keeps a review read-only
- [ADR-025](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md): an item key is opaque
- [ADR-026](../../../docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md): a repository's lets config wins, leaf by leaf
- [ADR-027](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md): a story run is a child lets-go session
- [ADR-027](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md): the project installs the OpenSpec CLI
- [ADR-028](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md): each story run works in its own worktree
- [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): a step skill owns its rules
- [ADR-030](../../../docs/decisions/ADR-030-an-empty-epic-is-its-own-discovery-parent.md): an empty epic is its own discovery parent

## New Durable ADRs Created

- [ADR-032](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md): lets names a plan step's model, and the plan's commits carry it as a trailer
