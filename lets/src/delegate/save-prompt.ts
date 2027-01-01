// lets delegate step save-prompt: save the prompt that lets delegate step
// run would send to a reviewer, so a review skill that runs its review in a
// subagent gives it the same text as a session. No process access here;
// everything comes through deps.
import { join } from 'node:path';
import type { Deps } from '../io.ts';
import { normalizeName } from '../resolvers/kit/adapter.ts';
import { EXIT, UsageError } from '../resolvers/kit/errors.ts';
import { savePrompt } from '../resolvers/kit/saved-prompt.ts';
import { readConfig } from './config.ts';
import { repoRoot } from './git.ts';
import { guarded } from './guarded.ts';
import { isReviewer, REVIEWER_INTENTS } from './intents.ts';
import type { Intent } from './intents.ts';
import { readPromptFile } from './prompt-file.ts';
import { withTeam } from './report.ts';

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
export function run({ for: intent, name, promptFile }: SavePromptOptions, deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    if (!isReviewer(intent)) {
      throw new UsageError(`--for must be ${REVIEWER_INTENTS.join(' or ')}, got ${intent}: only a reviewer's prompt is saved this way.`);
    }
    const { team } = await readConfig(deps);
    const prompt = withTeam(readPromptFile(promptFile, deps), intent, team);
    const root = await repoRoot(deps.cwd, deps.io);
    const saved: SavePromptLine = { promptFile: join(root, savePrompt(deps.io, root, normalizeName(name, Infinity), prompt)) };
    deps.stdout(`${JSON.stringify(saved)}\n`);
    return EXIT.ok;
  });
}
