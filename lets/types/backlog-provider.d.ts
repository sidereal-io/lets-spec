// The contract between lets and a backlog provider plugin, apiVersion 1.
//
// A backlog provider plugin is a module whose default export is a Provider.
// lets backlog loads it when backlog.provider in the lets config names it,
// and runs every command through it. Copy this file into the plugin's
// repository as it is: it depends on no other file.
//
// lets reads the backlog through the Adapter that create returns. The
// adapter does the primitives another backend would do differently, and no
// more. It returns data or throws. It never decides what is ready, how work
// ranks, or whether a claim may go ahead: lets does, by its own rules.
//
// An item is named by its key, a string only its backlog provider reads,
// and shown to a person by its label, as the backlog provider writes it.
// lets never takes a key apart. lets counts two issues as the same only
// when their keys and their labels both match, as in waves and in a
// shaping write's parent and blockers. So give an issue the same key and
// label in every answer, the label parseKey gives included, and give an
// issue in another repository or project a label that differs from any
// issue of this backlog with the same key: GitHub, for one, labels issue 12
// of this repository #12, and issue 12 of another other/repo#12.
//
// lets loads the module for every lets backlog command, --help included,
// and calls parseKey for each key typed, and compareKeys to order the keys
// of lets backlog list. So loading the module and calling parseKey or
// compareKeys must do no backend work, such as a web call or a command, and
// must write nothing to stdout, which carries lets backlog's JSON. A plugin
// writes its diagnostics to stderr.
//
// What lets checks at run time. A plugin that type-checks against this
// file can still fail these checks, and a plugin written in JavaScript
// skips the type check, so lets checks every value too:
//   - the default export is an object; apiVersion is the number 1;
//     description is a string that is not empty; parseKey, compareKeys and
//     create are functions. When the export has a settings field, each
//     setting's key, type and default, and the name, keep the rules the
//     comments on Provider give. Otherwise lets backlog says
//     unknown-backlog-provider.
//   - compareKeys returns a finite number, and zero only for the same key.
//     Otherwise lets backlog list says backend-failed.
//   - each value parseKey, create and each adapter method returns has the
//     shape declared here, and create returns every adapter method that
//     is not marked optional. lets keeps only the fields declared here,
//     nested objects included, and drops every other field.
//   - every key is a string that is not empty, has no white space at
//     either end, and holds no comma and no NUL character. lets splits a
//     list of keys, such as --only, at each comma, and a process argument
//     cannot hold a NUL character, so such a key could not be passed back.
//   - every state is 'OPEN' or 'CLOSED'.
//   - a ListedIssue's closedAs is null when its state is 'OPEN', and
//     'completed' or 'not-planned' when it is 'CLOSED'.
//   - claim IDs are safe integers, and no two in one answer are the same.
//   - each candidate keeps the meaning of free, mine and blockers that the
//     comments on Candidate and listCandidates give, for the options of
//     that call.
//   - every timestamp of a Thread is an ISO 8601 date and time with a time
//     zone, such as 2026-11-03T10:00:00Z or 2026-11-03T11:00:00+01:00. An
//     empty string is not a timestamp.
//   - an adapter has both readThread and postComment, or neither; each it
//     has is a function.
// A result that fails is backend-failed, and the message names the module,
// the method and the fault.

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
//
// kind, priority, size and status hold the values lets names, not the
// backend's own: the adapter translates them, as createIssue and setField
// translate them the other way. kind is 'Epic', 'Story', 'Bug' or 'Chore';
// priority is 'Must', 'Should', 'Could' or 'Wont'; size is 'XS', 'S',
// 'M', 'L' or 'XL'; status is 'Todo', 'In Progress' or another of the
// backend's, such as 'Done'. Each is null when the backlog does not set
// it. lets checks only that each is a string or null, so a backend value
// it does not know, such as a Jira status of 'To Do' or a priority of
// 'High', passes, and the item is never ready: an item is ready only with
// a priority of Must, Should or Could, a kind that is not Epic, and a
// status of Todo, or In Progress for a started item.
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
// A related issue, which can sit in another repository. Its key and label
// name it, by the rule at the top of this file; its url is its address.
export type Related = Ref & { url: string };

