// lets backlog: the commands the skills run on the backlog. Each prints one
// JSON object and a newline. A result exits 0. When the backlog cannot
// answer, it prints { error, message } and exits 1. A usage error exits 2
// and prints nothing on stdout. No process access here; everything comes
// through deps.
import { resolve } from 'node:path';
import { Command, CommanderError, InvalidArgumentError, Option } from 'commander';
import type { Deps } from '../io.ts';
import type { Adapter, ErrorCode, WaveItem } from './adapter.ts';
import { BacklogError } from './adapter.ts';
import type { Selection } from './config.ts';
import { selectProvider } from './config.ts';
import type { KeyLabel, Shaping } from './policy.ts';
import { addIssue, claim, comment, complete, itemView, ready, release, shapeIssue, supersede } from './policy.ts';
import type { Provider, Providers } from './providers.ts';
import { PROVIDERS } from './providers.ts';
import { messageOf } from './plugin.ts';
import type { Secret } from './settings.ts';
import { redact, resolveSettings, settingsError } from './settings.ts';
import { placeWaves, wavePaths } from './waves.ts';

// The help text, after a first paragraph that says which backlog provider
// is in use.
const HELP_BODY = `
stdout: one JSON object and a newline.
  ready              { issues: [{ key, label, title, url, kind, priority, size }] }
  ready [--met-blockers <keys>]
                     also lists an issue whose every open blocker is named,
                     such as 279,280: those blockers count as met.
  ready [--started <keys>]
                     also lists an issue named, such as 281,282, that is
                     assigned to you and in Todo or In Progress; it still
                     needs every other filter, its blockers included.
  item <i>           { key, label, title, body, url, state, kind, priority, size,
                       status, assignees, blockedBy, parent, subIssues,
                       closedSubIssues, reference }
  find <words...>    { issues: [{ key, label, title }] }
  parents            { parents: [{ key, label, title, url, body }] }
                     the open discovery parents: each open issue that
                     carries the discovery-parent mark, whatever its body
                     holds, with its whole body.
  unmarked           { unmarked: [{ key, label, title, url, body }] }
                     the open issues that look like discovery parents
                     written before the mark, and lack it: each body opens
                     with a quote block that holds an Input: line. An
                     unmarked issue is not a discovery parent until it is
                     marked with edit <i> --discovery-parent. A plugin's
                     unmarked is always empty.
  list [--after <key>]
                     { issues: [{ key, label, title, url, state: OPEN|CLOSED,
                       closedAs: completed|not-planned|null, assignees,
                       parent }], next, total }
                     every issue of the repository, open and closed, on the
                     backlog or not, with no pull request and no body, a
                     page of at most 100 at a time, in the backlog
                     provider's key order. Without --after the page starts
                     at the first issue; with it, after that key, whether
                     or not its issue still exists. next is the key to pass
                     to --after for the next page, or null after the last.
                     total is how many issues this read found. closedAs is
                     null for an open issue, and not-planned for one closed
                     as not planned or as a duplicate. assignees holds
                     logins; parent is the parent's { key, label }, or null.
  list --match <term> [--match <term>] [--after <key>]
                     { issues: [{ key, label, title, state, matches }], next,
                       total }
                     the issues whose body holds at least one term, whatever
                     its case, paged as list is. matches holds the terms the
                     body holds, in the order given; total counts the
                     issues that match.
  waves --only <keys>
                     { waves: [{ stories: [{ key, label, waitsFor, reason }] }] }
                     sorts the items named, such as 283,285, into waves: an
                     item waits for each of its open blockers named, and for
                     an item whose Changed paths, or else Relevant code,
                     names an overlapping path.
                     waitsFor is { key, label }; it and reason are null in
                     the first wave.
  key <text>         { key, label } when the text is one of the backlog
                     provider's keys, or { key: null, label: null }; it runs
                     no backend command. Put -- before text that starts with -.
  settings           { provider, settings: [{ key, type, value, from, set? }] }
                     each setting the backlog provider declares, in order,
                     with its value in effect: type is string, boolean,
                     integer or secret; from is default, or the lets config
                     file that set the value. A secret's value is the name
                     of its environment variable, and set says whether that
                     variable is set; lets never prints the secret. It runs
                     no backend command.
  settings --check   { error: bad-backlog-settings, message, faults: [{ key, message }] }
                     when a setting has the wrong type, is required and
                     unset, names an unset variable, or is a key the backlog
                     provider does not declare; otherwise what settings
                     prints. It runs no backend command.
An item's key names it in commands; its label is how the backlog writes it.
  claim <i>          { result: claimed, claim } | { result: taken, assignees }
                     | { result: failed, write: assign|claim|delete-claim|unassign|status, message, claim? }
  release <i> --claim <token>
                     { result: released } | { result: not-found }
                     | { result: failed, write: delete-claim|unassign|status, message }
  complete <i>       { result: completed } | { result: failed, message }
  supersede <i> --by <m> --reason <text>
                     { result: closed } | { result: failed, write: close, message }
                     closes the issue as not planned, and records the reason
                     Superseded by <label of m>: <text>. The reason is one
                     line. A closed issue gets no write, however it was closed.
  create --title <title> --body-file <file> --kind <kind> [options]
                     { result: created|found, key, label, url }
                     | { result: several, issues: [{ key, label, title, url }] }
                     | { result: failed, write: create|discovery-parent|add|kind|priority|size|parent|blocked-by|assign|status,
                         message, key?, label?, url? }
                     makes the issue, unless exactly one issue, open or
                     closed, has the title: then it is found, and keeps its
                     title and body, and gets no discovery-parent mark.
                     Several with the title: nothing is written.
  edit <i> [options] { result: edited, key, label, url }
                     | { result: failed, write: edit|discovery-parent|add|kind|priority|size|parent|blocked-by|assign|status,
                         message, key, label, url }
                     --title and --body-file change the title and the body;
                     a field option puts the issue on the backlog first.
  create and edit set each option given, in this order: the issue,
  --discovery-parent, the backlog, --kind, --priority, --size, --parent,
  --blocked-by, --assign-self, then --status last. A parent, blocker, assignee
  or mark in place is not written again. A retry runs the same command.
  --discovery-parent gives the issue the discovery-parent mark, which makes it
  a discovery parent; it alone is enough for edit, and nothing removes it.
  On GitHub the mark is the label lets-shape-discovery, which lets creates
  when the repository lacks it.
  add <i>            { result: added } | { result: failed, write: add, message }
  where              { title, url, issuesUrl }
                     the backlog in use, and the page that lists the
                     repository's issues.
  thread <i>         { createdAt, lastEditedAt, comments: [{ url, author, bot,
                       association, createdAt, lastEditedAt, body }] }
                     the issue's creation time, its body's last edit time,
                     and every comment, oldest first, as the backlog holds
                     it. A lastEditedAt is null until an edit; author is
                     null for a deleted account.
  comment <i> --body-file <file>
                     { result: posted } | { result: failed, write: comment, message }
                     posts the file's text as one comment. A failed post
                     may have landed; a retry would post it twice.
parents, unmarked and list read every issue, with no limit, or are
backend-failed and list none.
On an error: { error, message }, where error is no-backlog,
several-backlogs (with projects: [{ title, url }]), backend-failed, not-found,
unknown-backlog-provider, unsupported or bad-backlog-settings (with faults:
[{ key, message }]). unsupported: the backlog provider cannot do what the
command needs. bad-backlog-settings: a setting has the wrong type, or a
required setting or a secret's variable is unset; each command that builds
the adapter fails with it, before any backend command, but key does not.
create is backend-failed, with nothing written, when the title lookup was
incomplete.

Exit codes:
  0  a result, failed included: a failed write is a result to act on
  1  an error: the backlog cannot answer
  2  usage error`;

