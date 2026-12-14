// The GitHub adapter: the backlog is the one open Project linked to the
// repository. Each primitive calls gh in the current checkout.
import type { Io } from '../io.ts';
import type { Adapter, Candidate, Claim, Field, ListedIssue, Parent, Ref, Related, Status, Thread, ThreadComment, WaveItem } from './adapter.ts';
import { BacklogError, WriteFailed } from './adapter.ts';
import type { Settings } from './settings.ts';

export const CLAIM_MARKER = 'lets-go claimed this issue.';
const CLAIM_BODY = /^lets-go claimed this issue\.\n\nToken: ([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\n?$/;

// Every gh call has a finite timeout. A read past it is backend-failed; a write
// past it is WriteFailed, because it may still have happened.
export const READ_TIMEOUT_MS = 60_000;
export const WRITE_TIMEOUT_MS = 60_000;
export const TIMED_OUT_WRITE = 'timed out; the write may have happened';
// The paged reads of the issues, one gh command each, which reads every
// page inside it.
export const LIST_TIMEOUT_MS = 180_000;

// The Project lookup the skills ran. It lists the Projects linked to the
// repository, and the owner's Projects that link back to it: a user-owned
// Project can be missing from the repository's own list for a while after
// it is linked, so neither list alone is enough.
export const LOOKUP_QUERY = `query($owner: String!, $name: String!) {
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
export const LOOKUP_JQ = `.data.repository.nameWithOwner as $repo
  | {repo: $repo, projects: ([.data.repository.projectsV2.nodes[], (.data.repositoryOwner.projectsV2.nodes[] | select(any(.repositories.nodes[]; .nameWithOwner == $repo)))]
      | map(select(.closed | not) | {number, title, url, owner: .owner.login}) | unique_by(.owner, .number))}`;

// The comment thread of one issue: its creation time, its body's last edit
// time, and one page of comments. gh pages it through $endCursor.
export const THREAD_QUERY = `query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      createdAt
      lastEditedAt
      comments(first: 100, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes { url author { __typename login } authorAssociation createdAt lastEditedAt body }
      }
    }
  }
}`;

// The discovery-parent mark on GitHub: a repository label, which lets
// creates when the repository lacks it, with this description and color,
// and never changes once it exists.
export const MARK_LABEL = 'lets-shape-discovery';
export const MARK_DESCRIPTION = 'Discovery parent: lets-shape keeps a discovery run here';
export const MARK_COLOR = '5319e7';

// The open issues that carry the mark, one page of 100 at a time, oldest
// first, for lets backlog parents. The label filter is part of the issue
// list itself, not of search: it has no result cap and no index lag. gh
// pages it through $endCursor.
export const PARENTS_QUERY = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, after: $endCursor, states: [OPEN], labels: ["${MARK_LABEL}"], orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes { number title url body }
    }
  }
}`;

// Every open issue of the repository, one page of 100 at a time, oldest
// first, with each one's labels, for lets backlog unmarked. gh pages it
// through $endCursor.
export const OPEN_ISSUES_QUERY = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, after: $endCursor, states: [OPEN], orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes { number title url body labels(first: 100) { totalCount nodes { name } } }
    }
  }
}`;

// Every issue of the repository, open and closed, one page of 100 at a
// time, oldest first, for lets backlog list. GraphQL's issues hold no pull
// request.
export const ALL_ISSUES_QUERY = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, after: $endCursor, states: [OPEN, CLOSED], orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes { number title url state stateReason body assignees(first: 100) { totalCount nodes { login } } parent { number url } }
    }
  }
}`;

// Asking for fieldValues on every item makes GitHub charge for a nested
// connection per item. These four single selects need no such connection.
const PROJECT_FIELDS = ['Kind', 'Priority', 'Size', 'Status'].map((name) =>
  `${name.toLowerCase()}: fieldValueByName(name: "${name}") { ... on ProjectV2ItemFieldSingleSelectValue { name } }`
).join('\n');

const ITEM_QUERY = `query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      number title body url state
      assignees(first: 100) { nodes { login } }
      parent { number title url body }
      blockedBy(first: 100) { nodes { number title state url } }
      subIssues(first: 100) { nodes { number title state url } }
      projectItems(first: 100, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes { project { url } ${PROJECT_FIELDS} }
      }
    }
  }
}`;

