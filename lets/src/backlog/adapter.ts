// The backlog adapter: the primitives another backend would do differently,
// and no more. An adapter returns data or throws. It never decides what is
// ready, how work ranks, or whether a claim may go ahead: policy.ts does.

// An item is named by its key, a string only its backlog provider reads,
// and shown to a person by its label, as the backlog provider writes it.
// lets never takes a key apart.

// One item of this repository on the backlog, with its fields. It may be
// closed. free: it is open, nobody is assigned to it, and no open issue
// blocks it. mine: it is open and the signed-in user is assigned to it; the
// adapter reads this only when asked for the started items, and is false
// for every item otherwise. blockers: the keys of the open issues that block
// an open item, for an unassigned item that open issues block, and for a
// mine item, [] when nothing blocks it. It is null when any blocker is in
// another repository, so that one is never met, and null for every other
// item: for an item that is not mine, a non-null blockers says nobody is
// assigned. created: when it was created, in ISO 8601; it may be '' only for
// an item that is neither free, nor mine, nor in the blocked search, which
// can never be ready.
export type Candidate = {
  key: string;
  label: string;
  title: string;
  url: string;
  kind: string | null;
  priority: string | null;
  size: string | null;
  status: string | null;
  free: boolean;
  mine: boolean;
  blockers: string[] | null;
  created: string;
};

export type Ref = { key: string; label: string; title: string };
// A related issue, which can sit in another repository: its URL names it.
export type Related = Ref & { url: string };

// One issue, as the adapter reads it. A field the backlog does not set, or
// every field of an issue that is not on the backlog, is null. subIssues
// holds every sub-issue, with its state: policy.ts keeps the open ones.
export type Item = {
  key: string;
  label: string;
  title: string;
  body: string;
  url: string;
  state: string;
  kind: string | null;
  priority: string | null;
  size: string | null;
  status: string | null;
  assignees: string[];
  blockedBy: (Related & { state: string })[];
  parent: (Related & { body: string }) | null;
  subIssues: (Related & { state: string })[];
};

// The Status values the claim writes.
export type Status = 'Todo' | 'In Progress';

// The shared fields a shaping write sets besides Status, named as lets
// names them. Each backlog provider decides how its backend stores them,
// in createIssue and setField: GitHub, for one, as Project fields of the
// same names, and Jira would keep the Kind as the issue type.
export type Field = 'Kind' | 'Priority' | 'Size';

// An issue the backlog provider names: its key, its label and its address.
export type Named = { key: string; label: string; url: string };

// A new issue, with everything a create asks for. fields, parent and
// blockedBy hold only what the request gives. A backlog provider that must,
// or can, set more than the title and body when it makes an issue reads them
// here: Jira, for one, needs the Kind as the issue type in the create itself.
export type NewIssue = { title: string; body: string; fields: Partial<Record<Field, string>>; parent?: string; blockedBy: string[] };

// The writes besides the title and body that a create can make itself,
// named as the shaping writes name them. policy.ts makes a separate write
// for each one the create did not make.
export type CreatePart = 'add' | 'kind' | 'priority' | 'size' | 'parent' | 'blocked-by';

// The backlog in use: its title, its address, and the address of the page
// that lists the repository's issues.
export type Backlog = { title: string; url: string; issuesUrl: string };

// One active session claim, ordered by the backend's comment ID.
export type Claim = { id: number; login: string; token: string };

export type Adapter = {
  // blocked: also read the open, unassigned items that open issues block,
  // and give each its blockers. started: also read the open items assigned
  // to the signed-in user, mark each one mine, and give each its blockers.
  // Without either, every blockers is null, and no item is mine.
  listCandidates(options?: { blocked?: boolean; started?: boolean }): Promise<Candidate[]>;
  readItem(key: string): Promise<Item>;
  searchTitles(words: string): Promise<Ref[]>;
  // The login of each user assigned to the item.
  assignees(key: string): Promise<string[]>;
  signedInLogin(): Promise<string>;
  claims(key: string): Promise<Claim[]>;
  // The writes. Each throws WriteFailed when the write fails or times out.
  postClaim(key: string, token: string): Promise<void>;
  deleteClaim(key: string, id: number): Promise<void>;
  assignSelf(key: string): Promise<void>;
  unassignSelf(key: string): Promise<void>;
  setStatus(key: string, status: Status): Promise<void>;
  // Mark the item done, in the backlog provider's own terms. When it is
  // done already, write nothing. A failed read of whether it is done throws
  // BacklogError; a failed write throws WriteFailed.
  complete(key: string): Promise<void>;

  // The shaping primitives. policy.ts decides their order, which issue a
  // title names, and what is already in place.
  // The backlog in use, with no further backend call.
  describe(): Promise<Backlog>;
  // The issues of this repository, open or closed, whose title may be the
  // title given, including one created a moment before. It may hold others:
  // policy.ts keeps the exact titles. Throws BacklogError('backend-failed')
  // when it cannot show that no issue has exactly that title.
  findTitle(title: string): Promise<Related[]>;
  // The shaping writes. Each throws WriteFailed, as the writes above do.
  // Make an issue in this repository with the title and body given, and
  // make as much of the rest of the issue as the backlog provider makes in
  // the same write. set names each part it made; it holds only parts the
  // issue asks for. When the create fails, none of them is in place.
  createIssue(issue: NewIssue): Promise<Named & { set: CreatePart[] }>;
  // Change an issue's title, its body, or both; leave out what is absent.
  editIssue(key: string, change: { title?: string; body?: string }): Promise<void>;
  // Put an issue on the backlog. On the backlog already, change nothing.
  addToBacklog(key: string): Promise<void>;
  // Set one shared field of an issue, stored as the backlog provider
  // stores it.
  setField(key: string, field: Field, value: string): Promise<void>;
  // Make the issue a sub-issue of parent.
  setParent(key: string, parent: string): Promise<void>;
  // Mark the issue as blocked by each issue named.
  addBlockers(key: string, keys: string[]): Promise<void>;
};

// The backlog cannot answer. code is what lets backlog prints as error.
export type ErrorCode = 'no-backlog' | 'several-backlogs' | 'backend-failed' | 'not-found' | 'unknown-backlog-provider';

export class BacklogError extends Error {
  readonly code: ErrorCode;
  readonly extra: Record<string, unknown>;
  constructor(code: ErrorCode, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

// A write failed, or timed out and may have happened. The message is the
// backend's own error.
export class WriteFailed extends Error {}
