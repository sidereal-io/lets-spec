<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-19

## Review Summary

ADR review completed for this change. Of the design's eight decisions, the
choice of writing standard qualifies: a maintainer could add a rule list
or return to ISO 24495-1 without knowing why, and the skill text written
under the standard would then need rewriting. The other decisions are
editing choices, cheap to change and visible in the text, so they get no
record. Decision 8, the DECLINED item of a build review, carries out
ADR-055's rule that a Suggestion never blocks; it needs no record of its
own. The renames of decisions 6 and 7 are names, not architecture: the
new names are visible in every link and in the spec folder, and the user
chose them (D8). No in-force record covers the writing standard.

## In-Force ADRs Reviewed

- [ADR-001](../../../docs/decisions/ADR-001-default-delegate-starts-no-session.md) to
  [ADR-054](../../../docs/decisions/ADR-054-code-review-ranks-families-by-what-they-wrote.md):
  the 50 records with status accepted in `docs/decisions/`. None decides
  the writing standard or where skills link to the writing reference.
  [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
  (a step skill owns its rules, and the step prompt only names it) still
  holds: the step prompt keeps naming the reference, now at its new path.

## New Durable ADRs Created

- [ADR-055: Let's Spec writes to ASD-STE100, named and not copied](../../../docs/decisions/ADR-055-lets-spec-writes-to-asd-ste100-named-not-copied.md)