const SETTING = `backlog.provider chooses the backlog provider; it is github when unset.
Two files may set it: the user's lets config, $XDG_CONFIG_HOME/lets/config.yaml
or ~/.config/lets/config.yaml, and the repository's lets config,
.lets/config.yaml at the repository root. The repository's value wins.
Its value is a backlog provider this release ships, such as github, which
always wins; or a backlog provider plugin, named by a path that starts with
./ or ../, from the folder of the lets config file that sets it, or by an
npm package name, found from that folder.
A backlog provider's settings live under backlog.<name>: backlog.github for
GitHub, or the name a plugin declares, such as backlog.jira. The two files
merge them one key at a time. A secret setting holds the name of an
environment variable, never the secret.`;

// The help text lets help backlog prints.
export const BACKLOG_HELP = `
lets runs the backlog's commands itself. Run it from the repo.
${SETTING}
${HELP_BODY}`;

function backlogHelp(selection: Selection | BacklogError) {
  const line = selection instanceof BacklogError
    ? `The backlog provider cannot be used: ${selection.message}`
    : `The backlog provider is ${selection.name}, ${selection.set ? `set in ${selection.path}` : 'the default'}: ${selection.provider.description}.`;
  return `
lets runs the backlog's commands itself. Run it from the repo.
${line}
${SETTING}
${HELP_BODY}`;
}

