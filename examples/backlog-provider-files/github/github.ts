// The GitHub backlog through gh, for the backlog provider file beside it,
// backlog.yaml. lets runs it once for each primitive the YAML does not
// hand to gh directly:
//
//   node github.ts <verb> [arguments...]
//
// The backlog is the one open GitHub Project linked to the repository in
// the current folder. The script runs the same gh commands as the GitHub
// backlog provider built into lets, and prints the JSON the backlog
// provider file maps. Where that provider reports an item missing, it
// prints found: false, or complete's not-found. Any other failure of gh
// exits 1 with gh's error, which lets reports as backend-failed, or for a
// write as a failed write. Only Node's standard library is used, so Node
// runs this file directly.
import { spawnSync } from 'node:child_process';

// The Project lookup: the Projects linked to the repository, and the
// owner's Projects that link back to it. A user-owned Project can be
// missing from the repository's own list for a while after it is linked.
const LOOKUP_QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    nameWithOwner
    projectsV2(first: 100) { nodes { number title url closed owner { ... on User { login } ... on Organization { login } } } }
  }
  repositoryOwner(login: $owner) {
    ... on ProjectV2Owner {
      projectsV2(first: 100) { nodes { number title url closed owner { ... on User { login } ... on Organization { login } } repositories(first: 100) { nodes { nameWithOwner } } } }
    }
  }
}`;
const LOOKUP_JQ = `.data.repository.nameWithOwner as $repo
  | {repo: $repo, projects: ([.data.repository.projectsV2.nodes[], (.data.repositoryOwner.projectsV2.nodes[] | select(any(.repositories.nodes[]; .nameWithOwner == $repo)))]
      | map(select(.closed | not) | {number, title, url, owner: .owner.login}) | unique_by(.owner, .number))}`;

// The windows the reads use: 500 Project items, and 500 issues from each
// search.
const LIMIT = '500';

const CLAIM_BODY = /^lets-go claimed this issue\.\n\nToken: ([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\n?$/;

// The message gh prints for an issue that does not exist.
const NOT_FOUND = /could not resolve to an? (issue|issueorpullrequest)/i;

type Project = { number: number; title: string; url: string; owner: string };
type Node = Record<string, unknown>;

// gh failed: its error, and whether it says the issue does not exist.
class GhFailed extends Error {
  readonly notFound: boolean;
  constructor(message: string) {
    super(message);
    this.notFound = NOT_FOUND.test(message);
  }
}

function print(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

// Runs gh with args, and returns what it printed. Throws GhFailed.
function gh(args: string[]): string {
  const result = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.error !== undefined) throw new GhFailed(`gh could not start: ${result.error.message}`);
  if (result.status !== 0) throw new GhFailed(result.stderr.trim() || `gh ${args.slice(0, 2).join(' ')} exited ${result.status}`);
  return result.stdout;
}

// gh's JSON. Throws GhFailed.
function read(args: string[]): any {
  const stdout = gh(args);
  try {
    return JSON.parse(stdout);
  } catch {
    throw new GhFailed(`gh ${args.slice(0, 2).join(' ')} printed something other than JSON: ${stdout.slice(0, 200)}`);
  }
}

// A connection gh exports as a list, or as { nodes }.
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value;
  const inner = (value as { nodes?: unknown } | null)?.nodes;
  return Array.isArray(inner) ? inner : [];
}

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

function findProject(): { repo: string; project: Project } {
  const { repo, projects } = read(['api', 'graphql', '-F', 'owner={owner}', '-F', 'name={repo}', '-f', `query=${LOOKUP_QUERY}`, '--jq', LOOKUP_JQ]) as { repo: string; projects: Project[] };
  if (projects.length === 0) throw new GhFailed(`No open Project is linked to ${repo}. Run the lets-setup-backlog skill to create one.`);
  if (projects.length > 1) throw new GhFailed(`${projects.length} open Projects are linked to ${repo}. Unlink all but the backlog: ${projects.map(({ url }) => url).join(', ')}.`);
  return { repo, project: projects[0] };
}

// An issue's key and label: #<n>, or owner/repo#<n> for an issue in
// another repository, taken from its URL.
function named(repo: string, number: number, url: unknown) {
  const other = typeof url === 'string' ? /^https?:\/\/[^/]+\/([^/]+\/[^/]+)\/issues\//.exec(url)?.[1] : undefined;
  return { key: String(number), label: other !== undefined && other.toLowerCase() !== repo.toLowerCase() ? `${other}#${number}` : `#${number}` };
}

