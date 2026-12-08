## 1. The step prompt names both schemas

- [ ] 1.1 [medium] `lets go step-prompt --for plan`, `review-plan`, `build` and `review-build` read the flow's schema, the value of the first line that starts with `schema:` in `openspec/config.yaml` under the repository root, and print the second line as `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, in `lets/src/go/step-prompt.ts` (`walkHead`). The test repository in `tests/go/step-prompt.test.ts` (`promptRepo`) gets an `openspec/config.yaml` with `schema: lets-standard` by default, and the walk-step tests assert the new line, as the *prints a walk step's prompt* scenarios and *A lets-minimal change on a lets-standard flow* say (verify: node --test tests/go/step-prompt.test.ts)
- [ ] 1.2 [easy] A walk step exits 2, prints nothing on stdout and names `openspec/config.yaml` on stderr when that file is missing or holds no line that starts with `schema:`; only the first `schema:` line counts. Add a test for each of the three scenarios in *The step prompt names the flow's schema* (verify: node --test tests/go/step-prompt.test.ts)
- [ ] 1.3 [medium] `lets go step-prompt --for story` reads the flow's schema the same way and prints the same second line, in `storyPrompt`. It now needs the repository root, so outside a git repository it exits 2 and says the folder is not in a git repository; it still reads no plain-language reference. Update the story prompt test to `--schema lets-minimal` and the new second line, and add the *story prompt needs the config file too* and *story prompt outside a git repository* tests (verify: node --test tests/go/step-prompt.test.ts)
- [ ] 1.4 [easy] `lets go step-prompt --for shape` still reads no `openspec/config.yaml`: add a test that runs it with no config file and asserts exit 0 and no `Flow schema:` on stdout. Update the module's header comment to say the command reads `openspec/config.yaml` for the flow's schema, as *only prints* now says (verify: node --test tests/go/step-prompt.test.ts)

## 2. The skills read the right schema

- [ ] 2.1 [easy] *Start* in `skills/lets-review-build/SKILL.md` says that only the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, and that neither the change's schema nor the route line in a `lets-go` step prompt does, as *Review build ends the run* says (verify: pnpm test)
- [ ] 2.2 [easy] Step 1 of *Take up the story run* in `skills/lets-go/references/story-run.md` says to take `<schema>` from the `Change schema:` label on the story prompt's second line, as *A story run's child walks only the step table* says (verify: pnpm test)

## 3. Integration

- [ ] 3.1 [easy] Every requirement in the change's specs has a test in `tests/go/step-prompt.test.ts` or a matching line in the skill text; the full suite, the flake check and OpenSpec validation pass (verify: pnpm test && nix flake check && mise run check)
