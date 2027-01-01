# ADR Review Manifest

- Status: completed
- Review date: 2026-12-31

## Review Summary

ADR review completed for this change. Two decisions of `design.md` are costly to reverse and get a record: who chooses the reviews, and from what (D-3, D-8 and D-10), and where a choice is kept and how long it stands (D-4). The other decisions do not qualify. The code is easy to change for the file of the `checks` key (D-1), the source of the lists (D-2) and the test for an exact revert (D-7). The specs hold the behavior of the prompt flag (D-5), of an open plan review (D-6) and of the loop (D-9), with the three facts of the missed work and the flag to the user. That no number limits the passes is a decision of the user in ledger row D20. It is one rule in the text of one skill, and is easy to change.

## In-Force ADRs Reviewed

These records bear on this change:

- [ADR-017: lets-go reads where a run stands from Git and GitHub, and keeps no log of its own](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): holds. The choice is a record in GitHub, and a new run reads it there. `lets-go` keeps no state of its own for it.
- [ADR-019: Reviews record in the pull request, and the schema holds only the plan](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md): holds, and ADR-067 builds on it. Each review keeps its own section, and the choice gets a third one.
- [ADR-021: An outside command runs in lets code or in the skill, by how complex and portable it must be](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): holds. The write of the choice runs in `lets` code, because its form must be exact and a test can prove it.
- [ADR-023: A step asks the user through its report, never in its session](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md): holds. In a story run, the child passes a flag up in its report. At the top level, `lets-go` is the session that the user started, and it asks there.
- [ADR-029: A step skill owns its rules, and the step prompt only names it](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): holds. The prompt of review build says that the code review is omitted. Only the caller knows that, and `lets-review-build` states what it then does. The prompt of a repeated build gives three facts that only the caller knows, and adds no rule for how to build.
- [ADR-031: lets code applies a step skill's done rule mechanically, and the skill's text stays the rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md): holds. `lets` applies the rule on an archive commit and its exact revert, and the text of both review skills states it.
- [ADR-038: A fix that the code review names counts as a plan fix, whatever the commit changes](../../../docs/decisions/ADR-038-a-code-review-fix-counts-as-a-plan-fix.md): holds. A fix that the code review names still counts as a fix to the plan. It also counts for the new lists.
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md): holds. An archive commit and its exact revert no longer void the contracts record. Each other change to the plan still does.
- [ADR-049: Without a contracts commit, the test record counts since the plan last changed](../../../docs/decisions/ADR-049-without-a-contracts-commit-the-test-record-counts-since-the-plan-changed.md): holds, with the same rule for the test record.
- [ADR-052: A dispute round's outcome reaches the builder as a marked answer](../../../docs/decisions/ADR-052-a-dispute-rounds-outcome-reaches-the-builder-as-a-marked-answer.md): holds. The answer to a flag uses the same answers file, with no marker, because the user decided.
- [ADR-056: A step that stops to ask leaves the records in agreement](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md): holds. `lets-go` chooses between steps, so no step stops to ask with a choice half made.
- [ADR-057: lets go records holds the order of the steps, and lets-go holds no step table](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md): holds, and ADR-066 builds on it. The order of the steps stays in `lets go records`. The loop gets two exceptions, for review plan and for build.
- [ADR-062: lets keeps each goal's assignment record as an append-only file that a pointer names](../../../docs/decisions/ADR-062-lets-keeps-each-goals-assignment-record-as-an-append-only-file-that-a-pointer-names.md): holds. The assignment record still says which step is settled. It does not hold a choice.

The other in-force records were checked and do not conflict with this change:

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
- [ADR-020: lets-go is the only runner, and lets-build is the build step](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md)
- [ADR-021: Each product has a discovery map of its own, and the root map lists them](../../../docs/decisions/ADR-021-each-product-has-a-map-and-the-root-lists-them.md)
- [ADR-022: A step reports through its final message, and exit 0 means a report](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md)
- [ADR-024: The tree check keeps a review read-only, not the session mode](../../../docs/decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md)
- [ADR-025: A backlog item is named by an opaque key that only its backlog provider reads](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md)
- [ADR-026: A repository's lets config sits beside the user's and wins, leaf by leaf](../../../docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md)
- [ADR-027: An epic run runs each story in a child lets-go session, started as a step](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md)
- [ADR-027: The project installs the OpenSpec CLI, and lets sync checks only that it is there and not older](../../../docs/decisions/ADR-027-the-project-installs-the-openspec-cli.md)
- [ADR-028: Each story run of an epic run works in a git worktree of its own](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md)
- [ADR-030: An empty epic is its own discovery parent](../../../docs/decisions/ADR-030-an-empty-epic-is-its-own-discovery-parent.md)
- [ADR-032: lets names a plan step's model, and the plan's commits carry it as a trailer](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md)
- [ADR-033: Each guidance key names the step it steers](../../../docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md)
- [ADR-034: One delegate command starts every session, and its --for value decides the kind](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md)
- [ADR-035: A backlog provider plugin is a module lets imports](../../../docs/decisions/ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md)
- [ADR-036: Lets checks what a backlog provider plugin returns before its rules use it](../../../docs/decisions/ADR-036-lets-checks-what-a-plugin-returns.md)
- [ADR-037: A backlog provider plugin may leave out what its backend lacks, and lets answers unsupported](../../../docs/decisions/ADR-037-a-plugin-may-leave-out-what-its-backend-lacks.md)
- [ADR-038: A discovery read walks every issue, not the backend's search](../../../docs/decisions/ADR-038-a-discovery-read-walks-every-issue-not-search.md)
- [ADR-039: A discovery parent carries a mark that its backlog provider stores](../../../docs/decisions/ADR-039-a-discovery-parent-carries-a-mark-its-provider-stores.md)
- [ADR-040: A backlog provider declares its settings, and the lets config sets them under its name](../../../docs/decisions/ADR-040-a-backlog-provider-declares-its-settings.md)
- [ADR-041: A secret setting names an environment variable, which lets reads and never shows](../../../docs/decisions/ADR-041-a-secret-setting-names-an-environment-variable.md)
- [ADR-042: The backlog provider writes the line that names a work item in a pull request](../../../docs/decisions/ADR-042-the-backlog-provider-writes-the-work-item-reference.md)
- [ADR-043: A review step's own session keeps the author's guidance](../../../docs/decisions/ADR-043-a-review-step-keeps-the-authors-guidance.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)
- [ADR-047: The test step's trailer, not the model family, marks the test writer's work](../../../docs/decisions/ADR-047-the-test-step-trailer-marks-the-test-writers-work.md)
- [ADR-048: A change records its issue's Kind in its .openspec.yaml](../../../docs/decisions/ADR-048-a-change-records-its-issues-kind-in-openspec-yaml.md)
- [ADR-050: Step instructions lists another family's models first for the test step and the build step](../../../docs/decisions/ADR-050-step-instructions-lists-another-family-first.md)
- [ADR-051: A Deviations Ledger note made before the first tick travels in a commit message](../../../docs/decisions/ADR-051-a-note-made-before-the-first-tick-travels-in-a-commit-message.md)
- [ADR-053: One skill ranks the models for every delegated session](../../../docs/decisions/ADR-053-one-skill-ranks-the-models-for-every-delegated-session.md)
- [ADR-054: Code review ranks model families by what they wrote](../../../docs/decisions/ADR-054-code-review-ranks-families-by-what-they-wrote.md)
- [ADR-055: Let's Spec writes to ASD-STE100, named and not copied](../../../docs/decisions/ADR-055-lets-spec-writes-to-asd-ste100-named-not-copied.md)
- [ADR-058: lets go request decides where a run starts, and a stop carries the message the user sees](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md)
- [ADR-059: lets go enter undoes only what its own call made, and reports what it could not undo](../../../docs/decisions/ADR-059-lets-go-enter-undoes-only-what-its-call-made.md)
- [ADR-060: lets go epic keeps an epic run's record, and rebuilds it at each start](../../../docs/decisions/ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md)
- [ADR-061: lets go epic moves a stacked pull request's base itself](../../../docs/decisions/ADR-061-lets-go-epic-moves-a-stacked-pull-requests-base-itself.md)
- [ADR-063: The lets config describes the team by role, in a section of its own](../../../docs/decisions/ADR-063-the-lets-config-describes-the-team-by-role.md)
- [ADR-064: lets puts the operator's instructions in the prompt, and the prompt wins](../../../docs/decisions/ADR-064-lets-puts-the-operators-instructions-in-the-prompt-and-the-prompt-wins.md)
- [ADR-065: The limit on delegates counts the coordinator's own assignments](../../../docs/decisions/ADR-065-the-limit-on-delegates-counts-the-coordinators-own-assignments.md)

## New Durable ADRs Created

- [ADR-066: The coordinator chooses the reviews from check patterns, and lets reports only facts](../../../docs/decisions/ADR-066-the-coordinator-chooses-the-reviews-from-patterns.md)
- [ADR-067: The pull request records each choice of a review, and a choice stands until the change touches more](../../../docs/decisions/ADR-067-the-pull-request-records-each-choice-of-a-review.md)
