// lets delegate step read: print the step report a session's final message
// ends with, as lets delegate step run prints it. It is for a step that ran
// outside lets, such as in a subagent after step run exited 3, so it starts
// no session and reads no lets config. No process access here; everything
// comes through deps.
import { resolve } from 'node:path';
import type { Deps } from '../io.ts';
import { EXIT, UsageError } from '../resolvers/kit/errors.ts';
import { guarded } from './guarded.ts';
import { printedReport, readReport } from './report.ts';
import type { Report } from './report.ts';
import { append, fold, isoAt, openRecord, processAlive } from './assignment-record.ts';
import { findRepoRoot } from './git.ts';

// messageFile: the final message, read from the working directory.
export type ReadOptions = { messageFile: string };

// The exit code: 0 a report is on stdout, whatever its outcome, 2 usage.
export function read({ messageFile }: ReadOptions, deps: Deps): Promise<number> {
  return guarded(deps, async () => {
    const text = readMessage(messageFile, deps);
    const report = readReport(text);
    deps.stdout(printedReport(report, deps.io.now()));
    // The report is on stdout already, so a record that cannot be written
    // is said on stderr, and the exit code stays 0.
    try {
      await endHandOff(report, deps);
    } catch (error) {
      deps.stderr(`lets delegate: ${(error as Error).message}\n`);
    }
    return EXIT.ok;
  });
}

// Records the end of the one session handed back in this checkout, with the
// report's outcome: a coordinator works in one checkout at a time, so that
// session is the one whose final message this is. With none, or several,
// it cannot tell, and records nothing. A story's hand-off is not counted:
// the epic run walks that story's steps in the same checkout, and epic
// settle ends it.
async function endHandOff(report: Report, { cwd, io }: Pick<Deps, 'cwd' | 'io'>): Promise<void> {
  const root = await findRepoRoot(cwd, io);
  const open = root === null ? null : openRecord(root, io);
  if (open === null) return;
  const handedBack = fold(open.lines, processAlive(io)).handedBack.filter((entry) => entry.checkout === root && entry.role !== 'story');
  if (handedBack.length !== 1) return;
  // exit stays the exit code of the step run that handed the session back.
  const [{ session, pid, exit }] = handedBack;
  append(open.record, {
    event: 'end', at: isoAt(io.now()), session, pid, exit, outcome: report.outcome, resolver: null, model: null, handle: null,
  }, io);
}

// The text of messageFile. io.readFile gives null for a file that does not
// exist, and throws for others, such as a folder; each is a usage error.
function readMessage(messageFile: string, { cwd, io }: Pick<Deps, 'cwd' | 'io'>): string {
  const fail = () => new UsageError(`cannot read --message-file ${messageFile}`);
  let text: string | null;
  try {
    text = io.readFile(resolve(cwd, messageFile));
  } catch {
    throw fail();
  }
  if (text === null) throw fail();
  return text;
}