const CANDIDATES_QUERY = `query($owner: String!, $project: Int!, $endCursor: String) {
  repositoryOwner(login: $owner) {
    ... on ProjectV2Owner {
      projectV2(number: $project) {
        items(first: 100, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            content { ... on Issue { number title url repository { nameWithOwner } } }
            ${PROJECT_FIELDS}
          }
        }
      }
    }
  }
}`;

type Fields = Partial<Record<'kind' | 'priority' | 'size' | 'status', { name?: string } | null>>;
type ProjectItem = Fields & { content?: { number: number; title: string; url: string; repository?: { nameWithOwner: string } } };
type Page<T> = { nodes: T[]; pageInfo: { hasNextPage: boolean; endCursor?: string } };
type WaveIssue = {
  number: number;
  url: string;
  body: string;
  blockedBy: { nodes: { number: number; url: string; state: 'OPEN' | 'CLOSED' }[] };
};
type Membership = Fields & { project: { url: string } };

// Keep the same 500-item window as the issue searches.
const PROJECT_PAGES = 5;
const WAVE_BATCH = 50;
export const FREE_LIMIT = '500';
// The windows a create reads for its title: 100 issues from the title
// search, and the 100 newest issues, which GitHub lists with no search
// delay.
export const TITLE_LIMIT = 100;

type Project = { number: number; title: string; url: string; owner: string };

// A GitHub key: a whole number above zero, with or without its #.
export function parseGithubKey(text: string): { key: string; label: string } | null {
  const number = /^#?([1-9][0-9]*)$/.exec(text)?.[1];
  return number === undefined ? null : { key: number, label: `#${number}` };
}

// Two GitHub keys in order: by issue number, lowest first.
export function compareGithubKeys(a: string, b: string): number {
  return Number(a) - Number(b);
}

const NOT_FOUND = /could not resolve to an? (issue|issueorpullrequest)/i;

// input, when given, is written to gh's standard input.
type Gh = (args: string[], timeoutMs: number, input?: string) => Promise<{ ok: true; stdout: string } | { ok: false; message: string; stdout?: string; timedOut: boolean }>;

function ghRunner(io: Pick<Io, 'execFile'>, cwd: string): Gh {
  return async (args, timeoutMs, input) => {
    const result = await io.execFile('gh', args, { cwd, timeoutMs, ...(input === undefined ? {} : { input }) });
    const command = `gh ${args.slice(0, 2).join(' ')}`;
    if (result.timedOut) return { ok: false, message: `${command} timed out after ${timeoutMs / 1000} seconds`, timedOut: true };
    if (result.code === 0) return { ok: true, stdout: result.stdout };
    const message = result.stderr.trim() || (result.code === null ? 'gh could not start' : `${command} exited ${result.code}`);
    return { ok: false, message, stdout: result.stdout, timedOut: false };
  };
}

// gh can put the failing field's path only in the GraphQL response on
// stdout. With --slurp the response is a list of pages.
function failedParent(stdout: string | undefined): boolean {
  if (!stdout) return false;
  try {
    const response = JSON.parse(stdout);
    const pages = Array.isArray(response) ? response : [response];
    return pages.some((page) => Array.isArray(page?.errors) && page.errors.some(({ path }: { path?: unknown }) =>
      Array.isArray(path) && path[0] === 'repository' && path[1] === 'issue' && path[2] === 'parent'));
  } catch {
    // Network errors and other gh failures need not include JSON.
    return false;
  }
}

// A read: its JSON, or backend-failed. A missing issue is not-found.
async function read(gh: Gh, args: string[], timeoutMs = READ_TIMEOUT_MS): Promise<unknown> {
  const result = await gh(args, timeoutMs);
  if (!result.ok) {
    if (result.message.includes('repository.issue.parent') || failedParent(result.stdout)) {
      throw new BacklogError('backend-failed', `Could not read the parent: ${result.message}`);
    }
    if (NOT_FOUND.test(result.message)) throw new BacklogError('not-found', result.message);
    throw new BacklogError('backend-failed', result.message);
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new BacklogError('backend-failed', `gh ${args.slice(0, 2).join(' ')} printed something other than JSON: ${result.stdout.slice(0, 200)}`);
  }
}

// A write: what gh printed, or WriteFailed with gh's error. input, when
// given, is gh's standard input.
async function write(gh: Gh, args: string[], input?: string): Promise<string> {
  const result = await gh(args, WRITE_TIMEOUT_MS, input);
  if (result.ok) return result.stdout;
  throw new WriteFailed(result.timedOut ? TIMED_OUT_WRITE : result.message);
}