// This repository's items on the Project.
function projectItems(repo: string, project: Project): Node[] {
  const list = read(['project', 'item-list', String(project.number), '--owner', project.owner, '--format', 'json', '--limit', LIMIT]) as { items?: Node[] };
  return (list.items ?? []).filter((item) => (item.content as { repository?: string } | undefined)?.repository === repo);
}

const fields = (item: Node | undefined) => ({ kind: text(item?.kind), priority: text(item?.priority), size: text(item?.size), status: text(item?.status) });

// list <blocked> <started>: the Project's items, with free, mine and
// blockers.
function list(blocked: boolean, started: boolean) {
  const { repo, project } = findProject();
  const items = projectItems(repo, project);
  const free = read(['issue', 'list', '--search', 'is:open no:assignee -is:blocked', '--limit', LIMIT, '--json', 'number,createdAt']) as { number: number; createdAt: string }[];
  const unblocked = new Set(free.map(({ number }) => number));
  const created = new Map(free.map(({ number, createdAt }) => [number, createdAt]));
  const blockers = new Map<number, string[] | null>();
  type Found = { number: number; createdAt: string; blockedBy: unknown }[];
  const readBlockers = (found: Found) => {
    for (const { number, createdAt, blockedBy } of found) {
      if (!created.has(number)) created.set(number, createdAt);
      const open = nodes(blockedBy).filter((b) => b.state === 'OPEN').map((b) => named(repo, b.number as number, b.url));
      // A blocker in another repository can share a key with an issue
      // here, so it must never count as met.
      blockers.set(number, open.every(({ key, label }) => label === `#${key}`) ? open.map(({ key }) => key) : null);
    }
  };
  if (blocked) readBlockers(read(['issue', 'list', '--search', 'is:open no:assignee is:blocked', '--limit', LIMIT, '--json', 'number,createdAt,blockedBy']));
  const mine = new Set<number>();
  if (started) {
    const found = read(['issue', 'list', '--search', 'is:open assignee:@me', '--limit', LIMIT, '--json', 'number,createdAt,blockedBy']) as Found;
    readBlockers(found);
    for (const { number } of found) mine.add(number);
  }
  const contents = items.map((item) => ({ item, content: item.content as { number: number; title: string; url: string } }));
  return {
    items: contents.sort((a, b) => a.content.number - b.content.number).map(({ item, content }) => ({
      ...named(repo, content.number, content.url), title: content.title, url: content.url, ...fields(item),
      free: unblocked.has(content.number), mine: mine.has(content.number), blockers: blockers.get(content.number) ?? null, created: created.get(content.number) ?? '',
    })),
  };
}

// item <key>: one issue with its Project fields, parent and blockers.
function item(issue: string) {
  const { repo, project } = findProject();
  let raw: Node;
  try {
    raw = read(['issue', 'view', issue, '--json', 'number,title,body,url,state,assignees,parent,blockedBy,subIssues']);
  } catch (error) {
    if (error instanceof GhFailed && error.notFound) return { found: false };
    throw error;
  }
  const onProject = projectItems(repo, project).find((entry) => String((entry.content as { number?: number }).number) === issue);
  const parentRef = raw.parent as { number?: number; url?: string } | null | undefined;
  let parent = null;
  if (typeof parentRef?.number === 'number') {
    // A parent can sit in another repository, so read it by its URL.
    const which = typeof parentRef.url === 'string' ? parentRef.url : String(parentRef.number);
    let found: { number: number; title: string; body: string };
    try {
      found = read(['issue', 'view', which, '--json', 'number,title,body']);
    } catch (error) {
      // The issue exists; only its parent could not be read.
      throw new GhFailed(`could not read the parent ${which} of #${issue}: ${(error as Error).message}`);
    }
    const url = typeof parentRef.url === 'string' ? parentRef.url : '';
    parent = { ...named(repo, found.number, url), title: found.title, url, body: found.body };
  }
  return {
    found: true,
    item: {
      ...named(repo, raw.number as number, raw.url),
      title: raw.title, body: raw.body, url: raw.url, state: raw.state,
      ...fields(onProject),
      assignees: nodes(raw.assignees).map((user) => user.login),
      blockedBy: nodes(raw.blockedBy).map((b) => ({ ...named(repo, b.number as number, b.url), title: b.title, state: b.state, url: b.url })),
      parent,
      subIssues: nodes(raw.subIssues).map((s) => ({ ...named(repo, s.number as number, s.url), title: s.title, url: s.url, state: s.state })),
    },
  };
}

