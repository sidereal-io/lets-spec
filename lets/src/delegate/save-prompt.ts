// lets delegate step save-prompt: save the prompt that lets delegate step
// run would send to a reviewer, so a review skill that runs its review in a
// subagent gives it the same text as a session. No process access here; everything
// comes through deps.
import type { Deps } from '../io.ts';
import type { Intent } from './intents.ts';

// for: any intent, so that run can say why a step's is refused.
export type SavePromptOptions = { for: Intent; name: string; promptFile: string };

// The line on stdout: the absolute path of the saved prompt.
export type SavePromptLine = { promptFile: string };

// Saves promptFile's text, with the instructions that apply to the role, as
// .workspace/lets-delegate/<name>.prompt.md in the repository root, and
// prints a SavePromptLine. name is normalized as a session's is, but not cut
// short, so the two reviews of a long change name never share a file. An
// earlier file is replaced.
//
// The exit code: 0 saved, 2 usage: for is no reviewer, promptFile cannot be
// read or is empty, or the config is not valid. At 2, stdout is empty and
// nothing is saved. It asks no resolver, starts no session, and leaves the
// assignment record alone.
export async function run(_options: SavePromptOptions, _deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  throw new Error('not implemented');
}
