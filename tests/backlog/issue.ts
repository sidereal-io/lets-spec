// A stand-in GitHub issue: it answers the gh calls of lets backlog claim,
// release, complete, supersede and comment on one issue, from state the
// stand-in gh keeps between calls. The stand-in imports this file for each call, so it
// imports nothing at run time. Not named *.test.ts, so node --test does
// not run it.
import type { StandInAnswer, StandInReply } from '../support/lets.ts';

/** A comment as `gh api …/comments` prints it. */
export interface Comment {
  id: number;
  body: string;
  user: { login: string; type: string };
  author_association: string;
}

/** One issue, as the stand-in keeps it between calls. */
export interface IssueState {
  /** The logins assigned, in the order they were added. */
  assignees: string[];
  /** The comment pages, as `--paginate --slurp` prints them. A post goes on the last page. */
  pages: Comment[][];
  /** The id the next posted comment gets. */
  nextId: number;
  /** Each Status value written, in order. */
  status: string[];
  state: 'OPEN' | 'CLOSED';
  /**
   * Comments another session posts just after this session's first post,
   * each onto its page. Added once, then emptied.
   */
  rivals: { page: number; comment: Comment }[];
  /** When set, every comment read after the first post fails with this error. */
  readsFailAfterPost?: string;
  /** Whether a comment was posted. */
  posted: boolean;
  /**
   * When true, deleting a comment another login wrote fails with `HTTP 403`.
   * The race tests set it. A claim deletes earlier claims by any login, so
   * other tests leave it unset.
   */
  ownDeletesOnly?: boolean;
}

/** The row's `data`: the issue, and the login of the session whose `gh` this is. */
export interface IssueData {
  number: number;
  login: string;
}

const REPO = 'acme/app';
const PROJECT = '7';
const OWNER = 'acme';

const json = (value: unknown): StandInReply => ({ stdout: `${JSON.stringify(value)}\n` });
const fail = (stderr: string): StandInReply => ({ stderr: `${stderr}\n`, code: 1 });

/**
 * Answers one `gh` call on the issue `data.number` of `acme/app`, whose
 * backlog is Project 7 of `acme`, as `data.login`, and changes `state` as
 * GitHub would. A call it does not know exits 127, naming the call.
 */
export const answerIssue: StandInAnswer = ({ args, state, data, stdin }) => {
  const issue = state as IssueState;
  const { number, login } = data as IssueData;
  const n = String(number);
  const url = `https://github.com/${REPO}/issues/${n}`;
  const is = (...expected: string[]) => args.length === expected.length && expected.every((arg, i) => arg === args[i]);

  if (is('api', 'user')) return json({ login });
  if (is('issue', 'view', n, '--json', 'assignees,url')) return json({ assignees: issue.assignees.map((user) => ({ login: user })), url });
  if (is('issue', 'view', n, '--json', 'url')) return json({ url });
  if (is('issue', 'view', n, '--json', 'state')) return json({ state: issue.state });
  if (is('issue', 'view', n, '--json', 'number,title,body,url,state,assignees,parent,blockedBy,subIssues')) {
    return json({ number, title: `issue ${n}`, body: '', url, state: issue.state, assignees: issue.assignees.map((user) => ({ login: user })), parent: null, blockedBy: [], subIssues: [] });
  }
  if (is('project', 'item-list', PROJECT, '--owner', OWNER, '--format', 'json', '--limit', '500')) return json({ items: [], totalCount: 0 });
  // A comment posted from standard input, as lets backlog comment posts it.
  if (is('issue', 'comment', n, '--body-file', '-')) {
    const comment: Comment = { id: issue.nextId++, body: stdin, user: { login, type: 'User' }, author_association: 'OWNER' };
    issue.pages.at(-1)!.push(comment);
    return { stdout: `${url}#issuecomment-${comment.id}\n` };
  }
  if (is('issue', 'edit', n, '--add-assignee', '@me')) {
    if (!issue.assignees.includes(login)) issue.assignees.push(login);
    return {};
  }
  if (is('issue', 'edit', n, '--remove-assignee', '@me')) {
    issue.assignees = issue.assignees.filter((user) => user !== login);
    return {};
  }
  const body = args[5] ?? '';
  if (body.startsWith('body=') && is('api', `repos/${REPO}/issues/${n}/comments`, '--method', 'POST', '-f', body)) {
    const comment: Comment = { id: issue.nextId++, body: body.slice('body='.length), user: { login, type: 'User' }, author_association: 'OWNER' };
    issue.pages.at(-1)!.push(comment);
    if (!issue.posted) {
      for (const { page, comment: rival } of issue.rivals) {
        while (issue.pages.length <= page) issue.pages.push([]);
        issue.pages[page].push(rival);
      }
      issue.rivals = [];
    }
    issue.posted = true;
    return json(comment);
  }
  if (is('api', `repos/${REPO}/issues/${n}/comments`, '--paginate', '--slurp')) {
    if (issue.posted && issue.readsFailAfterPost !== undefined) return fail(issue.readsFailAfterPost);
    return json(issue.pages);
  }
  const deleted = /^repos\/acme\/app\/issues\/comments\/([0-9]+)$/.exec(args[1] ?? '');
  if (deleted && is('api', args[1], '--method', 'DELETE')) {
    const id = Number(deleted[1]);
    const page = issue.pages.find((comments) => comments.some((c) => c.id === id));
    if (page === undefined) return fail('gh: Not Found (HTTP 404)');
    const comment = page.find((c) => c.id === id)!;
    if (issue.ownDeletesOnly && comment.user.login !== login) return fail('gh: Must have admin rights to Repository. (HTTP 403)');
    page.splice(page.indexOf(comment), 1);
    return {};
  }
  const value = args[10] ?? '';
  if (is('project', 'item-edit', PROJECT, '--owner', OWNER, '--url', url, '--field', 'Status', '--value', value)) {
    issue.status.push(value);
    return {};
  }
  // A close as not planned, whose reason gh posts as a comment first.
  if (is('issue', 'close', n, '--reason', 'not planned', '--comment', args[6] ?? '')) {
    const comment: Comment = { id: issue.nextId++, body: args[6], user: { login, type: 'User' }, author_association: 'OWNER' };
    issue.pages.at(-1)!.push(comment);
    issue.state = 'CLOSED';
    return {};
  }
  if (is('issue', 'close', n, '--reason', 'completed')) {
    issue.state = 'CLOSED';
    return {};
  }
  return { stderr: `gh: the stand-in issue ${n} has no answer for gh ${JSON.stringify(args)}\n`, code: 127 };
};