// A command's result, with the secrets removed from its message when it is
// a failed result, { result: failed, message, … }. No other field changes.
function redactFailed(result: unknown, secrets: readonly Secret[]): unknown {
  if (typeof result !== 'object' || result === null) return result;
  const { result: outcome, message } = result as { result?: unknown; message?: unknown };
  if (outcome !== 'failed' || typeof message !== 'string') return result;
  return { ...result, message: redact(message, secrets) };
}

// What lets backlog prints, with exit 1, when the backlog cannot answer:
// { error, message } and each field the error carries, such as projects for
// several-backlogs, with every secret redacted from the message.
export type BacklogErrorObject = { error: ErrorCode; message: string } & Record<string, unknown>;

// The backlog that openBacklog opened for its work. selection is the backlog
// provider selected; when work gets it, no setting is resolved and no
// backend command has run. adapter() resolves the settings and builds the
// adapter on its first call, and gives that same adapter on each later call.
// It throws BacklogError, such as bad-backlog-settings, before any backend
// command runs.
export type OpenBacklog = {
  selection: Selection;
  adapter(): Promise<Adapter>;
};

// What openBacklog gives. ok: the value work returned, and the secrets of the
// settings adapter() resolved, [] when it was never called, to redact a
// failed result's message with. Not ok: the object to print, with exit 1.
export type BacklogOutcome<T> =
  | { ok: true; value: T; secrets: readonly Secret[] }
  | { ok: false; error: BacklogErrorObject };

// Opens the backlog provider that the lets config in effect selects, and
// runs work on it. lets backlog and lets go request both open the backlog
// here, so they select, build and fail in the same way.
//
// selection, when given, is the one the caller already made, or the
// BacklogError selectProvider threw; otherwise openBacklog selects with
// providers. It selects first, and builds the adapter only when work calls
// adapter(), so work that only parses a key resolves no setting and runs no
// backend command.
//
// Not ok when the selection failed, or when work throws BacklogError: its
// code, message and extra fields, the message redacted once settings are
// resolved. Another error that work throws after adapter() resolved the
// settings is backend-failed, "The backlog provider <name> failed: <error>",
// redacted and cut to its first line. Another error before then is thrown
// on, as lets backlog does today.
export async function openBacklog<T>(
  deps: Pick<Deps, 'env' | 'io' | 'cwd'>,
  work: (backlog: OpenBacklog) => Promise<T>,
  options: { providers?: Providers; selection?: Selection | BacklogError } = {},
): Promise<BacklogOutcome<T>> {
  let chosen = options.selection;
  // The secrets of the settings adapter() resolved. From then on, the message
  // of each failure is redacted, and an error that is not lets backlog's own
  // is backend-failed.
  let secrets: Secret[] | undefined;
  try {
    chosen ??= await selectProvider(deps, options.providers ?? PROVIDERS);
    if (chosen instanceof BacklogError) throw chosen;
    const selection = chosen;
    let built: Promise<Adapter> | undefined;
    const adapter = () => built ??= (async () => {
      const { provider, section, config } = selection;
      const resolved = resolveSettings({ section, declared: provider.settings, document: config.document, fileAt: config.fileAt, env: deps.env });
      if (resolved.faults.length > 0) throw settingsError(section!, resolved.faults);
      secrets = resolved.secrets;
      return provider.create(deps.io, deps.cwd, resolved.values);
    })();
    const value = await work({ selection, adapter });
    return { ok: true, value, secrets: secrets ?? [] };
  } catch (error) {
    if (error instanceof BacklogError) {
      return { ok: false, error: { error: error.code, message: secrets === undefined ? error.message : redact(error.message, secrets), ...error.extra } };
    }
    if (secrets === undefined) throw error;
    const name = chosen === undefined || chosen instanceof BacklogError ? 'in use' : chosen.name;
    return { ok: false, error: { error: 'backend-failed', message: redact(`The backlog provider ${name} failed: ${messageOf(error)}`, secrets).split('\n')[0] } };
  }
}