// One issue, as the adapter reads it. A field the backlog does not set, or
// every field of an issue that is not on the backlog, is null. subIssues
// holds every sub-issue, with its state: lets keeps the open ones. kind,
// priority, size and status hold the values lets names, as on a Candidate.
export type Item = {
  key: string;
  label: string;
  title: string;
  body: string;
  url: string;
  state: 'OPEN' | 'CLOSED';
  kind: string | null;
  priority: string | null;
  size: string | null;
  status: string | null;
  assignees: string[];
  blockedBy: (Related & { state: 'OPEN' | 'CLOSED' })[];
  parent: (Related & { body: string }) | null;
  subIssues: (Related & { state: 'OPEN' | 'CLOSED' })[];
  // The item's work item reference: the whole line a pull request's
  // description holds to name the item, written as the backend expects to
  // find it there, with the closing word when the backend uses one, such
  // as 'Closes #261' on GitHub or 'Refs ACME-12'. lets copies it unchanged
  // into the pull request and writes no reference of its own. lets checks
  // that it is not empty, has no white space at either end and holds no
  // line break.
  reference: string;
};

// A discovery parent: an open item that carries the discovery-parent mark,
// where a discovery run keeps its status line, its Input: line and its Map:
// line in body. body is the item's whole body, as it is: lets reads no line
// of it for the caller.
export type Parent = { key: string; label: string; title: string; url: string; body: string };

