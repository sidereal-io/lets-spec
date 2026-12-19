<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: One comment explains the result

The review SHALL publish one consolidated PR comment identifying the revision, completed passes and reason for stopping. Concerns SHALL appear in descending order of perceived criticality, with evidence, likely consequence, uncertainty and suggested next steps. It SHALL distinguish observations, interpretations and suggested remedies, separate unresolved questions, use polite language and leave decisions with people. It SHALL identify criticality as the reviewer's assessment and distinguish severity from confidence. The comment SHALL start by stating that it is an AI-generated review, name the models used, and make clear that it is posted through the invoking user's account. It SHALL put useful findings before process details, and keep detailed review records in a collapsible section without hiding material uncertainty. It SHALL NOT publish the examiner–challenger transcript.

#### Scenario: Several concerns survive
- **WHEN** a review has concerns of different potential consequence and confidence
- **THEN** the comment ranks them by perceived criticality, explains each likely consequence, and states confidence separately

#### Scenario: No concern survives
- **WHEN** all completed passes leave no substantive supported concern
- **THEN** one comment reports that outcome, the reviewed revision, completed passes, limits and stopping reason without an automatic approval verdict

#### Scenario: Publication fails
- **WHEN** the comment cannot be posted or its outcome cannot be determined
- **THEN** the reviewer reports the failure or unknown outcome, preserves the prepared text locally, and does not claim success or blindly post a duplicate