// find <words>: the open issues whose title holds the words.
function find(words: string) {
  const found = read(['issue', 'list', '--state', 'open', '--search', `${words} in:title`, '--json', 'number,title']) as { number: number; title: string }[];
  return { issues: found.map(({ number, title }) => ({ key: String(number), label: `#${number}`, title })) };
}

function assignees(issue: string) {
  try {
    const { assignees: users } = read(['issue', 'view', issue, '--json', 'assignees,url']);
    return { found: true, assignees: nodes(users).map((user) => user.login) };
  } catch (error) {
    if (error instanceof GhFailed && error.notFound) return { found: false };
    throw error;
  }
}

// claims <key>: the session claims on the issue, from every comment page,
// by a person with write access, in comment ID order.
function claims(issue: string) {
  let pages: Node[][];
  try {
    pages = read(['api', `repos/{owner}/{repo}/issues/${issue}/comments`, '--paginate', '--slurp']);
  } catch (error) {
    if (error instanceof GhFailed && error.notFound) return { found: false };
    throw error;
  }
  if (!Array.isArray(pages) || !pages.every(Array.isArray)) throw new GhFailed('Invalid issue comment pages');
  const found: { id: number; login: string; token: string }[] = [];
  for (const c of pages.flat()) {
    const user = c.user as { login?: string; type?: string } | null;
    const token = typeof c.body === 'string' ? CLAIM_BODY.exec(c.body)?.[1] : undefined;
    if (token && user?.login && user.type !== 'Bot' && ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(c.author_association as string) && Number.isSafeInteger(c.id)) {
      found.push({ id: c.id as number, login: user.login, token });
    }
  }
  return { found: true, claims: found.sort((a, b) => a.id - b.id) };
}

// status <key> <status>: the Project's Status field.
function setStatus(issue: string, status: string) {
  const { project } = findProject();
  const { url } = read(['issue', 'view', issue, '--json', 'url']) as { url: string };
  gh(['project', 'item-edit', String(project.number), '--owner', project.owner, '--url', url, '--field', 'Status', '--value', status]);
}

// complete <key>: close the issue, unless it is closed already. The
// Project's own workflow moves Status when the issue closes.
function complete(issue: string) {
  let state: string;
  try {
    ({ state } = read(['issue', 'view', issue, '--json', 'state']));
  } catch (error) {
    if (!(error instanceof GhFailed)) throw error;
    return error.notFound ? { result: 'not-found', message: error.message } : { result: 'backend-failed', message: error.message };
  }
  if (state === 'CLOSED') return { result: 'already-done', message: null };
  // A failed close exits 1: lets reports it as a failed write.
  gh(['issue', 'close', issue, '--reason', 'completed']);
  return { result: 'completed', message: null };
}

const [verb, ...args] = process.argv.slice(2);
try {
  switch (verb) {
    case 'list': print(list(args[0] === 'true', args[1] === 'true')); break;
    case 'item': print(item(args[0])); break;
    case 'find': print(find(args[0])); break;
    case 'assignees': print(assignees(args[0])); break;
    case 'claims': print(claims(args[0])); break;
    case 'status': setStatus(args[0], args[1]); break;
    case 'complete': print(complete(args[0])); break;
    default: fail(`github.ts: unknown verb ${JSON.stringify(verb)}; see the comment at the top of github.ts`);
  }
} catch (error) {
  if (!(error instanceof GhFailed)) throw error;
  fail(error.message);
}
