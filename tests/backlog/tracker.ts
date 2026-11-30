// A stand-in item for the default backlog provider file of provider-file.ts:
// it answers the tracker calls of lets backlog claim and release on one
// item, from state the stand-in keeps between calls. The stand-in imports
// this file for each call, so it imports nothing at run time. Not named
// *.test.ts, so node --test does not run it.
import type { StandInAnswer, StandInReply } from '../support/lets.ts';

/** One item, as the stand-in keeps it between calls. */
export interface TrackerState {
  /** The item's key. Any other key is not found. */
  key: string;
  /** The logins assigned, in the order they were added. */
  assignees: string[];
  /** The active claims, in the order they were posted. */
  claims: { id: number; login: string; token: string }[];
  /** The id the next posted claim gets. */
  nextId: number;
  /** Each Status value written, in order. */
  status: string[];
}

/** A `TrackerState` for the item `PROJ-12`, nobody assigned and no claim, with `partial` on top. */
export function trackerState(partial: Partial<TrackerState> = {}): TrackerState {
  return { key: 'PROJ-12', assignees: [], claims: [], nextId: 1, status: [], ...partial };
}

const json = (value: unknown): StandInReply => ({ stdout: `${JSON.stringify(value)}\n` });

/**
 * Answers one tracker call as the user `data`, a login, and changes
 * `state` as the backend would. A call it does not know exits 127.
 */
export const answerTracker: StandInAnswer = ({ args, state, data }) => {
  const item = state as TrackerState;
  const login = data as string;
  const [verb, key, value] = args;
  if (verb === 'login') return json({ login });
  if (key !== item.key) return verb === 'claims' || verb === 'assignees' ? json({ found: false }) : { stderr: `no item ${key}\n`, code: 1 };
  switch (verb) {
    case 'claims': return json({ found: true, claims: item.claims });
    case 'assignees': return json({ found: true, assignees: item.assignees });
    case 'assign':
      if (!item.assignees.includes(login)) item.assignees.push(login);
      return {};
    case 'unassign':
      item.assignees = item.assignees.filter((user) => user !== login);
      return {};
    case 'post-claim':
      item.claims.push({ id: item.nextId++, login, token: value });
      return json({ posted: true });
    case 'delete-claim':
      item.claims = item.claims.filter((claim) => String(claim.id) !== value);
      return {};
    case 'status':
      item.status.push(value);
      return {};
  }
  return { stderr: `tracker: the stand-in has no answer for ${JSON.stringify(args)}\n`, code: 127 };
};