/**
 * Answers the thread query of `lets backlog thread` with the row's `data`,
 * a reply, when the call's query takes `$endCursor`, which gh needs to read
 * every page. Any other call exits 127, naming it.
 */
export const answerThread: StandInAnswer = ({ args, data }) => {
  const query = args.find((arg, i) => args[i - 1] === '-f' && arg.startsWith('query='));
  if (query === undefined || !query.includes('$endCursor') || !query.includes('issue(number: $number)')) {
    return { stderr: `gh: the stand-in thread needs a query that takes $endCursor, got gh ${JSON.stringify(args)}\n`, code: 127 };
  }
  return data as StandInReply;
};

/** The row's `data` for `answerIssueList`. */
export interface IssueListData {
  /**
   * The repository's issues, each as the query's `nodes` hold it, with its
   * `state`. The answer keeps those whose state the query asks for, in
   * order, on pages of 100.
   */
  issues?: Record<string, unknown>[];
  /** What gh prints in place of those pages, such as a failure. */
  reply?: StandInReply;
}

/**
 * Answers a query over `repository.issues` of `lets backlog parents`,
 * `unmarked` or `list`, when the call's query takes `$endCursor`, which gh
 * needs to read every page, and asks for issues by their states: with the
 * row's `reply`, or else with its `issues` in those states, and with one of
 * the labels its `labels: [...]` filter names, when it has one, one page of
 * 100 at a time, each page saying whether another follows. Any other call,
 * the thread query included, exits 127, naming it.
 */
export const answerIssueList: StandInAnswer = ({ args, data }) => {
  const query = args.find((arg, i) => args[i - 1] === '-f' && arg.startsWith('query='));
  const filter = query === undefined ? undefined : /issues\(first: 100, after: \$endCursor, states: \[([A-Z, ]+)\](?:, labels: \[([^\]]*)\])?/.exec(query);
  if (query === undefined || !query.includes('$endCursor') || filter === undefined || filter === null) {
    return { stderr: `gh: the stand-in issue list needs a query over repository.issues that takes $endCursor, got gh ${JSON.stringify(args)}\n`, code: 127 };
  }
  const { issues = [], reply } = data as IssueListData;
  if (reply !== undefined) return reply;
  const wanted = filter[1].split(',').map((state) => state.trim());
  const labels = filter[2] === undefined ? undefined : JSON.parse(`[${filter[2]}]`) as string[];
  const labelled = (issue: Record<string, unknown>) => {
    const names = ((issue.labels as { nodes?: { name: string }[] } | undefined)?.nodes ?? []).map(({ name }) => name);
    return labels === undefined || names.some((name) => labels.includes(name));
  };
  const kept = issues.filter((issue) => wanted.includes(issue.state as string) && labelled(issue));
  const pages: Record<string, unknown>[][] = [];
  for (let i = 0; i < kept.length; i += 100) pages.push(kept.slice(i, i + 100));
  if (pages.length === 0) pages.push([]);
  return json(pages.map((nodes, i) => ({
    data: { repository: { issues: { pageInfo: { hasNextPage: i < pages.length - 1, endCursor: `cursor-${i + 1}` }, nodes } } },
  })));
};