// A connection gh exports as a list, or as { nodes }.
function nodes(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value;
  const inner = (value as { nodes?: unknown } | null)?.nodes;
  return Array.isArray(inner) ? inner : [];
}

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

type ThreadIssue = {
  createdAt: string;
  lastEditedAt: string | null;
  comments: { pageInfo?: { hasNextPage?: unknown }; nodes?: Record<string, unknown>[] };
};

// The pages `gh api graphql --paginate --slurp` printed for the thread
// query, as one Thread. Throws backend-failed when they cannot show that
// every comment was read: no page, a page without its issue or a boolean
// hasNextPage, or a last page that does not say hasNextPage: false.
function threadOf(pages: unknown, issue: string): Thread {
  const fail = (why: string) => new BacklogError('backend-failed', `The comment thread of #${issue} cannot be shown whole: ${why}.`);
  if (!Array.isArray(pages) || pages.length === 0) throw fail('gh printed no page');
  const issues = pages.map((page, i) => {
    const found = (page as { data?: { repository?: { issue?: unknown } } } | null)?.data?.repository?.issue;
    if (typeof found !== 'object' || found === null) throw fail(`page ${i + 1} holds no issue`);
    const { comments } = found as ThreadIssue;
    if (typeof comments?.pageInfo?.hasNextPage !== 'boolean') throw fail(`page ${i + 1} does not say whether another page follows`);
    if (!Array.isArray(comments.nodes)) throw fail(`page ${i + 1} holds no comment list`);
    return found as ThreadIssue;
  });
  if (issues.at(-1)!.comments.pageInfo!.hasNextPage !== false) throw fail('the last page says another page follows');
  const [first] = issues;
  return {
    createdAt: first.createdAt,
    lastEditedAt: first.lastEditedAt ?? null,
    comments: issues.flatMap(({ comments }) => comments.nodes!).map((c): ThreadComment => {
      const author = c.author as { __typename?: string; login?: string } | null | undefined;
      return {
        url: c.url as string,
        author: typeof author?.login === 'string' ? author.login : null,
        bot: author?.__typename === 'Bot',
        association: c.authorAssociation as string,
        createdAt: c.createdAt as string,
        lastEditedAt: (c.lastEditedAt as string | null | undefined) ?? null,
        body: c.body as string,
      };
    }),
  };
}

// The issues on the pages `gh api graphql --paginate --slurp` printed for
// a query over repository.issues, in order. Throws backend-failed, naming
// what was read, when they cannot show that every issue was read: no page,
// a page without the issue connection, its list or a boolean hasNextPage,
// or a last page that does not say hasNextPage: false.
function issuePages(pages: unknown, what: string): Record<string, unknown>[] {
  const fail = (why: string) => new BacklogError('backend-failed', `${what} cannot be shown whole: ${why}.`);
  if (!Array.isArray(pages) || pages.length === 0) throw fail('gh printed no page');
  const connections = pages.map((page, i) => {
    const found = (page as { data?: { repository?: { issues?: unknown } } } | null)?.data?.repository?.issues;
    if (typeof found !== 'object' || found === null) throw fail(`page ${i + 1} holds no issues`);
    const { pageInfo, nodes: list } = found as { pageInfo?: { hasNextPage?: unknown }; nodes?: unknown };
    if (typeof pageInfo?.hasNextPage !== 'boolean') throw fail(`page ${i + 1} does not say whether another page follows`);
    if (!Array.isArray(list)) throw fail(`page ${i + 1} holds no issue list`);
    return { hasNextPage: pageInfo.hasNextPage, nodes: list as Record<string, unknown>[] };
  });
  if (connections.at(-1)!.hasNextPage !== false) throw fail('the last page says another page follows');
  return connections.flatMap(({ nodes: list }) => list);
}

// The names of a connection read with its totalCount, such as an issue's
// labels. Throws backend-failed when it holds more than were read.
function wholeNames(connection: unknown, field: string, what: string): string[] {
  const { totalCount, nodes: list } = (connection ?? {}) as { totalCount?: unknown; nodes?: unknown };
  const names = Array.isArray(list) ? list.map((node) => (node as Record<string, unknown> | null)?.[field]) : [];
  if (typeof totalCount !== 'number' || !Array.isArray(list) || totalCount > names.length || !names.every((name) => typeof name === 'string')) {
    throw new BacklogError('backend-failed', `${what} cannot be shown whole: ${show(totalCount)} reported, ${names.length} read.`);
  }
  return names as string[];
}

