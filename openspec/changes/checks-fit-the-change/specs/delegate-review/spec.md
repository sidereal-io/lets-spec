## ADDED Requirements

### Requirement: Review build runs no code review that lets-go omitted
When the step prompt has a `## Omitted review` section that says that the coordinator omitted the code review, `lets-review-build` SHALL start no reviewer and write no **Code review** section. It SHALL then finish the change as on every flow: it reports test ownership, follows the finishing rules, verifies, archives and marks the pull request ready. An earlier **Code review** section SHALL stay as it is. Only the step prompt omits the review. When a person runs the skill alone, with no such section in its prompt, the flow's schema decides as before, whatever the **Check choices** section of the pull request holds.

#### Scenario: A dependency bump
- **WHEN** the flow is `lets-standard`, every task is ticked, the step prompt's `## Omitted review` section says that the code review is omitted, and the pull request has no **Code review** section
- **THEN** the step starts no session with `--for review-build`, writes the **Test ownership** section, archives the change, and marks the pull request ready with no **Code review** section

#### Scenario: A person runs the skill alone
- **WHEN** the flow is `lets-standard`, the **Check choices** section records the code review as omitted, and a person invokes `lets-review-build` with no step prompt
- **THEN** the skill reviews the branch's code before it finishes the change

### Requirement: Plan review covers a lets-minimal change
`lets-review-plan` SHALL review an OpenSpec change on `lets-minimal` as it reviews one on `lets-standard`. The plan SHALL be the files that the change has among `brainstorm.md`, `proposal.md`, `specs/`, `design.md`, `adr.md` and `tasks.md`, and the decision records that it adds. A file that the change's schema does not have SHALL not be a finding. The checks that read `design.md` or `proposal.md` SHALL apply only when the change has the file. The skill SHALL not say that only a change on `lets-standard` gets a plan review. It SHALL not decide if the review is needed: `lets-go` does.

#### Scenario: A lets-minimal plan
- **WHEN** `lets-go` gives out review plan for a change on `lets-minimal` that has `brainstorm.md`, `specs/go-records/spec.md` and `tasks.md`
- **THEN** the review prompt names those three as the plan and names no `design.md`, and the pull request gets a **Plan review** section

### Requirement: A plan review after the first tick adds a task for what must be built
Once a task of the change is ticked, code can exist for the plan that `lets-review-plan` reviews. When a fix of a finding then changes what must be built, and no unticked task covers it, the skill SHALL say to add an unticked task for it to `tasks.md`, in the commit of the fix. This holds for a revision after `REVISE` and for a required change under `APPROVE_WITH_CHANGES`, whose item SHALL name the task. A fix changes what must be built when the code, the tests or a document outside the plan no longer agrees with the plan after it. A fix that only corrects the text of the plan SHALL add no task. A ticked task SHALL stay ticked.

#### Scenario: A required change to a built requirement
- **WHEN** every task is ticked, the build changed `design.md`, a new round gives `APPROVE_WITH_CHANGES`, and its required change gives a built command another exit code
- **THEN** the item of **Required changes** names the new task, and the fix commit changes the delta spec and adds an unticked task to `tasks.md`, so that `lets go records` maps `review-plan` to `true` and `build` to `false`

#### Scenario: A corrected sentence
- **WHEN** every task is ticked, and the one required change of the new round corrects a file path in `design.md`
- **THEN** the fix commit adds no task, and `lets go records` maps `build` to `true`

### Requirement: The review skills count an archive commit and its exact revert as no change
*Check an earlier review* in `lets-review-plan` SHALL say that the archive commit of the change and its exact revert are no change to the plan, so neither calls for a new round. *Check an earlier review* in `lets-review-build` SHALL say that the archive commit and its exact revert, compared on every path, call for no new review. Both SHALL say that a revert that also changes something else is not exact. `lets go records` applies the same rule, as *An archive commit and its exact revert change no plan* in the `go-records` capability says.

#### Scenario: A reopened plan
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit archives the change, `git revert` of that commit follows, and someone runs `lets-review-plan`
- **THEN** the skill says that the review is finished, starts no reviewer and changes nothing

#### Scenario: A reopened change with a code fix
- **WHEN** a **Code review** section covers `9c0ffee`, the change is archived and reverted, and a later commit that no item names changes `lets/src/go/records.ts`
- **THEN** `lets-review-build` reviews the code again because of that commit, not because of the archive commit or its revert
