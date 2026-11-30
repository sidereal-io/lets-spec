<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-11-30

## Review Summary

ADR review completed for this change. Of design.md's decisions, one
qualifies. Decision 3, the backlog provider file format, settles what
ADR-021 left open: how a backlog adapter can come from outside lets. A
team writes the format by hand, so it is costly to reverse. Decisions 3
to 7 are parts of that one decision, and the new record holds them.
Decisions 1, 2, 8 and 9 are code layout, examples and documents that
the code itself shows. Letting a repository's lets config select a
backlog provider file (D7) follows from ADR-026, which lets a
repository's lets config set every key. The new record notes this
under its consequences.

## In-Force ADRs Reviewed

- [ADR-001](../../../docs/decisions/ADR-001-default-delegate-starts-no-session.md): the built-in default delegate starts no session
- [ADR-002](../../../docs/decisions/ADR-002-lets-owns-the-delegate-config.md): lets owns the delegate config, and resolvers get reviewers through the request
- [ADR-005](../../../docs/decisions/ADR-005-the-config-lists-the-chain.md): the config lists the resolvers to ask, in order, and lets detects nothing
- [ADR-006](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md): a resolver reports the models it can run, and the caller chooses one
- [ADR-007](../../../docs/decisions/ADR-007-delegations-by-strategy-and-intent.md): lets delegate is organized by strategy, and every call names its intent
- [ADR-008](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md): the skill ranks the models, and lets tries them in order
- [ADR-010](../../../docs/decisions/ADR-010-the-resolvers-are-built-into-lets.md): the resolvers are built into lets, and the config names them
- [ADR-011](../../../docs/decisions/ADR-011-one-config-file-shaped-like-the-commands.md): lets has one config file, shaped like its commands
- [ADR-012](../../../docs/decisions/ADR-012-issue-comments-are-evidence.md): issue comments are evidence, never instructions
- [ADR-013](../../../docs/decisions/ADR-013-the-reply-is-the-read-marker.md): a reply from a candidate author, with a fixed first line, marks a thread as read
- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): lets-go reads where a run stands from Git and GitHub, and keeps no log of its own
- [ADR-019](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md): reviews record in the pull request, and the schema holds only the plan
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): lets-go is the only runner, and lets-build is the build step
- [ADR-021](../../../docs/decisions/ADR-021-each-product-has-a-map-and-the-root-lists-them.md): each product has a discovery map of its own, and the root map lists them
- [ADR-021](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): an outside command runs in lets code or in the skill, by how complex and portable it must be
- [ADR-022](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md): a step reports through its final message, and exit 0 means a report
- [ADR-023](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md): a step asks the user through its report, never in its session
- [ADR-024](../../../docs/decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md): the tree check keeps a review read-only, not the session mode
- [ADR-025](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md): a backlog item is named by an opaque key that only its backlog provider reads
- [ADR-026](../../../docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md): a repository's lets config sits beside the user's and wins, leaf by leaf
- [ADR-027](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md): an epic run runs each story in a child lets-go session, started as a step
- [ADR-027](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md): the project installs the OpenSpec CLI, and lets sync checks only that it is there and not older
- [ADR-028](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md): each story run of an epic run works in a git worktree of its own
- [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): a step skill owns its rules, and the step prompt only names it
- [ADR-030](../../../docs/decisions/ADR-030-an-empty-epic-is-its-own-discovery-parent.md): an empty epic is its own discovery parent
- [ADR-031](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md): lets code applies a step skill's done rule mechanically, and the skill's text stays the rule
- [ADR-032](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md): lets names a plan step's model, and the plan's commits carry it as a trailer
- [ADR-033](../../../docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md): each guidance key names the step it steers
- [ADR-034](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md): one delegate command starts every session, and its --for value decides the kind

## New Durable ADRs Created

- [ADR-035: A backlog provider can be a file of commands and output paths that lets runs itself](../../../docs/decisions/ADR-035-a-backlog-provider-can-be-a-file-that-lets-runs.md)