const show = (value: unknown) => JSON.stringify(value) ?? String(value);

// Whether body opens with a quote block that holds an Input: line, as the
// parents lets-shape wrote before the mark did. The opening quote block is
// the run of lines at the start of the body, after any blank lines, that
// each begin with >. An Input: line there is one that, after its > markers
// and spaces, begins with Input:. GitHub's own compatibility: no plugin has
// older parents.
export function opensWithInput(body: string): boolean {
  const lines = body.split(/\r?\n/);
  let i = 0;
  while (i < lines.length && lines[i].trim() === '') i++;
  for (; i < lines.length && lines[i].startsWith('>'); i++) {
    if (/^>[ \t>]*Input:/.test(lines[i])) return true;
  }
  return false;
}

async function findProject(gh: Gh): Promise<{ repo: string; project: Project }> {
  const found = await read(gh, ['api', 'graphql', '-F', 'owner={owner}', '-F', 'name={repo}', '-f', `query=${LOOKUP_QUERY}`, '--jq', LOOKUP_JQ]) as { repo: string; projects: Project[] };
  const { repo, projects } = found;
  if (projects.length === 0) {
    throw new BacklogError('no-backlog', `No open Project is linked to ${repo}. Run the lets-setup-backlog skill to create one.`);
  }
  if (projects.length > 1) {
    throw new BacklogError('several-backlogs', `${projects.length} open Projects are linked to ${repo}. Unlink all but the backlog; lets never picks one.`, {
      projects: projects.map(({ title, url }) => ({ title, url })),
    });
  }
  return { repo, project: projects[0] };
}

