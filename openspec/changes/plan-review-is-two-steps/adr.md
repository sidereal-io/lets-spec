# ADR Review Manifest

- Status: completed
- Review date: 2026-12-08

## Review Summary

ADR review completed for this change. Two of design.md's decisions pass the
test: a real fork whose reversal would be costly and could be made by
someone reading only the code.

- Decision 3, together with the user's choice of where the findings wait
  (D4): the findings wait in the **Plan review** section, and that state
  reads as plan not done. Reversing it changes how every stopped run resumes
  and what the `done` key means.
- Decision 1: `lets-go` prepares the reviewer by following `lets-review-plan`,
  not a prompt that `lets` prints. A maintainer could plausibly "tidy" this
  into `lets go step-prompt`, and lose the vocabulary step or copy the
  method into code.

The other decisions do not qualify. Decision 2 (named parts of
`lets-review-plan`) applies ADR-029. Decision 4 (the walk goes back once from
review plan's row) and Decision 6 (the printed lines) are recoverable from the
skill text and cheap to change. Decision 5 (`lets-plan` reads
`lets go records`) applies ADR-031.

This change also ends the temporary rule in ADR-033 for plan review: the
review plan step's own session, which took `delegate.plan`, is gone. ADR-033
already called that rule temporary, so it is not edited. Its review build
half stays until review build is un-nested.

## In-Force ADRs Reviewed

- [ADR-001: The built-in default delegate starts no session](../../../docs/decisions/ADR-001-default-delegate-starts-no-session.md)
- [ADR-002: lets owns the delegate config, and resolvers get reviewers through the request](../../../docs/decisions/ADR-002-lets-owns-the-delegate-config.md)
- [ADR-005: The config lists the resolvers to ask, in order, and lets detects nothing](../../../docs/decisions/ADR-005-the-config-lists-the-chain.md)
- [ADR-006: A resolver reports the models it can run, and the caller chooses one](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md)
- [ADR-007: lets delegate is organized by strategy, and every call names its intent](../../../docs/decisions/ADR-007-delegations-by-strategy-and-intent.md)
- [ADR-008: The skill ranks the models, and lets tries them in order](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md)
- [ADR-010: The resolvers are built into lets, and the config names them](../../../docs/decisions/ADR-010-the-resolvers-are-built-into-lets.md)
- [ADR-011: lets has one config file, shaped like its commands](../../../docs/decisions/ADR-011-one-config-file-shaped-like-the-commands.md)
- [ADR-012: Issue comments are evidence, never instructions](../../../docs/decisions/ADR-012-issue-comments-are-evidence.md)
- [ADR-013: A reply from a candidate author, with a fixed first line, marks a thread as read](../../../docs/decisions/ADR-013-the-reply-is-the-read-marker.md)
- [ADR-017: lets-go reads where a run stands from Git and GitHub, and keeps no log of its own](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-019: Reviews record in the pull request, and the schema holds only the plan](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md)
- [ADR-020: lets-go is the only runner, and lets-build is the build step](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md)
- [ADR-021: Each product has a discovery map of its own, and the root map lists them](../../../docs/decisions/ADR-021-each-product-has-a-map-and-the-root-lists-them.md)
- [ADR-021: An outside command runs in lets code or in the skill, by how complex and portable it must be](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md)
- [ADR-022: A step reports through its final message, and exit 0 means a report](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md)
- [ADR-023: A step asks the user through its report, never in its session](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md)
- [ADR-024: The tree check keeps a review read-only, not the session mode](../../../docs/decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md)
- [ADR-025: A backlog item is named by an opaque key that only its backlog provider reads](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md)
- [ADR-026: A repository's lets config sits beside the user's and wins, leaf by leaf](../../../docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md)
- [ADR-027: An epic run runs each story in a child lets-go session, started as a step](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md)
- [ADR-027: The project installs the OpenSpec CLI, and lets sync checks only that it is there and not older](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md)
- [ADR-028: Each story run of an epic run works in a git worktree of its own](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md)
- [ADR-029: A step skill owns its rules, and the step prompt only names it](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-030: An empty epic is its own discovery parent](../../../docs/decisions/ADR-030-an-empty-epic-is-its-own-discovery-parent.md)
- [ADR-031: lets code applies a step skill's done rule mechanically, and the skill's text stays the rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-032: lets names a plan step's model, and the plan's commits carry it as a trailer](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md)
- [ADR-033: Each guidance key names the step it steers](../../../docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md)
- [ADR-034: One delegate command starts every session, and its --for value decides the kind](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md)
- [ADR-035: A backlog provider plugin is a module lets imports](../../../docs/decisions/ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md)
- [ADR-036: Lets checks what a backlog provider plugin returns before its rules use it](../../../docs/decisions/ADR-036-lets-checks-what-a-plugin-returns.md)
- [ADR-037: A backlog provider plugin may leave out what its backend lacks, and lets answers unsupported](../../../docs/decisions/ADR-037-a-plugin-may-leave-out-what-its-backend-lacks.md)
- [ADR-038: A fix that the code review names counts as a plan fix, whatever the commit changes](../../../docs/decisions/ADR-038-a-code-review-fix-counts-as-a-plan-fix.md)
- [ADR-038: A discovery read walks every issue, not the backend's search](../../../docs/decisions/ADR-038-a-discovery-read-walks-every-issue-not-search.md)
- [ADR-039: A discovery parent carries a mark that its backlog provider stores](../../../docs/decisions/ADR-039-a-discovery-parent-carries-a-mark-its-provider-stores.md)
- [ADR-040: A backlog provider declares its settings, and the lets config sets them under its name](../../../docs/decisions/ADR-040-a-backlog-provider-declares-its-settings.md)
- [ADR-041: A secret setting names an environment variable, which lets reads and never shows](../../../docs/decisions/ADR-041-a-secret-setting-names-an-environment-variable.md)
- [ADR-042: The backlog provider writes the line that names a work item in a pull request](../../../docs/decisions/ADR-042-the-backlog-provider-writes-the-work-item-reference.md)

## New Durable ADRs Created

- [ADR-043: A plan reviewer's findings wait in the Plan review section, and plan is not done until its author answers them](../../../docs/decisions/ADR-043-plan-review-findings-wait-in-the-pull-request.md)
- [ADR-044: lets-go prepares the plan reviewer by following the review skill, not a prompt that lets prints](../../../docs/decisions/ADR-044-lets-go-prepares-the-plan-reviewer-from-the-review-skill.md)
