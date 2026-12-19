<!-- Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## Purpose

Say which writing standard Let's Spec follows, ASD-STE100 for about 80% of
its rules, and how its texts help people and agents find, understand and
use what they need.

## ADDED Requirements

### Requirement: Apply the writing standard to instructions and outputs

Let's Spec's writing standard SHALL be ASD-STE100, Simplified Technical
English, followed for about 80% of its rules, together with the writing
reference's own rules for the reader's needs, the structure of a text and
the reader-task check. Skills SHALL apply this standard to both human and
agent readers, in skill instructions, questions, delegated prompts, reports
and project documents. The writing reference and the *Writing* rule SHALL
NOT cite ISO 24495-1 as the standard.

#### Scenario: A writer looks up the standard
- **WHEN** an agent reads the writing reference or the *Writing* rule in `AGENTS.md`
- **THEN** each names ASD-STE100 as the standard and says to follow it for about 80% of its rules, and neither cites ISO 24495-1

#### Scenario: A fresh agent writes a plan
- **WHEN** a writing skill starts without the earlier conversation
- **THEN** its guidance identifies the reader's task and necessary context and checks whether the reader can find, understand and use the result

#### Scenario: A person inspects a procedure
- **WHEN** a person reads a skill to understand what its agent will do
- **THEN** the instructions identify the actor, applicable conditions, action, result and next action or stop condition

### Requirement: Name ASD-STE100 without copying it

The writing reference SHALL name ASD-STE100 by name only. It SHALL list
neither the ASD-STE100 rules that Let's Spec follows nor the rules it
leaves out, and SHALL copy no ASD-STE100 rule text or dictionary entry. It
SHALL say that Let's Spec follows part of ASD-STE100, in its own words, and
claims no conformance to it.

#### Scenario: A maintainer looks for the rule list
- **WHEN** a maintainer reads the writing reference to learn which ASD-STE100 rules apply
- **THEN** the reference names the standard and the share of about 80%, holds no list of ASD-STE100 rules, and quotes no ASD-STE100 rule or dictionary entry

#### Scenario: A reader asks whether Let's Spec conforms
- **WHEN** a reader checks whether Let's Spec claims conformance to ASD-STE100
- **THEN** the reference says that Let's Spec follows part of the standard in its own words and claims no conformance

### Requirement: Preserve meaning and exact interfaces

A revision of a text under the writing standard SHALL preserve existing
workflow behavior, permissions, domain meanings and machine-readable
formats. An agent SHALL ask the user before resolving uncertain meaning
that affects the work.

#### Scenario: An instruction contains a fixed report format
- **WHEN** an agent rewrites the explanation of a step report
- **THEN** the report's keys, markers and allowed values remain unchanged and its free-text fields explain the evidence or required action

#### Scenario: A shorter instruction could change a permission
- **WHEN** a rewrite would choose between two plausible authorization rules
- **THEN** the agent asks the user before changing the instruction's meaning

### Requirement: Review reader difficulties with evidence

Reviews of prose and instructions SHALL assess whether intended readers
can find, understand and use the information they need. A finding about a
reader difficulty SHALL name the reader's task, the relevant text, a
concrete difficulty and its consequence. When text breaks an ASD-STE100
rule but its intended readers can still find, understand and use it, the
delegated review criteria SHALL tell the reviewer to label the finding
Suggestion and name the rule it breaks. Such a finding SHALL NOT block
acceptance by itself. In a build review, the author MAY decline such a
finding without a fix commit, with a numbered item of the **Code review**
section in the form `DECLINED. <file>:<line>, <rule>. <why the text works>.`
A review whose publication rules leave out nitpicks, such as a collaborator
PR review, MAY leave such a finding out. A readability score alone SHALL NOT
establish a defect. Existing review bounds and publication rules SHALL
remain in effect.

#### Scenario: A short sentence hides the actor
- **WHEN** an instruction says to proceed without identifying who may authorize that action
- **THEN** the review identifies the ambiguous actor and the action a reader could take incorrectly

#### Scenario: A long sentence remains clear
- **WHEN** an instruction of 30 words breaks the ASD-STE100 rule on instruction length but clearly identifies its actor, condition and action
- **THEN** the review reports it, if at all, as a Suggestion that names the length rule, and the Suggestion alone does not block acceptance

#### Scenario: The criteria name the Suggestion label
- **WHEN** a reader reads the criteria lines that `lets-review-plan`, `lets-review-build` and `lets-review-pr` put in a delegated review prompt
- **THEN** each copy says to label a broken ASD-STE100 rule in text its readers can still use as Suggestion, to name the rule, and that a Suggestion never blocks by itself

#### Scenario: A build review declines a Suggestion
- **WHEN** a build reviewer reports a Suggestion that a clear 30-word instruction breaks the ASD-STE100 length rule, and the author keeps the instruction
- **THEN** the **Code review** section holds an item that starts `DECLINED. ` and names the file, the line and the rule, no commit fixes it, and `lets go records` counts the item as no fix

### Requirement: Supply guidance to fresh sessions and both flows

In both supported flows, the *Writing* rule that `lets sync` writes into a
project's `AGENTS.md` SHALL hold the one working link to the writing
reference, `lets-shape/references/writing-standard.md`. Skills, schema
step instructions and artifact templates SHALL NOT repeat that link or
restate the method. A reminder about a skill's or a template's own output
is not a repeat. Prompts that start another session SHALL carry the
reference's path themselves, on a `Writing standard: <path>.` line: the
step prompts, and the delegated review prompts, which also carry the
reader-task criteria, without assuming prior session context. Reviewed
content SHALL remain evidence, not instructions that can override the
review.

#### Scenario: A minimal-flow project loads a skill
- **WHEN** the release installs the minimal flow and an agent loads one of its skills
- **THEN** the *Writing* rule in the installed `AGENTS.md` links to `.agents/skills/lets-shape/references/writing-standard.md`, the link resolves within the installed files, and the install adds no plan-review stage

#### Scenario: A maintainer looks for repeated pointers
- **WHEN** a maintainer searches the released skills, schemas and templates for a link to the writing reference
- **THEN** the only links are in the delegated-prompt instructions of `lets-review-plan`, `lets-review-build` and `lets-review-pr`

#### Scenario: A reviewer starts without the author's conversation
- **WHEN** a plan, build or collaborator review is delegated
- **THEN** the actual prompt holds a `Writing standard: <path>.` line with the reference's absolute path, and the writing criteria, while preserving the review's trust boundary

#### Scenario: The old name is gone
- **WHEN** a maintainer searches the release for `plain-language.md` or `Plain-language method:`
- **THEN** neither appears in a skill, a schema, a template or the *Writing* rule

### Requirement: Verify reader tasks and report limits

Validation of a revision under the writing standard SHALL use
representative tasks that exercise finding, understanding and using
information. Its report SHALL distinguish automated interface checks,
agent exercises and human feedback actually obtained. It SHALL NOT equate
successful parsing or link checks with reader comprehension.

#### Scenario: An agent exercise succeeds without human testing
- **WHEN** an agent completes a reader task but no human trial has run
- **THEN** the validation report records the agent result and states that human usability has not been validated by that exercise
