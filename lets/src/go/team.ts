// lets go team: tell lets-go which guidance the lets config in effect gives
// each role, and the one line it shows the user. Reads only version and
// team, so a delegate or go section that another command would reject does
// not stop it. Asks no resolver. No process access here; everything comes
// through deps.
import { readLetsConfig, teamOf } from '../delegate/config.ts';
import type { Team } from '../delegate/config.ts';
import { guarded } from '../delegate/guarded.ts';
import { INTENTS } from '../delegate/intents.ts';
import type { Deps } from '../io.ts';
import { EXIT } from '../resolvers/kit/errors.ts';

// The line on stdout, with its keys in this order.
export type TeamLine = { roles: Team; line: string | null };

// The line lets-go prints: for each kind of guidance, the source for every
// role, as "Team guidance: selection: <groups>; instructions: <groups>."
// null when no text applies to any role.
export function lineOf(team: Team): string | null {
  const groups = (kind: 'selectionSource' | 'instructionsSource'): string => {
    const own = INTENTS.filter((role) => team[role][kind] === 'role');
    if (own.length === INTENTS.length) return 'all roles (role)';
    // A role without its own text has the text of team.default, or none, as
    // every other such role has.
    const rest = team[INTENTS.find((role) => team[role][kind] !== 'role')!][kind];
    if (own.length === 0) return `all roles (${rest})`;
    const names = own.length === 1 ? own[0] : `${own.slice(0, -1).join(', ')} and ${own.at(-1)}`;
    return `${names} (role), all other roles (${rest})`;
  };
  if (INTENTS.every((role) => team[role].selection === null && team[role].instructions === null)) return null;
  return `Team guidance: selection: ${groups('selectionSource')}; instructions: ${groups('instructionsSource')}.`;
}

// The exit code: 0 ok, 2 a bad config or team section, with stdout empty.
export function run(deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    const { document, fileAt } = await readLetsConfig(deps);
    const roles = teamOf(document, fileAt);
    const printed: TeamLine = { roles, line: lineOf(roles) };
    deps.stdout(`${JSON.stringify(printed)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}
