---
id: adr-055
date: 2026-12-19
status: accepted
title: 'ADR-055: Let''s Spec writes to ASD-STE100, named and not copied'
description: Architecture decision record (ADR) for making ASD-STE100, Simplified Technical English, the writing standard for about 80% of its rules, named by name only, with no rule list in the repository
---

<!-- Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-055: Let's Spec writes to ASD-STE100, named and not copied

## Context

Every skill, schema step and delegated review in Let's Spec is text that
an agent reads and acts on. Until now the writing standard was plain
language, as ISO 24495-1 defines it. ASD-STE100, Simplified Technical
English, is a controlled language for technical instructions: one meaning
for each word, short sentences, and one instruction in each sentence. It
fits text that an agent must follow without the author's conversation.
Its approved-word dictionary is the property of ASD and is available
only on request, so a project cannot copy it. Let's Spec follows the
standard only in part, so it cannot claim conformance.

## Decision

ASD-STE100 is the writing standard for every text the *Writing* rule
covers, followed for about 80% of its rules. The writing reference and
the *Writing* rule name the standard by name only. The repository lists
neither the rules it follows nor the rules it leaves out, and copies no
ASD-STE100 text. The reference keeps Let's Spec's own rules for the
reader's needs, the structure of a text and the reader-task check. A
review reports a broken ASD-STE100 rule, in text that its readers can
still use, as a Suggestion that names the rule; such a finding never
blocks by itself.

## Consequences

- Easier: skill text aims at one controlled style, which suits agent
  readers: one instruction per sentence, one meaning per word.
- Easier: the repository holds no copy of the standard to keep in step
  with ASD's releases, and no licensed text.
- Harder: which rules make up the 80% is left to the writer's and the
  reviewer's judgment, so two reviews can disagree on a rule. The
  Suggestion rank keeps that disagreement from blocking a change.
- Harder: a writer needs access to ASD-STE100 itself to know its rules.
  The repository does not give them.
- A later check that enforces the rules needs its own decision on which
  rules it checks, because this record names none.

## Alternatives Considered

### Alternative 1: Keep plain language (ISO 24495-1)
- **Pros**: no change; the four principles are general and well known.
- **Cons**: it sets no rule for sentence form or word choice, so agent
  instructions vary in style.
- **Why not**: the project owner chose ASD-STE100 to replace it.

### Alternative 2: Plain language, and ASD-STE100 beside it
- **Pros**: keeps the ISO principles and adds the STE rules.
- **Cons**: two standards to cite, and a reviewer must decide which wins
  when they differ.
- **Why not**: the project owner chose one standard, ASD-STE100, and kept
  the reader-task rules as Let's Spec's own instead of as a second
  citation.

### Alternative 3: List the 80% in the reference, each rule in the project's words
- **Pros**: writers and reviewers see exactly which rules apply.
- **Cons**: the list drifts from the standard; the dictionary cannot be
  copied, so the list is never complete; every rule needs an example to
  maintain.
- **Why not**: the project owner chose to point to the standard by name
  and copy nothing into the repository.
