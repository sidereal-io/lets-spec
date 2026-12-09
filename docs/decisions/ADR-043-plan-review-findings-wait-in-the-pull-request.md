---
id: adr-043
date: 2026-12-08
status: accepted
title: 'ADR-043: A plan reviewer''s findings wait in the Plan review section, and plan is not done until its author answers them'
description: Architecture decision record (ADR) for carrying a plan reviewer's findings to the plan's author through a Plan review section with no verdict, and for reading that state as plan not done
---

# ADR-043: A plan reviewer's findings wait in the Plan review section, and plan is not done until its author answers them

> Builds on [ADR-019](ADR-019-reviews-record-in-the-pull-request.md): each review records in the pull request description, under its own heading, with a `Reviewed:` line first.

## Context

In a `lets-go` run, the plan reviewer and the plan's author run in two separate sessions. `lets-go` starts the read-only reviewer, and a later round of the plan step checks the findings, fixes or rebuts each one, and writes the verdict. Between the two, the findings must be kept somewhere. `lets-go` keeps no state of its own outside a scratch folder, and a run that stops between the reviewer and the author's round must resume from Git and GitHub alone. The walk runs the first step that `lets go records` says is not done, one row at a time, and has no rule for going back to an earlier row.

## Decision

The findings wait in the pull request's **Plan review** section: the `Reviewed:` line, the reviewer, the round and the findings, with no `- **Verdict:** ` line. The author's round completes that same section with each finding's check, the verdict and the rebuttals. While the section has findings and no verdict on a commit that is still in the branch with no later plan change, or an `APPROVE_WITH_CHANGES` verdict whose required changes do not all have a fix that holds up, `lets go records` reports plan as not done. Any other unfinished review, such as `REVISE` or a plan change after the review, waits for a new reviewer instead.

## Consequences

- Easier: a stopped run resumes from the pull request with no new state. Plan is the first row that is not done, so the walk runs the author's round, and the existing check after a `done` report, that plan is now done, also proves the round wrote a verdict.
- Easier: the person who merges sees the findings where they see the final review, and nothing is left behind in a comment or a second section.
- Easier: `lets-review-plan` run alone records the findings the same way, so its own stopped review also resumes from the section.
- Harder: the section has two writers, the session that ran the reviewer and the author's round, and a new state, findings with no verdict, that `lets go records` must read. The writer of the findings must keep the section parseable: it indents every line of a finding after its first by at least three spaces, so no reviewer text can pass as a `## ` heading, a `- **Verdict:** ` line or a `Reviewed: ` line.
- Harder: "plan is done" no longer means only "the change state is ready". A reader of the `done` key must know that a waiting review makes plan not done, so the command's help says it.
- Harder: anyone with write access can edit the section, as with every review record. A hand edit that removes the findings sends the run to a new review.

## Alternatives Considered

### Alternative 1: A pull request comment holds the findings
- **Pros**: the **Plan review** section keeps one writer and its current shape.
- **Cons**: anyone can comment, so `lets-go` and the author's round must check who wrote the comment and which commit it covers. A second record of the same review lives apart from the section the person who merges reads.
- **Why not**: the trust check on comment authors is new work, and the review's history would be split across two places.

### Alternative 2: A separate section, such as `## Plan review findings`
- **Pros**: the **Plan review** section's format does not change.
- **Cons**: for a while the body holds two plan-review sections, and the author's round must remove one. A run that stops halfway leaves both.
- **Why not**: two sections for one review make the record harder to read and add a cleanup step that can fail.

### Alternative 3: A new key in the output of `lets go records`, such as the next step to run
- **Pros**: the waiting state is named outright.
- **Cons**: every reader of the output must learn a new field, and the walk still needs a rule to go back from review plan to plan.
- **Why not**: reading the waiting state as plan not done reuses the walk's existing rule and its existing check after a `done` report.