// One issue of the backlog's repository, open or closed, as listIssues lists
// it. closedAs is null for an open issue; for a closed one, 'not-planned'
// when it was closed as not planned, or as a duplicate, and 'completed'
// otherwise. assignees holds the login of each user assigned to it. parent
// names its parent by key and label, or is null when it has none.
export type ListedIssue = Parent & {
  state: 'OPEN' | 'CLOSED';
  closedAs: 'completed' | 'not-planned' | null;
  assignees: string[];
  parent: { key: string; label: string } | null;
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
// named as the shaping writes name them. lets makes a separate write for
// each one the create did not make.
export type CreatePart = 'add' | 'kind' | 'priority' | 'size' | 'parent' | 'blocked-by';

// The backlog in use: its title, its address, and the address of the page
// that lists the repository's issues.
export type Backlog = { title: string; url: string; issuesUrl: string };

// One active session claim, ordered by the backend's comment ID.
export type Claim = { id: number; login: string; token: string };

// One comment on an issue, as the backend holds it. author is the author's
// login, or null when the account no longer exists. bot is true when the
// author is a bot, such as a GitHub App. lastEditedAt is null until someone
// edits the comment. createdAt and lastEditedAt are timestamps, in the form
// the checks at the top of this file give.
//
// association is the author's association with the backlog, in GitHub's
// values: 'OWNER', 'MEMBER', 'COLLABORATOR', 'CONTRIBUTOR',
// 'FIRST_TIME_CONTRIBUTOR', 'FIRST_TIMER', 'MANNEQUIN' or 'NONE'. It decides
// whose reply marks a thread read, so it is a trust boundary. Give 'OWNER',
// 'MEMBER' or 'COLLABORATOR' only to an author who may shape the backlog's
// items, as a GitHub collaborator with write access may. Give 'NONE' to an
// author who may only file items or comment, such as a reporter, and to a
// deleted account.
export type ThreadComment = {
  url: string;
  author: string | null;
  bot: boolean;
  association: string;
  createdAt: string;
  lastEditedAt: string | null;
  body: string;
};

// An issue's comment thread, as readThread reads it. createdAt is when the
// issue was created, and lastEditedAt when its body was last edited, or
// null when it never was. comments holds every comment, oldest first.
export type Thread = {
  createdAt: string;
  lastEditedAt: string | null;
  comments: ThreadComment[];
};

// The error codes a plugin may give an error it throws, as its code
// property: throw Object.assign(new Error(message), { code }). The message
// is what lets backlog prints.
//   no-backlog:        this repository has no backlog.
//   several-backlogs:  more than one backlog may be this repository's.
//   backend-failed:    the backend cannot answer.
//   not-found:         the key names no item.
export type PluginErrorCode = 'no-backlog' | 'several-backlogs' | 'backend-failed' | 'not-found';

// An error a plugin throws with one of the codes above.
export type PluginError = Error & { code: PluginErrorCode };

// The error create throws when more than one backlog may be this
// repository's. projects lists each one, so the person can choose: lets
// backlog prints it beside the error and the message, and keeps only the
// title and url of each entry. An error with this code and no such list is
// backend-failed.
export type SeveralBacklogsError = Error & { code: 'several-backlogs'; projects: { title: string; url: string }[] };

// How a plugin reports a failure. A read, and create, throws an error with
// one of the PluginErrorCode codes; any other error it throws counts as
// backend-failed. Every error a write throws, with a code or without, is a
// failed write: lets reports the write as failed, with the error's message,
// and carries on as its rules say. complete and closeNotPlanned are the
// exceptions: their comments below give their two cases.
//
// A write that timed out may still have happened. lets passes the
// message on as it is, so the error a plugin throws then must say so in
// its message, such as 'timed out; the write may have happened'.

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
  // The active claims on the item. lets elects the claim with the lowest
  // ID, so under apiVersion 1 this must keep three rules, which lets cannot
  // check from one answer:
  //   - it returns every active claim on the item, by any user, including
  //     one posted a moment before;
  //   - IDs rise in the order the backend accepted the posts;
  //   - a read that cannot show it saw every claim, such as a cached, paged
  //     or filtered read, throws an error with code 'backend-failed'.
  // A plugin that keeps them, and whose assignees read is current, never
  // lets two sessions both win a claim.
  claims(key: string): Promise<Claim[]>;
  // The writes. Each throws an error when the write fails or times out.
  postClaim(key: string, token: string): Promise<void>;
  deleteClaim(key: string, id: number): Promise<void>;
  assignSelf(key: string): Promise<void>;
  unassignSelf(key: string): Promise<void>;
  setStatus(key: string, status: Status): Promise<void>;
  // Mark the item done, in the backlog provider's own terms. When it is
  // done already, write nothing. It fails in two ways, which lets tells
  // apart by the error's code:
  //   - the read of whether the item is done fails: throw an error with a
  //     code, such as Object.assign(new Error('HTTP 503'), { code:
  //     'backend-failed' }). Nothing was written, and lets backlog says
  //     that error.
  //   - the close fails, or times out: throw a plain Error, with no code,
  //     such as new Error('HTTP 504'). The close may have landed, and lets
  //     backlog reports a failed write.
  complete(key: string): Promise<void>;

  // The shaping primitives. lets decides their order, which issue a title
  // names, and what is already in place.
  // The backlog in use, with no further backend call.
  describe(): Promise<Backlog>;
  // The issues of this repository, open or closed, whose title may be the
  // title given, including one created a moment before. It may hold others:
  // lets keeps the exact titles. Throws an error with code backend-failed
  // when it cannot show that no issue has exactly that title.
  findTitle(title: string): Promise<Related[]>;
  // The shaping writes. Each throws an error when the write fails, as the
  // writes above do.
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

  // The discovery methods. All four are required.
  //
  // The discovery-parent mark is what makes an item a discovery parent,
  // whatever its body holds. The plugin stores it in its backend's own way,
  // such as a label or a front-matter tag. GitHub, for one, stores it as
  // the repository label lets-shape-discovery.
  //
  // Every open item that carries the mark, and no other, whatever its body
  // holds. A read that cannot show it read every issue, such as a cached,
  // paged or filtered read, throws an error with code 'backend-failed'.
  listParents(): Promise<Parent[]>;
  // Every issue of the backlog's repository, open and closed, whether or
  // not it is on the backlog. A read that cannot show it read every issue
  // throws an error with code 'backend-failed', as listParents does.
  listIssues(): Promise<ListedIssue[]>;
  // A write: give the item the discovery-parent mark. On an item that
  // carries the mark already, change nothing. It throws an error when the
  // write fails or times out, as the writes above do.
  markDiscoveryParent(key: string): Promise<void>;
  // Close the item as not planned, and record reason where the backend
  // keeps the reason for a close, such as the close's own comment. When the
  // item is closed already, however it was closed, write nothing. It fails
  // in the two ways complete does, which lets tells apart by the error's
  // code:
  //   - the read of whether the item is closed fails: throw an error with
  //     a code, such as Object.assign(new Error('HTTP 503'), { code:
  //     'backend-failed' }), or code 'not-found' for a key that names no
  //     item. Nothing was written, and lets backlog says that error.
  //   - the close fails, or times out: throw a plain Error, with no code.
  //     The close may have landed, and lets backlog reports a failed write.
  closeNotPlanned(key: string, reason: string): Promise<void>;

  // The comment methods. Both are optional: a plugin gives both or
  // neither, and lets refuses an adapter with only one of them. Leave both
  // out only when the backend keeps no comments. Without them, lets backlog
  // thread and lets backlog comment answer error: unsupported, and lets-go
  // reads every issue as having no comments, so it never stops on an
  // unread one.
  //
  // The issue's whole comment thread: its creation time, its body's last
  // edit time and every comment, oldest first. It labels, hides, skips and
  // reorders no comment. A key that names no item throws an error with
  // code 'not-found'. A read that cannot show it read every comment, such
  // as a cached, paged or filtered read, throws an error with code
  // 'backend-failed'.
  readThread?(key: string): Promise<Thread>;
  // Post one comment on the item, whose body is body. A write: it throws
  // an error when the post fails or times out, as the writes above do.
  postComment?(key: string, body: string): Promise<void>;
};