// The adapter methods a backlog provider may leave out.
type OptionalMethod = 'readThread' | 'postComment';

// An item's key, as typed. Any text but the empty string: the backlog
// provider decides whether it is one of its keys.
function itemKey(value: string): string {
  if (value === '') throw new InvalidArgumentError('Give an item key.');
  return value;
}

// A reason, the one line of a close's comment: not empty, with no line
// break.
function reasonText(value: string): string {
  if (value === '') throw new InvalidArgumentError('Give a reason.');
  if (/[\r\n]/.test(value)) throw new InvalidArgumentError('Give the reason on one line, with no line break.');
  return value;
}

// A term of list --match: any text but the empty string. Each one given is
// kept, in order.
function matchTerm(value: string, terms: string[]): string[] {
  if (value === '') throw new InvalidArgumentError('Give a term that is not empty.');
  return [...terms, value];
}

// How many issues one page of list holds at most.
const PAGE_SIZE = 100;

// Text with its case folded for --match: lower case first, then upper, so
// a letter whose lower case depends on its place, such as Greek Σ, and one
// that upper-cases to two letters, such as ß, match whatever their case.
const foldCase = (text: string) => text.toLowerCase().toUpperCase();

// A list of item keys, such as 191,192. No backlog provider's key holds a
// comma.
function keyList(value: string): string[] {
  return value.split(',').map((part) => itemKey(part.trim()));
}

