// A backlog kept in a JSON file, for the backlog provider file beside it,
// backlog.yaml. lets runs it once for each primitive:
//
//   node backlog.ts <backlog.json> <verb> [arguments...]
//
// Each read prints one JSON value. Each write takes the lock
// <backlog.json>.lock before it reads the backlog, writes the new backlog
// to a temporary file, renames it over the old one, and then gives the lock
// back, so writes never interleave and a read sees one whole version. The
// signed-in user is $BACKLOG_USER. Only Node's standard library is used, so
// Node runs this file directly.
//
// The backlog file:
//
//   {
//     "nextClaimId": 1,
//     "items": [{ "key": "1", "title": "...", "body": "...", "state": "OPEN",
//                 "kind": "Story", "priority": "Must", "size": "S",
//                 "status": "Todo", "assignees": [], "blockedBy": ["2"],
//                 "parent": null, "created": "2026-01-01T00:00:00Z" }],
//     "claims": [{ "id": 1, "item": "1", "login": "ana", "token": "..." }]
//   }
//
// A key is a whole number above zero. Its label is #<key>. state is OPEN or
// CLOSED. blockedBy and parent hold keys of this backlog.
import { closeSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type Entry = {
  key: string;
  title: string;
  body: string;
  state: 'OPEN' | 'CLOSED';
  kind: string | null;
  priority: string | null;
  size: string | null;
  status: string | null;
  assignees: string[];
  blockedBy: string[];
  parent: string | null;
  created: string;
};

type StoredClaim = { id: number; item: string; login: string; token: string };

type Backlog = { nextClaimId: number; items: Entry[]; claims: StoredClaim[] };

// How long a write waits for the lock before it gives up.
const LOCK_WAIT_MS = 10_000;

const [file, verb, ...args] = process.argv.slice(2);

// Prints value as JSON, and a newline.
function print(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

// A failure, which the script reports on standard error before it exits
// 1: lets reports a read that fails as backend-failed, and a write that
// fails as a failed write. fail throws it, rather than exits, so a write
// still gives its lock back.
class Failure extends Error {}

function fail(message: string): never {
  throw new Failure(message);
}

function readBacklog(): Backlog {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    fail(`cannot read the backlog ${file}: ${(error as Error).message}`);
  }
  try {
    return JSON.parse(text) as Backlog;
  } catch (error) {
    fail(`the backlog ${file} is not JSON: ${(error as Error).message}`);
  }
}

function user(): string {
  const login = process.env.BACKLOG_USER;
  if (login === undefined || login === '') fail('set BACKLOG_USER to your login, the user this backlog assigns');
  return login;
}

const label = (key: string) => `#${key}`;
const url = (key: string) => `${pathToFileURL(file).href}#${key}`;
const find = (backlog: Backlog, key: string) => backlog.items.find((entry) => entry.key === key);
const related = (entry: Entry) => ({ key: entry.key, label: label(entry.key), title: entry.title, url: url(entry.key) });

// The keys of the open items that block entry. A blocker that is not in
// the backlog counts as open, and it can never be met.
function openBlockers(backlog: Backlog, entry: Entry): string[] {
  return entry.blockedBy.filter((key) => find(backlog, key)?.state !== 'CLOSED');
}

// Whether a blocker of entry is not in the backlog. Then entry's blockers
// are null, so that no --met-blockers can meet that one.
const blockerMissing = (backlog: Backlog, entry: Entry) => entry.blockedBy.some((key) => find(backlog, key) === undefined);

// A synchronous sleep, so waiting for the lock needs no timers.
function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Runs change on the backlog, holding the lock from before it reads the
// backlog until the new one is in place. When save says no for change's
// result, the backlog is left as it is. The lock is a file created with
// the wx flag, which fails when the file exists. A lock that a killed write
// left behind cannot be told from one in use, so it is never removed here.
function write<T>(change: (backlog: Backlog) => T, save: (result: T) => boolean = () => true): T {
  const lock = `${file}.lock`;
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    try {
      closeSync(openSync(lock, 'wx'));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') fail(`cannot take the lock ${lock}: ${(error as Error).message}`);
      if (Date.now() > deadline) fail(`the lock ${lock} is still taken after ${LOCK_WAIT_MS / 1000} seconds; if no lets backlog command is running, remove it`);
      sleep(20);
    }
  }
  try {
    const backlog = readBacklog();
    const result = change(backlog);
    if (!save(result)) return result;
    const next = `${file}.${process.pid}.tmp`;
    writeFileSync(next, `${JSON.stringify(backlog, null, 2)}\n`);
    renameSync(next, file);
    return result;
  } finally {
    rmSync(lock, { force: true });
  }
}

// The item a write changes, or exit 1.
function entryOf(backlog: Backlog, key: string): Entry {
  return find(backlog, key) ?? fail(`no item has the key ${key}`);
}