// What a command printed, and its exit code. code is null when the command
// cannot start. timedOut: the command ran past timeoutMs, and was stopped.
// outputLimitExceeded: it printed more than maxBytes, and was stopped.
// signal: the signal that ended it, such as SIGKILL.
export type ExecResult = {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut?: boolean;
  outputLimitExceeded?: boolean;
  signal?: string;
};

// env replaces the whole environment. input is written to stdin, which is
// closed either way. timeoutMs stops the command when it runs longer.
// maxBytes stops it when its stdout and stderr together pass that size.
export type ExecOptions = {
  cwd?: string;
  env?: Record<string, string | undefined>;
  input?: string;
  timeoutMs?: number;
  maxBytes?: number;
};

// Runs a program with its arguments, with no shell. Resolves on any exit
// code, and on a timeout; never rejects.
export type ExecFile = (cmd: string, args: string[], options?: ExecOptions) => Promise<ExecResult>;

// The types a setting can have:
//   string:   a YAML string.
//   boolean:  true or false, never a string such as 'true'.
//   integer:  a whole number from -(2^53 - 1) to 2^53 - 1, never a string
//             such as '20' and never a number with a fraction.
//   secret:   the name of an environment variable, such as JIRA_TOKEN: a
//             string of letters, digits and underscores that does not
//             start with a digit. The lets config holds only that name,
//             never the secret. lets reads the variable and passes its
//             value to create.
export type SettingType = 'string' | 'boolean' | 'integer' | 'secret';

// One setting a plugin declares: its type, and its default, which must
// have that type. A secret's default is the name of an environment
// variable. A setting with no default is required: when no lets config
// file sets it, every command that builds the adapter fails with
// bad-backlog-settings before it calls create.
export type SettingDeclaration =
  | { type: 'string'; default?: string }
  | { type: 'boolean'; default?: boolean }
  | { type: 'integer'; default?: number }
  | { type: 'secret'; default?: string };

// The settings in effect, as create receives them: every setting the
// plugin declares, by its key, with its value in effect, and no other key.
// A secret's value is the value of its environment variable, never its
// name. The object is frozen, so the type is read-only: a write to it
// throws.
export type Settings = Readonly<Record<string, string | boolean | number>>;

// The default export of a backlog provider plugin.
export type Provider = {
  // The version of this contract the plugin keeps. lets checks it before
  // it uses the plugin.
  apiVersion: 1;
  // What the help text says the backlog is.
  description: string;
  // The plugin's short name, such as 'jira'. Its settings live under
  // backlog.<name> in the lets config, such as backlog.jira.project, and
  // the user's and the repository's lets config merge them one key at a
  // time. A plugin that declares at least one setting must give a name.
  // It starts with a lowercase letter and holds only lowercase letters,
  // digits and '-'. lets refuses the name of a backlog provider it ships,
  // such as 'github', and 'provider', which backlog.provider uses. lets
  // reads name only when the export has a settings field.
  name?: string;
  // The settings the plugin declares, by key. Each key starts with a
  // lowercase letter and holds only lowercase letters, digits, '_' and
  // '-', such as token_env or page-size. lets checks each declaration
  // before it runs any command, and a declaration it cannot use is
  // unknown-backlog-provider. A plugin that leaves settings out declares
  // none, and create receives an empty object.
  //
  // A secret setting holds the name of an environment variable, and lets
  // passes that variable's value to create. lets never prints it, and
  // removes it from the message of each failure it prints, as written and
  // as JSON escapes it. A plugin must never print or log that value,
  // return it in any field of an adapter method's result, or put it in an
  // error message in any form, encoded included, such as percent-encoded
  // in a URL: lets cannot find it there.
  settings?: Record<string, SettingDeclaration>;
  // The key and label text names, when it is one of this backlog provider's
  // keys, or null. Decides from the text alone, with no backend call.
  parseKey(text: string): { key: string; label: string } | null;
  // Orders two of this backlog provider's keys, from the keys alone: a
  // negative number when a comes before b, a positive number when it comes
  // after, and zero only when a and b are the same key. The order must be
  // total and must not change from one call to the next, because lets
  // backlog list pages the issues by it: a page after a key holds every
  // issue that comes later. Like parseKey, it does no backend work and
  // writes nothing to stdout. lets orders keys only through it, and never
  // takes a key apart; GitHub, for one, compares issue numbers.
  compareKeys(a: string, b: string): number;
  // The adapter. It may read the backend, such as to find the backlog.
  // cwd is the folder lets backlog runs in. settings holds the settings in
  // effect. lets always passes it; it is optional here so that a create
  // written with two parameters, and code that calls create with two
  // arguments, still type-check. parseKey and compareKeys receive no
  // settings: they work from the text alone.
  create(io: { execFile: ExecFile }, cwd: string, settings?: Settings): Promise<Adapter>;
};