// The values create and edit accept, as lets-setup-backlog creates them.
const KINDS = ['Epic', 'Story', 'Bug', 'Chore'];
const PRIORITIES = ['Must', 'Should', 'Could', 'Wont'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const STATUSES = ['Todo', 'In Progress'];

// The options create and edit parse, as commander names them.
type ShapingOptions = {
  title?: string;
  bodyFile?: string;
  kind?: string;
  priority?: string;
  size?: string;
  status?: 'Todo' | 'In Progress';
  parent?: string;
  blockedBy?: string[];
  assignSelf?: boolean;
  discoveryParent?: boolean;
};

// The exit code. argv is what follows lets backlog. providers lists the
// backlog providers lets ships.
export async function run(argv: string[], deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>, providers: Providers = PROVIDERS): Promise<number> {
  const print = (value: unknown) => deps.stdout(`${JSON.stringify(value)}\n`);
  // Read before parsing, so the help can name it; an error waits until a
  // command has parsed, so a usage error still exits 2.
  let selection: Selection | BacklogError;
  try {
    selection = await selectProvider(deps, providers);
  } catch (error) {
    if (!(error instanceof BacklogError)) throw error;
    selection = error;
  }
  // The command's work, once its arguments parse. Its result is printed.
  // key is the command's item, once the backlog provider has parsed it.
  // keys parses a list of typed keys, and leaves out text that is not one.
  // ref parses one of the typed keys in refs.
  // provider is the backlog provider, such as for its compareKeys.
  let work: ((adapter: Adapter, key: string, keys: (typed: string[]) => string[], ref: (typed: string) => KeyLabel, provider: Provider) => Promise<unknown>) | undefined;
  // The item a command names, as typed, when it names one.
  let typed: string | undefined;
  // Other items the command's options name, as typed. Each must be one of
  // the backlog provider's keys, or the command is not-found, before any
  // backend command runs.
  let refs: string[] = [];
  // A command that needs only the backlog provider, not its adapter. When
  // it answers undefined, the command builds the adapter and does its work.
  let answer: ((selection: Selection) => unknown) | undefined;
  // An optional adapter method the command named needs, bound to its
  // adapter. unsupported, naming the backlog provider by the value of
  // backlog.provider, and the method, when the backlog provider left it out.
  // A command checks before it calls any adapter method, so nothing runs.
  const supported = <M extends OptionalMethod>(adapter: Adapter, method: M, command: string): NonNullable<Adapter[M]> => {
    const found = adapter[method];
    if (found === undefined) {
      const name = selection instanceof BacklogError ? 'in use' : selection.name;
      throw new BacklogError('unsupported', `The backlog provider ${name} has no ${method} method, so lets backlog ${command} cannot run on it: its backlog keeps no comments.`);
    }
    return found.bind(adapter) as NonNullable<Adapter[M]>;
  };

  const program = new Command('lets backlog')
    .description('Read, shape, claim and complete work on the repository\'s backlog. Each command prints one JSON object.')
    .addHelpText('after', backlogHelp(selection))
    .exitOverride()
    .configureOutput({ writeOut: deps.stdout, writeErr: deps.stderr });
  const command = (name: string, summary: string) => program.command(name).summary(summary).description(`${summary[0].toUpperCase()}${summary.slice(1)}.`).exitOverride().configureOutput({ writeOut: deps.stdout, writeErr: deps.stderr });

  command('ready', 'list the ready issues, best first')
    .option('--only <keys>', 'keep only these items, such as 191,192', keyList)
    .option('--exclude <keys>', 'leave these items out, such as 149', keyList)
    .option('--met-blockers <keys>', 'count these blockers as met, such as 279,280', keyList)
    .option('--started <keys>', 'also list these items when they are assigned to you and Todo or In Progress, such as 281,282', keyList)
    .action(({ only, exclude, metBlockers, started }: { only?: string[]; exclude?: string[]; metBlockers?: string[]; started?: string[] }) => {
      work = async (adapter, _key, keys) => ({
        issues: ready(await adapter.listCandidates({ blocked: metBlockers !== undefined, started: started !== undefined }), {
          only: only && keys(only), exclude: exclude && keys(exclude), met: metBlockers && keys(metBlockers), started: started && keys(started),
        }),
      });
    });
  command('item', 'read one issue, with its Project fields')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .action((text: string) => {
      typed = text;
      work = async (adapter, key) => itemView(await adapter.readItem(key));
    });
  command('find', 'search the open issues\' titles')
    .argument('<words...>', 'the words to search for; a word that starts with -- is a word too')
    .allowUnknownOption()
    .action((words: string[]) => {
      work = async (adapter) => ({ issues: await adapter.searchTitles(words.join(' ')) });
    });
  command('parents', 'list the open discovery parents')
    .action(() => {
      work = async (adapter) => ({ parents: await adapter.listParents() });
    });
  // A plugin has no older parents: its answer needs no adapter, so a plugin
  // whose create would fail still answers.
  command('unmarked', 'list the open issues that look like discovery parents but lack the mark')
    .action(() => {
      answer = ({ plugin }) => (plugin ? { unmarked: [] } : undefined);
      work = async (adapter) => ({ unmarked: adapter.listUnmarked === undefined ? [] : await adapter.listUnmarked() });
    });
  command('list', 'list every issue of the repository, open and closed, a page at a time')
    .option('--after <key>', 'start the page after this key, the next of the page before', itemKey)
    .option('--match <term>', 'keep the issues whose body holds the term, whatever its case; give it again for another term', matchTerm, [] as string[])
    .action(({ after, match: terms }: { after?: string; match: string[] }) => {
      refs = after === undefined ? [] : [after];
      work = async (adapter, _key, _keys, ref, provider) => {
        const cursor = after === undefined ? undefined : ref(after).key;
        const read = await adapter.listIssues();
        const order = (a: string, b: string) => provider.compareKeys(a, b);
        const sorted = read.sort((a, b) => order(a.key, b.key));
        // Each neighbour once more: a provider that puts two different keys
        // level fails here, whatever pairs the sort compared.
        for (let i = 1; i < sorted.length; i++) order(sorted[i - 1].key, sorted[i].key);
        // Every key is compared with the cursor, matched or not, so a key
        // level with it fails whatever the terms.
        const later = new Set(cursor === undefined ? sorted : sorted.filter((issue) => order(issue.key, cursor) > 0));
        const kept = terms.length === 0 ? sorted.map((issue) => ({ issue, matches: [] as string[] })) : sorted.flatMap((issue) => {
          const body = foldCase(issue.body);
          const matches = terms.filter((term) => body.includes(foldCase(term)));
          return matches.length === 0 ? [] : [{ issue, matches }];
        });
        const rest = kept.filter(({ issue }) => later.has(issue));
        const page = rest.slice(0, PAGE_SIZE);
        const next = rest.length > PAGE_SIZE ? page.at(-1)!.issue.key : null;
        const issues = page.map(({ issue: { key, label, title, url, state, closedAs, assignees, parent }, matches }) => (
          terms.length === 0 ? { key, label, title, url, state, closedAs, assignees, parent } : { key, label, title, state, matches }
        ));
        return { issues, next, total: kept.length };
      };
    });
  command('key', 'say whether the text is one of the backlog provider\'s keys')
    .argument('<text>', 'the text, such as 149; put -- before text that starts with -')
    .action((text: string) => {
      answer = ({ provider }) => provider.parseKey(text) ?? { key: null, label: null };
    });
  // The settings in effect, read from the lets config alone: no create,
  // and no backend command. --check also fails on every fault, unknown
  // keys included: the declared settings' first, then the unknown keys.
  command('settings', 'print the backlog provider\'s settings in effect, and where each came from')
    .option('--check', 'fail with bad-backlog-settings, listing every fault, when any setting is wrong or unknown')
    .action(({ check }: { check?: boolean }) => {
      answer = ({ name, provider, section, config }) => {
        const { entries, faults, unknown } = resolveSettings({ section, declared: provider.settings, document: config.document, fileAt: config.fileAt, env: deps.env });
        const all = [...faults, ...unknown];
        if (check && all.length > 0) throw settingsError(section!, all);
        return { provider: name, settings: entries };
      };
    });
  command('waves', 'sort the named items into waves, after their blockers and overlapping paths')
    .requiredOption('--only <keys>', 'the items to sort, in order, such as 283,285', keyList)
    .action(({ only }: { only: string[] }) => {
      work = async (adapter, _key, keys) => {
        const named = [...new Set(only.map((text) => {
          const [key] = keys([text]);
          if (key === undefined) throw new BacklogError('not-found', `${text} is not a key of this backlog provider, so it names no item.`);
          return key;
        }))];
        const items: WaveItem[] = [];
        if (adapter.readWaveItems) {
          items.push(...await adapter.readWaveItems(named));
        } else {
          // Keep plugin reads sequential so the backend sees no burst.
          for (const key of named) items.push(await adapter.readItem(key));
        }
        // A blocker counts only by its key and its label together: an issue
        // in another repository can share a key with a named item.
        const isNamed = ({ key, label }: { key: string; label: string }) => items.some((item) => item.key === key && item.label === label);
        return {
          waves: placeWaves(items.map(({ key, label, body, blockedBy }) => ({
            key, label, paths: wavePaths(body),
            blockers: blockedBy.filter((b) => b.state === 'OPEN' && isNamed(b)).map((b) => b.key),
          }))).map((stories) => ({ stories })),
        };
      };
    });
  command('claim', 'assign the issue to yourself and set it In Progress, when nobody has it')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .action((text: string) => {
      typed = text;
      work = (adapter, key) => claim(adapter, key);
    });
  command('release', 'release the session identified by --claim')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .requiredOption('--claim <token>', 'the session token returned by claim')
    .action((text: string, { claim: token }: { claim: string }) => {
      typed = text;
      work = (adapter, key) => release(adapter, key, token);
    });
  // A body file's text, read now, relative to the working folder, so a
  // missing file, a folder or a file lets may not read is a usage error
  // before any backend command.
  const bodyFile = (path: string) => {
    let text: string | null;
    try {
      text = deps.io.readFile(resolve(deps.cwd, path));
    } catch (error) {
      throw new InvalidArgumentError(`Cannot read ${path}: ${(error as Error).message}`);
    }
    if (text === null) throw new InvalidArgumentError(`Cannot read ${path}.`);
    return text;
  };
  const shapingOptions = (cmd: Command, { kindRequired }: { kindRequired: boolean }) => {
    const kind = new Option('--kind <kind>', 'the Kind').choices(KINDS);
    return cmd
      .addOption(kindRequired ? kind.makeOptionMandatory() : kind)
      .addOption(new Option('--priority <priority>', 'the Priority').choices(PRIORITIES))
      .addOption(new Option('--size <size>', 'the Size').choices(SIZES))
      .addOption(new Option('--status <status>', 'the Status, set last').choices(STATUSES))
      .option('--parent <key>', 'make the issue a sub-issue of this item, such as 52', itemKey)
      .option('--blocked-by <keys>', 'mark the issue as blocked by these items, such as 137,138', keyList)
      .option('--assign-self', 'assign the issue to you')
      .option('--discovery-parent', 'give the issue the discovery-parent mark, right after the issue');
  };
  // The Shaping the options ask for, once each typed key has parsed.
  const shaping = (options: ShapingOptions, ref: (typed: string) => KeyLabel): Shaping => ({
    kind: options.kind,
    priority: options.priority,
    size: options.size,
    status: options.status,
    parent: options.parent === undefined ? undefined : ref(options.parent),
    blockedBy: options.blockedBy?.map(ref),
    assignSelf: options.assignSelf,
    discoveryParent: options.discoveryParent,
  });
  const typedRefs = (options: ShapingOptions) => [...(options.parent === undefined ? [] : [options.parent]), ...(options.blockedBy ?? [])];

  shapingOptions(command('create', 'make an issue and shape it, or find the one with its title')
    .requiredOption('--title <title>', 'the issue\'s title')
    .requiredOption('--body-file <file>', 'a file that holds the issue\'s body', bodyFile), { kindRequired: true })
    .action((options: ShapingOptions & { title: string; bodyFile: string }) => {
      refs = typedRefs(options);
      work = (adapter, _key, _keys, ref) => shapeIssue(adapter, { ...shaping(options, ref), create: { title: options.title, body: options.bodyFile } });
    });
  shapingOptions(command('edit', 'change an issue and shape it')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .option('--title <title>', 'the issue\'s new title')
    .option('--body-file <file>', 'a file that holds the issue\'s new body', bodyFile), { kindRequired: false })
    .action(function (this: Command, text: string, options: ShapingOptions) {
      if (Object.values(options).every((value) => value === undefined)) {
        this.error('error: give at least one option to change', { exitCode: 2, code: 'lets.backlog.no-option' });
      }
      typed = text;
      refs = typedRefs(options);
      work = (adapter, key, _keys, ref) => shapeIssue(adapter, { ...shaping(options, ref), edit: { key, title: options.title, body: options.bodyFile } });
    });
  command('add', 'put an existing issue on the backlog, with no field set')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .action((text: string) => {
      typed = text;
      work = (adapter, key) => addIssue(adapter, key);
    });
  command('where', 'name the backlog in use, and the page that lists the issues')
    .action(() => {
      work = (adapter) => adapter.describe();
    });
  command('complete', 'mark the item done on the backlog')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .action((text: string) => {
      typed = text;
      work = (adapter, key) => complete(adapter, key);
    });
  command('supersede', 'close the issue as not planned, superseded by another item')
    .argument('<i>', 'the item\'s key, such as 302', itemKey)
    .requiredOption('--by <m>', 'the item that supersedes it, such as 391; lets does not read it', itemKey)
    .requiredOption('--reason <text>', 'why, on one line', reasonText)
    .action((text: string, { by, reason }: { by: string; reason: string }) => {
      typed = text;
      refs = [by];
      work = (adapter, key, _keys, ref) => supersede(adapter, key, `Superseded by ${ref(by).label}: ${reason}`);
    });
  command('thread', 'read the issue\'s whole comment thread, oldest first')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .action((text: string) => {
      typed = text;
      work = (adapter, key) => supported(adapter, 'readThread', 'thread')(key);
    });
  command('comment', 'post a comment on the issue, from a file')
    .argument('<i>', 'the item\'s key, such as 136', itemKey)
    .requiredOption('--body-file <file>', 'a file that holds the comment', bodyFile)
    .action((text: string, { bodyFile: body }: { bodyFile: string }) => {
      typed = text;
      work = (adapter, key) => comment(adapter, supported(adapter, 'postComment', 'comment'), key, body);
    });

  try {
    await program.parseAsync(argv, { from: 'user' });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    return error.exitCode === 0 ? 0 : 2;
  }
  if (work === undefined && answer === undefined) {
    program.outputHelp({ error: true });
    return 2;
  }

  const outcome = await openBacklog(deps, async ({ selection: chosen, adapter }) => {
    const answered = answer?.(chosen);
    if (answered !== undefined) return answered;
    // A key the backlog provider does not use names no item: not-found,
    // before the adapter is built, so no backend command runs.
    const { name, provider } = chosen;
    const key = typed === undefined ? '' : provider.parseKey(typed)?.key;
    if (key === undefined) throw new BacklogError('not-found', `${typed} is not a key of the ${name} backlog provider, so it names no item.`);
    const keys = (texts: string[]) => texts.flatMap((text) => provider.parseKey(text)?.key ?? []);
    const ref = (text: string) => {
      const parsed = provider.parseKey(text);
      if (parsed === null) throw new BacklogError('not-found', `${text} is not a key of the ${name} backlog provider, so it names no item.`);
      return parsed;
    };
    for (const text of refs) ref(text);
    return work!(await adapter(), key, keys, ref, provider);
  }, { providers, selection });
  if (!outcome.ok) {
    print(outcome.error);
    return 1;
  }
  print(redactFailed(outcome.value, outcome.secrets));
  return 0;
}