function main(): void {
  switch (verb) {
    // list <blocked> <started>: every item, with free, mine and blockers as
    // lets backlog ready needs them.
    case 'list': {
      const blocked = args[0] === 'true';
      const started = args[1] === 'true';
      const backlog = readBacklog();
      const login = started ? user() : null;
      const items = [...backlog.items].sort((a, b) => Number(a.key) - Number(b.key)).map((entry) => {
        const open = entry.state === 'OPEN';
        const blockers = openBlockers(backlog, entry);
        const unassigned = entry.assignees.length === 0;
        const mine = open && login !== null && entry.assignees.includes(login);
        return {
          ...related(entry),
          kind: entry.kind,
          priority: entry.priority,
          size: entry.size,
          status: entry.status,
          free: open && unassigned && blockers.length === 0,
          mine,
          // The open blockers of an unassigned item that open items block,
          // when asked for the blocked items, and of each item that is mine;
          // null when a blocker is missing, and for every other item.
          blockers: ((blocked && open && unassigned && blockers.length > 0) || mine) && !blockerMissing(backlog, entry) ? blockers : null,
          created: entry.created,
        };
      });
      print({ items });
      break;
    }
    // item <key>: one item, with its blockers, parent and sub-items.
    case 'item': {
      const backlog = readBacklog();
      const entry = find(backlog, args[0]);
      if (entry === undefined) {
        print({ found: false });
        break;
      }
      const blocker = (key: string) => {
        const found = find(backlog, key);
        return found === undefined
          ? { key, label: label(key), title: '', url: url(key), state: 'OPEN' }
          : { ...related(found), state: found.state };
      };
      const parent = entry.parent === null ? undefined : find(backlog, entry.parent);
      print({
        found: true,
        item: {
          ...related(entry),
          body: entry.body,
          state: entry.state,
          kind: entry.kind,
          priority: entry.priority,
          size: entry.size,
          status: entry.status,
          assignees: entry.assignees,
          blockedBy: entry.blockedBy.map(blocker),
          parent: parent === undefined ? null : { ...related(parent), body: parent.body },
          subIssues: backlog.items.filter((child) => child.parent === entry.key).map((child) => ({ ...related(child), state: child.state })),
        },
      });
      break;
    }
    // find <words>: the open items whose title holds every word.
    case 'find': {
      const words = args[0].toLowerCase().split(/\s+/).filter((word) => word !== '');
      const issues = readBacklog().items
        .filter((entry) => entry.state === 'OPEN' && words.every((word) => entry.title.toLowerCase().includes(word)))
        .map(({ key, title }) => ({ key, label: label(key), title }));
      print({ issues });
      break;
    }
    case 'assignees': {
      const entry = find(readBacklog(), args[0]);
      print(entry === undefined ? { found: false } : { found: true, assignees: entry.assignees });
      break;
    }
    case 'login':
      print({ login: user() });
      break;
    // claims <key>: the item's claims, in the order they were posted.
    case 'claims': {
      const backlog = readBacklog();
      if (find(backlog, args[0]) === undefined) {
        print({ found: false });
        break;
      }
      print({ found: true, claims: backlog.claims.filter((claim) => claim.item === args[0]).map(({ id, login, token }) => ({ id, login, token })) });
      break;
    }
    // post-claim <key> <token>: a new claim, whose ID is greater than every
    // ID given before, a deleted claim's included.
    case 'post-claim': {
      const login = user();
      write((backlog) => {
        entryOf(backlog, args[0]);
        backlog.claims.push({ id: backlog.nextClaimId++, item: args[0], login, token: args[1] });
      });
      break;
    }
    case 'delete-claim':
      write((backlog) => {
        backlog.claims = backlog.claims.filter((claim) => !(claim.item === args[0] && String(claim.id) === args[1]));
      });
      break;
    case 'assign': {
      const login = user();
      write((backlog) => {
        const entry = entryOf(backlog, args[0]);
        if (!entry.assignees.includes(login)) entry.assignees.push(login);
      });
      break;
    }
    case 'unassign': {
      const login = user();
      write((backlog) => {
        const entry = entryOf(backlog, args[0]);
        entry.assignees = entry.assignees.filter((assignee) => assignee !== login);
      });
      break;
    }
    case 'status':
      write((backlog) => {
        entryOf(backlog, args[0]).status = args[1];
      });
      break;
    // complete <key>: close the item, unless it is closed already. Its
    // outcome is JSON: completed, already-done or not-found, or
    // backend-failed when it cannot take the lock or read the backlog, and
    // so has written nothing.
    case 'complete': {
      let read = false;
      try {
        const result = write((backlog) => {
          read = true;
          const entry = find(backlog, args[0]);
          if (entry === undefined) return 'not-found';
          if (entry.state === 'CLOSED') return 'already-done';
          entry.state = 'CLOSED';
          entry.status = 'Done';
          return 'completed';
        }, (result) => result === 'completed');
        print({ result, message: null });
      } catch (error) {
        if (!(error instanceof Failure) || read) throw error;
        print({ result: 'backend-failed', message: `backlog.ts: ${error.message}` });
      }
      break;
    }
    default:
      fail(`unknown verb ${JSON.stringify(verb)}; see the comment at the top of backlog.ts`);
  }
}

try {
  main();
} catch (error) {
  if (!(error instanceof Failure)) throw error;
  process.stderr.write(`backlog.ts: ${error.message}\n`);
  process.exitCode = 1;
}
