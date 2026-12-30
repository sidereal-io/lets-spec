// The backlog rules every backend shares: what is ready, how it ranks, and
// the claim, release, complete and shaping sequences. Written once, here, outside the adapter.
import { randomUUID } from 'node:crypto';
import type { Adapter, Candidate, CreatePart, Item, Named, Related, Status } from './adapter.ts';
import { BacklogError, WriteFailed } from './adapter.ts';

// A claim comment's whole body, with its token as group 1: a lowercase UUID
// v4, and an optional final newline. The GitHub adapter reads claims with it,
// and the packet check never counts such a comment as unread.
export const CLAIM_BODY = /^lets-go claimed this issue\.\n\nToken: ([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\n?$/;

// The priorities that make an issue a candidate, best first. A Wont is never
// one.
export const RANK = ['Must', 'Should', 'Could'] as const;

export type ReadyIssue = Pick<Candidate, 'key' | 'label' | 'title' | 'url' | 'kind' | 'priority' | 'size'>;

// The ready candidates, ranked Must, Should, Could, then oldest first. The
// sort is stable, so items created at the same time keep the adapter's
// order: keys are never compared. only keeps the items named; exclude
// leaves the items named out. met names blockers the caller counts as met:
// a candidate whose every open blocker is named there passes the blocker
// filter, and still needs every other one. started names the items the
// caller has started: one of them assigned to the signed-in user may be In
// Progress as well as Todo, and needs every other filter, blockers included.
export function ready(candidates: Candidate[], { only, exclude = [], met = [], started = [] }: { only?: string[]; exclude?: string[]; met?: string[]; started?: string[] } = {}): ReadyIssue[] {
  const rank = (priority: string | null) => RANK.indexOf(priority as (typeof RANK)[number]);
  const time = ({ created }: Candidate) => {
    const parsed = Date.parse(created);
    return Number.isNaN(parsed) ? Infinity : parsed;
  };
  const older = (a: Candidate, b: Candidate) => {
    const [x, y] = [time(a), time(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  };
  const allMet = (c: Candidate) => c.blockers !== null && c.blockers.every((key) => met.includes(key));
  // An assigned item can carry blockers once it is mine, so the unstarted
  // path must not read a non-null blockers as nobody assigned.
  const unstarted = (c: Candidate) => !c.mine && c.status === 'Todo' && (c.free || allMet(c));
  const resumed = (c: Candidate) => c.mine && started.includes(c.key) && (c.status === 'Todo' || c.status === 'In Progress') && allMet(c);
  return candidates
    .filter((c) => c.kind !== 'Epic' && rank(c.priority) >= 0 && (unstarted(c) || resumed(c)))
    .filter((c) => (only === undefined || only.includes(c.key)) && !exclude.includes(c.key))
    .sort((a, b) => rank(a.priority) - rank(b.priority) || older(a, b))
    .map(({ key, label, title, url, kind, priority, size }) => ({ key, label, title, url, kind, priority, size }));
}

// An issue as lets backlog item prints it: the open and the closed
// sub-issues in two lists, each without its state, so that an epic with no
// stories and an epic whose stories are all closed print differently.
export type ItemView = Omit<Item, 'subIssues'> & { subIssues: Related[]; closedSubIssues: Related[] };

export function itemView({ subIssues, ...rest }: Item): ItemView {
  const related = (open: boolean) => subIssues
    .filter((s) => (s.state === 'OPEN') === open)
    .map(({ key, label, title, url }) => ({ key, label, title, url }));
  return { ...rest, subIssues: related(true), closedSubIssues: related(false) };
}

export type WriteResult<Done extends string, Write extends string> =
  | { result: Done }
  | { result: 'failed'; write: Write; message: string };

// Run each write in order, and stop at the first that fails. Nothing is
// undone, retried or recorded.
async function inOrder<Done extends string, Write extends string>(
  done: Done,
  writes: [Write, () => Promise<void>][],
): Promise<WriteResult<Done, Write>> {
  for (const [write, run] of writes) {
    try {
      await run();
    } catch (error) {
      if (!(error instanceof WriteFailed)) throw error;
      return { result: 'failed', write, message: error.message };
    }
  }
  return { result: done };
}

export type ClaimWrite = 'assign' | 'claim' | 'delete-claim' | 'unassign' | 'status';
export type ClaimResult =
  | { result: 'claimed'; claim: string }
  | { result: 'taken'; assignees: string[] }
  | { result: 'failed'; write: ClaimWrite; message: string; claim?: string };

// Elect before changing Status. Comment IDs distinguish concurrent sessions,
// even when assigning @me twice changes the assignee list only once.
export async function claim(adapter: Adapter, issue: string): Promise<ClaimResult> {
  const previous = new Set((await adapter.claims(issue)).map((c) => c.id));
  const assignees = await adapter.assignees(issue);
  if (assignees.length > 0) return { result: 'taken', assignees };
  const login = await adapter.signedInLogin();
  const token = randomUUID();
  let write: ClaimWrite = 'assign';
  try {
    await adapter.assignSelf(issue);
    write = 'claim';
    await adapter.postClaim(issue, token);
    const claims = (await adapter.claims(issue)).filter((c) => !previous.has(c.id));
    const own = claims.find((c) => c.token === token && c.login === login);
    if (!own) throw new BacklogError('backend-failed', 'The posted claim is missing from the issue comments; inspect the issue before retrying.');
    const winner = claims.reduce((a, b) => a.id < b.id ? a : b);
    if (winner.id !== own.id) {
      write = 'delete-claim';
      await adapter.deleteClaim(issue, own.id);
      const remaining = (await adapter.claims(issue)).filter((c) => !previous.has(c.id) && c.id !== own.id);
      if (!remaining.some((c) => c.login === login)) {
        write = 'unassign';
        await adapter.unassignSelf(issue);
      }
      if (remaining.length === 0) {
        write = 'status';
        await adapter.setStatus(issue, 'Todo');
      }
      return { result: 'taken', assignees: [winner.login] };
    }
    write = 'delete-claim';
    for (const id of previous) await adapter.deleteClaim(issue, id);
    write = 'status';
    await adapter.setStatus(issue, 'In Progress');
    return { result: 'claimed', claim: token };
  } catch (error) {
    if (error instanceof WriteFailed) return { result: 'failed', write, message: error.message, ...(write === 'assign' ? {} : { claim: token }) };
    if (error instanceof BacklogError) throw new BacklogError(error.code, error.message, { ...error.extra, claim: token });
    throw error;
  }
}

// Release only the named session. A stale token never touches an assignment.
export async function release(adapter: Adapter, issue: string, token: string): Promise<WriteResult<'released', 'delete-claim' | 'unassign' | 'status'> | { result: 'not-found' }> {
  const login = await adapter.signedInLogin();
  const claims = await adapter.claims(issue);
  const own = claims.find((c) => c.token === token && c.login === login);
  if (!own) return { result: 'not-found' };
  const deleted = await inOrder('released', [['delete-claim', () => adapter.deleteClaim(issue, own.id)]]);
  if (deleted.result === 'failed') return deleted;
  const others = (await adapter.claims(issue)).filter((c) => c.id !== own.id);
  const writes: ['delete-claim' | 'unassign' | 'status', () => Promise<void>][] = [];
  if (!others.some((c) => c.login === login)) writes.push(['unassign', () => adapter.unassignSelf(issue)]);
  if (others.length === 0) writes.push(['status', () => adapter.setStatus(issue, 'Todo')]);
  return inOrder('released', writes);
}

export type CompleteResult = { result: 'completed' } | { result: 'failed'; message: string };

// Mark the item done. The adapter decides what done is, and writes nothing
// when it is done already. There is one write, so a failure names none.
export async function complete(adapter: Adapter, key: string): Promise<CompleteResult> {
  try {
    await adapter.complete(key);
  } catch (error) {
    if (!(error instanceof WriteFailed)) throw error;
    return { result: 'failed', message: error.message };
  }
  return { result: 'completed' };
}

export type SupersedeResult = WriteResult<'closed', 'close'>;

// Close the item as not planned, with reason, as the caller built it. The
// adapter writes nothing when the item is closed already, and its failed
// read of the item's state is an error, not a failed write. There is one
// write, and it is not retried.
export async function supersede(adapter: Adapter, key: string, reason: string): Promise<SupersedeResult> {
  return inOrder('closed', [['close', () => adapter.closeNotPlanned(key, reason)]]);
}

// An issue an option names, as the backlog provider parsed it. A parent or
// blocker is the same issue only when its key and its label both match.
export type KeyLabel = { key: string; label: string };

// What create and edit set besides the title and the body. Each is written
// only when given.
export type Shaping = {
  kind?: string;
  priority?: string;
  size?: string;
  status?: Status;
  parent?: KeyLabel;
  blockedBy?: KeyLabel[];
  assignSelf?: boolean;
  // Give the issue the discovery-parent mark: an issue create makes, or the
  // issue edit names. A create that finds its issue never marks it.
  discoveryParent?: boolean;
};

// create makes an issue with this title and body, unless exactly one issue
// has the title already; edit changes the issue key names.
export type ShapeRequest = Shaping & (
  | { create: { title: string; body: string } }
  | { edit: { key: string; title?: string; body?: string } }
);

export type ShapeWrite = 'create' | 'edit' | 'discovery-parent' | 'add' | 'kind' | 'priority' | 'size' | 'parent' | 'blocked-by' | 'assign' | 'status';

export type ShapeResult =
  | ({ result: 'created' | 'found' | 'edited' } & Named)
  | { result: 'several'; issues: Related[] }
  | ({ result: 'failed'; write: ShapeWrite; message: string } & Partial<Named>);

// Make or change one issue and shape it, in the order the spec gives, with
// Status last. Stops at the first write that fails; nothing is undone or
// retried.
//
// create first looks for issues with exactly the title given: one is found
// and gets every write but its title and body; several get no write. A
// found issue, and an issue edit names, is read first, so a parent, blocker
// or assignee in place is not written again. Fields are always written,
// since lets cannot know which landed. A new issue goes to the adapter whole,
// and each part its create made gets no write of its own.
export async function shapeIssue(adapter: Adapter, request: ShapeRequest): Promise<ShapeResult> {
  let issue: Named | undefined;
  let item: Item | undefined;
  let done: 'created' | 'found' | 'edited';
  if ('create' in request) {
    const { title } = request.create;
    const same = uniqueIssues((await adapter.findTitle(title)).filter((found) => found.title === title));
    if (same.length > 1) return { result: 'several', issues: same.map(({ key, label, title, url }) => ({ key, label, title, url })) };
    done = same.length === 1 ? 'found' : 'created';
    if (same.length === 1) {
      item = await adapter.readItem(same[0].key);
      issue = { key: same[0].key, label: same[0].label, url: same[0].url };
    }
  } else {
    item = await adapter.readItem(request.edit.key);
    issue = { key: request.edit.key, label: item.label, url: item.url };
    done = 'edited';
  }
  const login = request.assignSelf && item !== undefined ? await adapter.signedInLogin() : undefined;
  // The issue's key, once it exists: each write after create runs then.
  const key = () => issue!.key;
  const { kind, priority, size, status, parent, blockedBy = [], assignSelf, discoveryParent } = request;
  const blockers = uniqueIssues(blockedBy).filter((blocker) => !(item?.blockedBy ?? []).some((b) => sameIssue(b, blocker)));
  const parentWanted = parent !== undefined && !(item?.parent != null && sameIssue(item.parent, parent));
  // The parts the create made itself, which get no write of their own.
  let made: CreatePart[] = [];
  const writes: [ShapeWrite, () => Promise<void>][] = [];
  const unlessMade = (part: CreatePart, run: () => Promise<void>) => writes.push([part, async () => { if (!made.includes(part)) await run(); }]);
  if ('create' in request) {
    const { title, body } = request.create;
    if (issue === undefined) {
      const fields = Object.fromEntries(([['Kind', kind], ['Priority', priority], ['Size', size]] as const).filter(([, value]) => value !== undefined));
      writes.push(['create', async () => {
        const { set, ...named } = await adapter.createIssue({ title, body, fields, ...(parent === undefined ? {} : { parent: parent.key }), blockedBy: blockers.map((b) => b.key) });
        issue = named;
        made = set;
      }]);
    }
  } else {
    const { title, body } = request.edit;
    if (title !== undefined || body !== undefined) {
      writes.push(['edit', () => adapter.editIssue(key(), { ...(title === undefined ? {} : { title }), ...(body === undefined ? {} : { body }) })]);
    }
  }
  // The mark comes right after the issue, so a parent whose later write
  // fails is still found by the next run. A found issue may be an older
  // parent the user declined to mark, or no parent at all: only the caller
  // can tell, so it is not marked here.
  if (discoveryParent && done !== 'found') writes.push(['discovery-parent', () => adapter.markDiscoveryParent(key())]);
  const fieldGiven = [kind, priority, size, status].some((value) => value !== undefined);
  if ('create' in request || fieldGiven) unlessMade('add', () => adapter.addToBacklog(key()));
  if (kind !== undefined) unlessMade('kind', () => adapter.setField(key(), 'Kind', kind));
  if (priority !== undefined) unlessMade('priority', () => adapter.setField(key(), 'Priority', priority));
  if (size !== undefined) unlessMade('size', () => adapter.setField(key(), 'Size', size));
  if (parentWanted) unlessMade('parent', () => adapter.setParent(key(), parent!.key));
  if (blockers.length > 0) unlessMade('blocked-by', () => adapter.addBlockers(key(), blockers.map((b) => b.key)));
  if (assignSelf && !(login !== undefined && item!.assignees.includes(login))) writes.push(['assign', () => adapter.assignSelf(key())]);
  if (status !== undefined) writes.push(['status', () => adapter.setStatus(key(), status)]);

  const ran = await inOrder(done, writes);
  if (ran.result === 'failed') return { ...ran, ...(issue === undefined ? {} : issue) };
  return { result: done, ...issue! };
}

// A parent or blocker is the same issue only by its key and its label
// together: an issue in another repository can share a key with one here.
const sameIssue = (a: KeyLabel, b: KeyLabel) => a.key === b.key && a.label === b.label;

function uniqueIssues<T extends KeyLabel>(issues: T[]): T[] {
  return issues.filter((issue, i) => issues.findIndex((other) => sameIssue(other, issue)) === i);
}

export type AddResult = { result: 'added' } | { result: 'failed'; write: 'add'; message: string };

// Put an existing issue on the backlog. A key that names no issue is
// not-found, with nothing written.
export async function addIssue(adapter: Adapter, key: string): Promise<AddResult> {
  await adapter.readItem(key);
  return inOrder('added', [['add', () => adapter.addToBacklog(key)]]);
}

export type CommentResult = WriteResult<'posted', 'comment'>;

// Post one comment, whose text is body, on an existing issue, with post,
// the adapter's postComment. A key that names no issue is not-found, with
// nothing posted. A post that fails after that read is a failed write, and
// is not retried.
export async function comment(adapter: Adapter, post: (key: string, body: string) => Promise<void>, key: string, body: string): Promise<CommentResult> {
  await adapter.readItem(key);
  return inOrder('posted', [['comment', () => post(key, body)]]);
}
