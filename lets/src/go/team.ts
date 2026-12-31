// lets go team: tell lets-go which guidance the lets config in effect gives
// each role, and the one line it shows the user. Reads only version and
// team, so a delegate or go section that another command would reject does
// not stop it. Asks no resolver. No process access here; everything comes
// through deps.
import type { Team } from '../delegate/config.ts';
import type { Deps } from '../io.ts';

// The line on stdout, with its keys in this order.
export type TeamLine = { roles: Team; line: string | null };

// The line lets-go prints: for each kind of guidance, the source for every
// role, as "Team guidance: selection: <groups>; instructions: <groups>."
// null when no text applies to any role.
export function lineOf(_team: Team): string | null {
  throw new Error('not implemented');
}

// The exit code: 0 ok, 2 a bad config or team section, with stdout empty.
export async function run(_deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  throw new Error('not implemented');
}
