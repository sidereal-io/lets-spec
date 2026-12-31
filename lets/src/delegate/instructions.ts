// lets delegate step instructions: tell a skill what can run for a
// delegation before it runs one. Asks the first resolver that does not
// decline the kind of session the intent runs which models it can run, and
// adds the guidance for the intent. It starts no session. No process
// access here; everything comes through deps.
import { KEBAB, type StepCommits, stepCommits } from '../go/records.ts';
import { runner } from '../go/read.ts';
import type { Deps } from '../io.ts';
import { checkNoOldGuidance, guidanceFor, readConfig } from './config.ts';
import type { RoleGuidance } from './config.ts';
import { EXIT } from '../resolvers/kit/errors.ts';
import { type Family, parseModel } from '../resolvers/kit/families.ts';
import { guarded } from './guarded.ts';
import { inAdapter, pick } from './lookup.ts';
import { kindFor } from './intents.ts';
import type { Intent } from './intents.ts';

export type InstructionsOptions = { for: Intent };

// The line on stdout, with its keys in this order. selection is the text
// that applies to the role, for. The line holds no instructions text: lets
// delegate step run adds that to the prompt.
export type InstructionsLine = {
  for: Intent;
  resolver: string;
  options: string[];
} & Pick<RoleGuidance, 'selection' | 'selectionSource'>;

// The step commit whose Co-Authored-By trailers name the builder families
// an intent's options move behind (ADR-050). Every other intent reads none.
const BUILDER_COMMIT: Partial<Record<Intent, keyof StepCommits>> = {
  test: 'contracts',
  build: 'test',
};

// The families the builder commit's Co-Authored-By trailers name, for the
// change named by the current branch. Empty when the intent reads no commit,
// there is no branch, no commit, no trailer that parses, or any Git read
// fails: the family order is a preference, so it never fails the command.
async function builderFamilies(deps: Pick<Deps, 'io' | 'cwd'>, intent: Intent): Promise<Set<Family>> {
  const which = BUILDER_COMMIT[intent];
  const families = new Set<Family>();
  if (which === undefined) return families;
  try {
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const git = runner(deps.io, root);
    const branch = (await git('git', ['branch', '--show-current'])).trim();
    if (!KEBAB.test(branch)) return families;
    const oid = (await stepCommits(deps.io, root, branch))[which];
    if (oid === null) return families;
    const values = await git('git', ['log', '-1', '--format=%(trailers:key=Co-Authored-By,valueonly,unfold,separator=%x1F)', oid]);
    for (const value of values.split('\x1F')) {
      const family = parseModel(value.trim())?.family;
      if (family !== undefined) families.add(family);
    }
  } catch {
    return new Set();
  }
  return families;
}

// options with the models outside families first, then the rest, each in
// the resolver's order. A model that does not parse counts as outside.
function otherFamiliesFirst(options: string[], families: Set<Family>): string[] {
  const builder = (option: string) => {
    const family = parseModel(option)?.family;
    return family !== undefined && families.has(family);
  };
  return [...options.filter((option) => !builder(option)), ...options.filter(builder)];
}

// The exit code: 0 ok, 2 usage, a bad guidance, or every resolver declined,
// 4 the outcome is unknown.
export function run({ for: intent }: InstructionsOptions, deps: Deps): Promise<number> {
  return guarded(deps, async () => {
    const { config, fileOf } = await readConfig(deps);
    // Checked first, so an old or bad guidance asks no resolver.
    checkNoOldGuidance(config, fileOf);
    const guidance = guidanceFor(config, intent, fileOf);
    const adapter = await pick(kindFor(intent), { ...deps, config, fileOf });
    const listed = await inAdapter(() => adapter.options((message) => deps.stderr(`lets delegate: ${message}\n`)));
    // After the resolver answered, so a declined or bad config fails as before.
    const options = otherFamiliesFirst(listed, await builderFamilies(deps, intent));
    deps.stdout(`${JSON.stringify({ for: intent, resolver: adapter.name, options, guidance })}\n`);
    return EXIT.ok;
  });
}
