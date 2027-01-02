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
import type { Intent } from './intents.ts';
import { keepReport, withRecorded } from './messages.ts';

// messageFile: the final message, read from the working directory.
export type ReadOptions = { messageFile: string };

// The exit code: 0 a report is on stdout, whatever its outcome, 2 usage.
export function read({ messageFile }: ReadOptions, deps: Deps): Promise<number> {
  return guarded(deps, async () => {
    const text = readMessage(messageFile, deps);
    // A record or a file that cannot be written is said on stderr, and the
    // report and the exit code stay as they are.
    const warn = (error: Error) => deps.stderr(`lets delegate: ${error.message}\n`);
    const handOff = await findHandOff(deps);
    const report = handOff === null ? readReport(text) : withRecorded(handOff, readReport(text), handOff, handOff.root, deps.io, warn);
    const line = printedReport(report, deps.io.now());
    deps.stdout(line);
    if (handOff === null) return EXIT.ok;
    for (const write of [() => keepReport(handOff.record, handOff.session, line, deps.io), () => endHandOff(handOff, report, deps.io)]) {
      try {
        write();
      } catch (error) {
        warn(error as Error);
      }
    }
    return EXIT.ok;
  });
}

// The one session handed back in this checkout, in the open record. from is
// its role, and exit the exit code of the step run that handed it back.
type HandOff = { root: string; record: string; session: string; from: Intent; pid: number; exit: number | null };

// A coordinator works in one checkout at a time, so that session is the one
// whose final message this is. With none, or several, it cannot tell, and
// gives null. A story's hand-off is not counted: the epic run walks that
// story's steps in the same checkout, and epic settle ends it.
async function findHandOff({ cwd, io }: Pick<Deps, 'cwd' | 'io'>): Promise<HandOff | null> {
  const root = await findRepoRoot(cwd, io);
  const open = root === null ? null : openRecord(root, io);
  if (root === null || open === null) return null;
  const handedBack = fold(open.lines, processAlive(io)).handedBack.filter((entry) => entry.checkout === root && entry.role !== 'story');
  if (handedBack.length !== 1) return null;
  const [{ session, role, pid, exit }] = handedBack;
  return { root, record: open.record, session, from: role, pid, exit };
}

function endHandOff({ record, session, pid, exit }: HandOff, report: Report, io: Pick<Deps['io'], 'appendFile' | 'now'>): void {
  append(record, {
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
