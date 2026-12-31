// subagent, the default resolver. lets asks it last, so it never declines,
// and it starts no session: a review is exit 3, for the review skills'
// subagent step, and a step saves the prompt and is exit 3, for the caller
// to run it in a subagent.
import type { Adapter } from '../kit/adapter.ts';
import { Refused } from '../kit/errors.ts';
import type { Io } from '../kit/io.ts';
import { savePrompt } from '../kit/saved-prompt.ts';

export function createAdapter(io: Io): Adapter {
  return {
    name: 'subagent',
    detect: () => true,
    // It can run no model, so it lists none.
    options: async () => [],
    // The default starts no review session. Exit 3 sends the review skills
    // to their subagent step.
    run: async () => {
      throw new Refused('no resolver started a session here, so no fresh session can run. Run the review in a subagent.');
    },
    // No step session either. It saves the prompt lets composed, answers
    // and all, so the caller's subagent gets the same text a resolver would.
    // Asked again for the next model, it writes the same file again.
    step: async ({ cwd, name, prompt }) => {
      const saved = savePrompt(io, cwd, name, prompt);
      throw new Refused(`no resolver started a session here, so no fresh session can run. Run the step in a subagent with the prompt saved in ${saved}. Then run lets delegate step read --message-file <file> on its final message.`);
    },
    // It issues no handle, so it has nothing to finish.
    finish: async () => {},
  };
}