// The GitHub adapter for the repository in cwd. Finds the Project first:
// none or several throw before any other call. The GitHub provider
// declares no settings, so the third argument is always {} and unused.
export async function createGithub(io: Pick<Io, 'execFile'>, cwd: string, _settings: Settings): Promise<Adapter> {
  const gh = ghRunner(io, cwd);
  const { repo, project } = await findProject(gh);
  const urls = new Map<string, string>();
  const [owner, name] = repo.split('/');

  // An issue's label: #<n>, or owner/repo#<n> for an issue in another
  // repository, taken from its URL, on github.com or an Enterprise host.
  const labelOf = (number: number, url: unknown) => {
    const other = typeof url === 'string' ? /^https?:\/\/[^/]+\/([^/]+\/[^/]+)\/issues\//.exec(url)?.[1] : undefined;
    return other !== undefined && other.toLowerCase() !== repo.toLowerCase() ? `${other}#${number}` : `#${number}`;
  };
  const named = (number: number, url: unknown) => ({ key: String(number), label: labelOf(number, url) });

  const projectItems = async () => {
    const items: ProjectItem[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < PROJECT_PAGES; page++) {
      const result = await read(gh, ['api', 'graphql', '-F', `project=${project.number}`, '-f', `owner=${project.owner}`,
        ...(cursor ? ['-f', `endCursor=${cursor}`] : []), '-f', `query=${CANDIDATES_QUERY}`]) as {
        data?: { repositoryOwner?: { projectV2?: { items?: Page<ProjectItem> } } };
      };
      const found = result.data?.repositoryOwner?.projectV2?.items;
      if (!Array.isArray(found?.nodes) || typeof found.pageInfo?.hasNextPage !== 'boolean') {
        throw new BacklogError('backend-failed', 'GitHub returned an incomplete Project page.');
      }
      items.push(...found.nodes.filter((item) => item?.content?.repository?.nameWithOwner === repo));
      if (!found.pageInfo.hasNextPage) break;
      cursor = found.pageInfo.endCursor;
      if (!cursor) throw new BacklogError('backend-failed', 'GitHub omitted the next Project cursor.');
    }
    return items;
  };
  const fields = (item?: Fields) => ({
    kind: text(item?.kind?.name),
    priority: text(item?.priority?.name),
    size: text(item?.size?.name),
    status: text(item?.status?.name),
  });

  const urlOf = async (issue: string) => {
    const known = urls.get(issue);
    if (known !== undefined) return known;
    const { url } = await read(gh, ['issue', 'view', issue, '--json', 'url']) as { url: string };
    urls.set(issue, url);
    return url;
  };
  // A write to a Project field of the issue, which gh names by its URL. A
  // failed read of the URL fails the write.
  const setProjectField = async (issue: string, field: Field | 'Status', value: string) => {
    let url: string;
    try {
      url = await urlOf(issue);
    } catch (error) {
      throw new WriteFailed((error as Error).message);
    }
    await write(gh, ['project', 'item-edit', String(project.number), '--owner', project.owner, '--url', url, '--field', field, '--value', value]);
  };

  // A paged read of repository.issues with query, every page or
  // backend-failed, lowest number first. what names it in a failure.
  const readIssues = async (query: string, what: string) => {
    const pages = await read(gh, ['api', 'graphql', '--paginate', '--slurp', '-f', `owner=${owner}`, '-f', `name=${name}`, '-f', `query=${query}`], LIST_TIMEOUT_MS);
    return issuePages(pages, what).sort((a, b) => (a.number as number) - (b.number as number));
  };
  const asParent = (node: Record<string, unknown>): Parent => ({
    ...named(node.number as number, node.url), title: node.title as string, url: node.url as string, body: node.body as string,
  });

  return {
    async listParents() {
      return (await readIssues(PARENTS_QUERY, `The open issues of ${repo} labelled ${MARK_LABEL}`)).map(asParent);
    },

    // Every open issue is read, with its labels, for the older parents.
    async listUnmarked() {
      const open = await readIssues(OPEN_ISSUES_QUERY, `The open issues of ${repo}`);
      return open.filter((node) => {
        const labels = wholeNames(node.labels, 'name', `The labels of #${node.number as number}`);
        return !labels.includes(MARK_LABEL) && opensWithInput(node.body as string);
      }).map(asParent);
    },

    // closedAs: GitHub's NOT_PLANNED and DUPLICATE are not-planned; any
    // other reason, or none, is completed.
    async listIssues() {
      const pages = await read(gh, ['api', 'graphql', '--paginate', '--slurp', '-f', `owner=${owner}`, '-f', `name=${name}`, '-f', `query=${ALL_ISSUES_QUERY}`], LIST_TIMEOUT_MS);
      return issuePages(pages, `The issues of ${repo}`).map((node) => {
        const number = node.number as number;
        const state = node.state as 'OPEN' | 'CLOSED';
        const parent = node.parent as { number?: unknown; url?: unknown } | null | undefined;
        const listed: ListedIssue = {
          ...named(number, node.url), title: node.title as string, url: node.url as string, body: node.body as string, state,
          closedAs: state === 'OPEN' ? null : ['NOT_PLANNED', 'DUPLICATE'].includes(node.stateReason as string) ? 'not-planned' : 'completed',
          assignees: wholeNames(node.assignees, 'login', `The assignees of #${number}`),
          parent: typeof parent?.number === 'number' ? named(parent.number, parent.url) : null,
        };
        return { number, listed };
      }).sort((a, b) => a.number - b.number).map(({ listed }) => listed);
    },

    async listCandidates({ blocked = false, started = false } = {}) {
      const items = await projectItems();
      // Only a free issue can be ready, so the search for them gives each
      // one's creation time, with no other call.
      const free = await read(gh, ['issue', 'list', '--search', 'is:open no:assignee -is:blocked', '--limit', FREE_LIMIT, '--json', 'number,createdAt']) as { number: number; createdAt: string }[];
      const unblocked = new Set(free.map(({ number }) => number));
      const created = new Map(free.map(({ number, createdAt }) => [number, createdAt]));
      const blockers = new Map<number, string[] | null>();
      type Found = { number: number; createdAt: string; blockedBy: unknown }[];
      const readBlockers = (found: Found) => {
        for (const { number, createdAt, blockedBy } of found) {
          if (!created.has(number)) created.set(number, createdAt);
          const open = nodes(blockedBy).filter((b) => b.state === 'OPEN').map((b) => named(b.number as number, b.url));
          // A blocker in another repository can share a key with an issue
          // here, so it must never count as met.
          blockers.set(number, open.every(({ key, label }) => label === `#${key}`) ? open.map(({ key }) => key) : null);
        }
      };
      if (blocked) {
        readBlockers(await read(gh, ['issue', 'list', '--search', 'is:open no:assignee is:blocked', '--limit', FREE_LIMIT, '--json', 'number,createdAt,blockedBy']) as Found);
      }
      const mine = new Set<number>();
      if (started) {
        const found = await read(gh, ['issue', 'list', '--search', 'is:open assignee:@me', '--limit', FREE_LIMIT, '--json', 'number,createdAt,blockedBy']) as Found;
        readBlockers(found);
        for (const { number } of found) mine.add(number);
      }
      // In issue-number order, so issues created at the same time rank
      // lowest number first.
      const contents = items.map((item) => ({ item, content: item.content as { number: number; title: string; url: string } }));
      return contents.sort((a, b) => a.content.number - b.content.number).map(({ item, content }): Candidate => ({
        ...named(content.number, content.url), title: content.title, url: content.url, ...fields(item),
        free: unblocked.has(content.number), mine: mine.has(content.number), blockers: blockers.get(content.number) ?? null, created: created.get(content.number) ?? '',
      }));
    },

    async readWaveItems(keys) {
      const items: WaveItem[] = [];
      for (let start = 0; start < keys.length; start += WAVE_BATCH) {
        const batch = keys.slice(start, start + WAVE_BATCH);
        // parseGithubKey accepts only positive decimal issue numbers.
        const selections = batch.map((key) => `i${key}: issue(number: ${key}) {
          number url body blockedBy(first: 100) { nodes { number url state } }
        }`);
        const query = `query($owner: String!, $name: String!) {
          repository(owner: $owner, name: $name) { ${selections.join('\n')} }
        }`;
        const result = await read(gh, ['api', 'graphql', '-f', `owner=${owner}`, '-f', `name=${name}`, '-f', `query=${query}`]) as {
          data?: { repository?: Record<string, WaveIssue | null> };
        };
        const repository = result.data?.repository;
        if (!repository) throw new BacklogError('backend-failed', `GitHub returned no repository for ${repo}.`);
        for (const key of batch) {
          const issue = repository[`i${key}`];
          if (!issue) throw new BacklogError('not-found', `Could not find issue #${key}.`);
          items.push({
            ...named(issue.number, issue.url), body: issue.body,
            blockedBy: issue.blockedBy.nodes.map((b) => ({ ...named(b.number, b.url), state: b.state })),
          });
        }
      }
      return items;
    },

    async readItem(issue) {
      const pages = await read(gh, ['api', 'graphql', '-F', `number=${issue}`, '--paginate', '--slurp',
        '-f', `owner=${owner}`, '-f', `name=${name}`, '-f', `query=${ITEM_QUERY}`]) as {
        data?: { repository?: { issue?: Record<string, unknown> & { projectItems: Page<Membership> } } };
      }[];
      const raw = pages[0]?.data?.repository?.issue;
      if (raw === null) throw new BacklogError('not-found', `Could not find issue #${issue}.`);
      if (!raw) throw new BacklogError('backend-failed', `GitHub returned no issue data for #${issue}.`);
      const memberships = pages.flatMap((page, i) => {
        const found = page.data?.repository?.issue?.projectItems;
        if (!Array.isArray(found?.nodes) || found.pageInfo?.hasNextPage !== (i + 1 < pages.length)) {
          throw new BacklogError('backend-failed', `Incomplete Project memberships for #${issue}.`);
        }
        return found.nodes;
      });
      const onProject = memberships.find((item) => item?.project?.url === project.url);
      const parentRef = raw.parent as Record<string, unknown> | null;
      if (parentRef && typeof parentRef.body !== 'string') {
        throw new BacklogError('backend-failed', `Could not read the parent ${parentRef.url ?? parentRef.number} of #${issue}.`);
      }
      const parent = parentRef ? asParent(parentRef) : null;
      urls.set(issue, raw.url as string);
      const itself = named(raw.number as number, raw.url);
      return {
        ...itself,
        // GitHub closes the issue when the pull request that holds this line
        // merges into the default branch.
        reference: `Closes ${itself.label}`,
        title: raw.title as string,
        body: raw.body as string,
        url: raw.url as string,
        state: raw.state as 'OPEN' | 'CLOSED',
        ...fields(onProject),
        assignees: nodes(raw.assignees).map((user) => user.login as string),
        blockedBy: nodes(raw.blockedBy).map((b) => ({ ...named(b.number as number, b.url), title: b.title as string, state: b.state as 'OPEN' | 'CLOSED', url: b.url as string })),
        parent,
        subIssues: nodes(raw.subIssues).map((s) => ({ ...named(s.number as number, s.url), title: s.title as string, url: s.url as string, state: s.state as 'OPEN' | 'CLOSED' })),
      };
    },

    async searchTitles(words) {
      const found = await read(gh, ['issue', 'list', '--state', 'open', '--search', `${words} in:title`, '--json', 'number,title']) as { number: number; title: string }[];
      return found.map(({ number, title }): Ref => ({ ...named(number, undefined), title }));
    },

    async assignees(issue) {
      const { assignees, url } = await read(gh, ['issue', 'view', issue, '--json', 'assignees,url']) as { assignees: unknown; url: string };
      urls.set(issue, url);
      return nodes(assignees).map((user) => user.login as string);
    },

    async signedInLogin() {
      const user = await read(gh, ['api', 'user']) as { login: string };
      return user.login;
    },

    postClaim: async (issue, token) => { await write(gh, ['api', `repos/${repo}/issues/${issue}/comments`, '--method', 'POST', '-f', `body=${CLAIM_MARKER}\n\nToken: ${token}`]); },

    async claims(issue) {
      // --slurp retains page boundaries; read every page before electing.
      const pages = await read(gh, ['api', `repos/${repo}/issues/${issue}/comments`, '--paginate', '--slurp']) as Record<string, unknown>[][];
      if (!Array.isArray(pages) || !pages.every(Array.isArray)) throw new BacklogError('backend-failed', 'Invalid issue comment pages');
      const claims: Claim[] = [];
      for (const c of pages.flat()) {
        const user = c.user as { login?: string; type?: string } | null;
        const token = typeof c.body === 'string' ? CLAIM_BODY.exec(c.body)?.[1] : undefined;
        if (token && user?.login && user.type !== 'Bot' && ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(c.author_association as string) && Number.isSafeInteger(c.id)) {
          claims.push({ id: c.id as number, login: user.login, token });
        }
      }
      return claims.sort((a, b) => a.id - b.id);
    },

    deleteClaim: async (_issue, id) => { await write(gh, ['api', `repos/${repo}/issues/comments/${id}`, '--method', 'DELETE']); },

    assignSelf: async (issue) => { await write(gh, ['issue', 'edit', issue, '--add-assignee', '@me']); },
    unassignSelf: async (issue) => { await write(gh, ['issue', 'edit', issue, '--remove-assignee', '@me']); },

    setStatus: (issue, status: Status) => setProjectField(issue, 'Status', status),

    // Done is a closed issue. lets writes no Project field: the Project's
    // own workflow moves Status when the issue closes.
    async complete(issue) {
      const { state } = await read(gh, ['issue', 'view', issue, '--json', 'state']) as { state: string };
      if (state === 'CLOSED') return;
      await write(gh, ['issue', 'close', issue, '--reason', 'completed']);
    },

    // Only a state read as OPEN leads to the close: a closed issue is left
    // alone however it was closed, so a retry after a timeout writes
    // nothing, and any other answer, {} included, is a failed read. The
    // reason is the close's own comment.
    async closeNotPlanned(issue, reason) {
      const state = (await read(gh, ['issue', 'view', issue, '--json', 'state']) as { state?: unknown } | null)?.state;
      if (state === 'CLOSED') return;
      if (state !== 'OPEN') throw new BacklogError('backend-failed', `gh issue view ${issue} gave the state ${show(state)}, neither OPEN nor CLOSED, so lets closed nothing.`);
      await write(gh, ['issue', 'close', issue, '--reason', 'not planned', '--comment', reason]);
    },

    // The Project lookup gave the title and URL. The issues page is on the
    // Project's host, github.com or an Enterprise host.
    async describe() {
      return { title: project.title, url: project.url, issuesUrl: `${new URL(project.url).origin}/${repo}/issues` };
    },

    // The title search can miss an issue created a few seconds before, so
    // the newest issues are read too, and the two lists merged by number.
    // The newest issues are read second, so their row wins: an issue renamed
    // between the two reads shows its new title.
    // GitHub search cannot escape a double quote, so the phrase leaves them
    // out; policy.ts compares the whole title.
    async findTitle(title) {
      type Row = { number: number; title: string; url: string };
      const phrase = title.replaceAll('"', '');
      const searched = await read(gh, ['issue', 'list', '--state', 'all', '--search', `"${phrase}" in:title`, '--limit', String(TITLE_LIMIT), '--json', 'number,title,url']) as Row[];
      const newest = await read(gh, ['issue', 'list', '--state', 'all', '--limit', String(TITLE_LIMIT), '--json', 'number,title,url']) as Row[];
      const merged = [...newest, ...searched].filter((row, i, all) => all.findIndex((other) => other.number === row.number) === i);
      if (searched.length >= TITLE_LIMIT && !merged.some((row) => row.title === title)) {
        throw new BacklogError('backend-failed', `The title lookup was incomplete: the search for ${JSON.stringify(title)} returned ${searched.length} issues, its limit, and none of the issues read has exactly that title. lets cannot show that no issue has it, so it wrote nothing.`);
      }
      return merged.map((row): Related => ({ ...named(row.number, row.url), title: row.title, url: row.url }));
    },

    // gh prints the new issue's URL. The body goes on standard input, so its
    // length never meets the limit of one argument. It sets nothing else:
    // the same separate writes then serve a new issue and a found one.
    async createIssue({ title, body }) {
      const printed = await write(gh, ['issue', 'create', '--title', title, '--body-file', '-'], body);
      const url = printed.trim().split('\n').at(-1) ?? '';
      const number = /\/issues\/([1-9][0-9]*)$/.exec(url)?.[1];
      if (number === undefined) throw new WriteFailed(`gh issue create printed no issue URL: ${printed.slice(0, 200)}`);
      urls.set(number, url);
      return { ...named(Number(number), url), url, set: [] };
    },

    async editIssue(issue, { title, body }) {
      await write(gh, ['issue', 'edit', issue, ...(title === undefined ? [] : ['--title', title]), ...(body === undefined ? [] : ['--body-file', '-'])], body);
    },

    // GitHub answers with the existing item when the issue is on the
    // Project already, and changes nothing on it.
    async addToBacklog(issue) {
      let url: string;
      try {
        url = await urlOf(issue);
      } catch (error) {
        throw new WriteFailed((error as Error).message);
      }
      await write(gh, ['project', 'item-add', String(project.number), '--owner', project.owner, '--url', url]);
    },

    // GraphQL, not REST: only GraphQL gives the body's and each comment's
    // last edit time. gh reads every page; a missing issue is not-found.
    // The owner and name go with -f, as strings, so gh never reads a name
    // such as 123 or true as another type; the number goes with -F.
    async readThread(issue) {
      const pages = await read(gh, ['api', 'graphql', '--paginate', '--slurp', '-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `number=${issue}`, '-f', `query=${THREAD_QUERY}`]);
      return threadOf(pages, issue);
    },

    // The body goes on standard input, as in createIssue: its length never
    // meets the limit of one argument, and no shell reads it.
    postComment: async (issue, body) => { await write(gh, ['issue', 'comment', issue, '--body-file', '-'], body); },

    // The mark is one write to the caller: a failed read on the way fails
    // it too. An issue that carries the label gets no write; a label that
    // exists keeps its color and description, so it is created without
    // --force, and a create that loses to another run's goes on.
    async markDiscoveryParent(issue) {
      try {
        const { labels } = await read(gh, ['issue', 'view', issue, '--json', 'labels']) as { labels: unknown };
        if (nodes(labels).some((label) => label.name === MARK_LABEL)) return;
        const found = await gh(['api', `repos/${repo}/labels/${MARK_LABEL}`], READ_TIMEOUT_MS);
        if (!found.ok && !/HTTP 404/.test(found.message)) throw new WriteFailed(found.message);
        if (!found.ok) {
          const created = await gh(['label', 'create', MARK_LABEL, '--description', MARK_DESCRIPTION, '--color', MARK_COLOR], WRITE_TIMEOUT_MS);
          if (!created.ok && (created.timedOut || !/already exists/i.test(created.message))) throw new WriteFailed(created.timedOut ? TIMED_OUT_WRITE : created.message);
        }
        await write(gh, ['issue', 'edit', issue, '--add-label', MARK_LABEL]);
      } catch (error) {
        if (error instanceof BacklogError) throw new WriteFailed(error.message);
        throw error;
      }
    },

    setField: (issue, field, value) => setProjectField(issue, field, value),
    setParent: async (issue, parent) => { await write(gh, ['issue', 'edit', issue, '--parent', parent]); },
    addBlockers: async (issue, keys) => { await write(gh, ['issue', 'edit', issue, '--add-blocked-by', keys.join(',')]); },
  };
}
