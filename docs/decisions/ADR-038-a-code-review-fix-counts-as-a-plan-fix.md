---
id: adr-038
date: 2026-12-07
status: accepted
title: "ADR-038: A fix that the code review names counts as a plan fix, whatever the commit changes"
description: Architecture decision record (ADR) for letting review plan's done rule accept a commit that the Code review section names as a CONFIRMED finding's fix, even when that commit changes code as well as the plan
---

# ADR-038: A fix that the code review names counts as a plan fix, whatever the commit changes

> Builds on [ADR-031](ADR-031-lets-code-applies-a-step-skills-done-rule.md), which has `lets go records` apply review plan's done rule mechanically and trust the fixes that the **Plan review** section's rebuttals name.

## Context

Review plan is done only while every commit after the reviewed commit that changes the plan is a fix that a review asked for. The plan is the change's folder under `openspec/changes/` and the decision records in `docs/decisions/`. Until now, the only fixes were the commits that the **Plan review** section's rebuttals name, and each had to change nothing but the plan. The code review runs later, once every task is built. It can find a defect in a delta spec or a design, and the author fixes each confirmed finding in one commit that changes only what the finding names. Such a commit often changes a spec and the code that implements it together. Under the old rule, that commit made review plan not done again, so `lets-go` reviewed the plan a second time for a change that a review had just asked for.

## Decision

A commit that the pull request's **Code review** section names as the fix for a CONFIRMED finding counts as a fix under review plan's done rule, whatever paths it changes. The section names it in one exact form, `CONFIRMED. Fixed in <commit>:` straight after the number of a numbered item, and `lets go records` reads no other. A fix that the rebuttals name keeps the old rule: it changes only the plan.

## Consequences

- Easier: a code review fix to the plan is one commit, as `lets-review-build` already asks, and the run does not go back to review plan for it.
- Easier: the answer stays the same between the fix commit and the archive commit, so a run that stops in between resumes where it was.
- Harder: `lets go records` now trusts the **Code review** section as it trusts the rebuttals. A commit that the section names but that changes the plan beyond its finding escapes a plan review. Only the review build step's own rule, that a fix changes only what its finding names, guards against that.
- Harder: a fix named in any other form, or dropped when a later code review round replaces the section, makes review plan run again. That costs a round, but never skips one.
- Harder: two skills now write forms that the code reads, `lets-review-plan` and `lets-review-build`, and both must change with `lets/src/go/plan-review.ts`.

## Alternatives Considered

### Alternative 1: A code review fix counts only when it changes nothing but the plan
- **Pros**: one rule for both kinds of fix; nothing outside the plan folders can hide in a commit that skips a plan review.
- **Cons**: the author must split a fix to a spec and its code into two commits, against `lets-review-build`'s rule of one commit per confirmed finding. A fix kept in one commit sends the run back to review plan.
- **Why not**: the split protects nothing. The code half of the fix is outside plan review's reach either way, and the plan half is the same edit in both cases.

### Alternative 2: Leave out every plan edit made after a task is ticked
- **Pros**: no form to read; a fix in any form calls for no new round.
- **Cons**: any edit to the plan during build, named by no review, would skip a plan review too.
- **Why not**: a plan edit that no review asked for must still be reviewed. Only a named fix is exempt.

### Alternative 3: Keep the old rule, and review the plan again after a code review fix
- **Pros**: no change; every plan edit after the review gets a second look.
- **Cons**: the second review checks an edit that a review already asked for, and costs a model session. The `done` answer flips to `false` at the fix and back to `true` at the archive.
- **Why not**: it spends a review on work another review already judged, and makes a stopped run repeat a step for no new reason.
