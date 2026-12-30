// lets go assignments: start, print, wait on and end the assignment record of
// a goal, the file in which lets keeps every assignment of one lets-go run.
// The record's format and fold live in delegate/assignment-record.ts. No
// process access here; everything comes through deps.
import type { Deps } from '../io.ts';

// words: every argument, of which exactly one is the goal. start, wait and
// end: at most one. timeoutMinutes: with wait only, a positive number, as
// given, so run names a bad one.
export type AssignmentsOptions = {
  words: string[];
  start?: boolean;
  wait?: boolean;
  end?: boolean;
  timeoutMinutes?: string;
};

// The exit code: 0 the record is on stdout, 2 usage, 4 not in a Git
// repository or a file cannot be read or written, 6 --wait passed its limit.
export function run(_options: AssignmentsOptions, _deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  throw new Error('not implemented');
}
