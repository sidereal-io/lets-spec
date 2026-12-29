## Story

#434 request-lookup — one lets command finds the issue a request names, with its blockers and its branch.
https://github.com/sidereal-io/lets-spec/issues/434

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What input does the command take? | An issue key, the current branch, or no input. An idea in words is not an input: it still goes to the shape step. | Evidence: #434 packet, **Scope** |
| D2 | Which parts of the start of a run are out of scope? | The packet check and the route (#443), and the claim and the branch entry (#435). They stay in `lets-go` as they are. | Evidence: #434 packet, **Scope** out |
| D3 | Does *Check the prerequisite* of a glossary handoff move into the command? | No. It reads the **Glossary handoff** prose of the story and its owner issues, which needs judgment. It stays in `skills/lets-go/references/glossary-handoff.md`. | Evidence: `skills/lets-go/references/glossary-handoff.md`, *Check the prerequisite*; #432 **Scope** (the skill keeps the work that needs judgment) |
| D4 | Does the question-mode word move into the command? | No. When the word sits beside an idea, the run asks the user which reading is meant. That needs a person, so it stays in *Read the request*. | Evidence: `skills/lets-go/SKILL.md`, *Read the request* |
| D5 | How does a test run the command? | Black-box, with a stand-in `gh` on `PATH`, as `tests/support/lets.ts` gives. | Evidence: #434 packet, **Scope** in 4; `tests/support/lets.ts` |

Open questions, not yet settled (see the step report):

1. With no input, what does the command give back?
2. Does the command read the change's pull request, and stop on a merged or closed one before the claim?
3. How does the command tell a rejected change from a story that was shaped again after its pull request closed (#429)?
4. Does the command take the one word left of the request and run the key check itself?

## Changes from the story

None yet.

Confirmed by user: no
