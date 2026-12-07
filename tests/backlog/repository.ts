// A stand-in GitHub repository, acme/app, and its Project, 7 of acme: it
// answers the gh calls of lets backlog create, edit, add and where from
// state the stand-in gh keeps between calls, as GitHub would. The stand-in
// imports this file for each call, so it imports nothing at run time. Not
// named *.test.ts, so node --test does not run it.
import type { StandInAnswer, StandInReply } from '../support/lets.ts';

/** An issue another issue points to, as `gh issue view` prints it. */
export interface Link {
  number: number;
  url: string;
  title: string;
  state: 'OPEN' | 'CLOSED';
}

/** The Project fields of an issue on the Project; a field never set is absent. */
export interface ProjectFields {
  kind?: string;
  priority?: string;
  size?: string;
  status?: string;
}

/** One issue of acme/app. */
export interface RepoIssue {
  number: number;
  title: string;
  body: string;
  state: 'OPEN' | 'CLOSED';
  assignees: string[];
  parent: number | null;
  /** The issues that block it, which may sit in another repository. */
  blockedBy: Link[];
  /** Its Project fields when it is on the Project, or null. */
  project: ProjectFields | null;
  /** The names of its labels. */
  labels: string[];
}

/** A label of the repository. */
export interface Label {
  name: string;
  color: string;
  description: string;
}

/** The repository, as the stand-in keeps it between calls. */
export interface RepoState {
  issues: RepoIssue[];
  /** The number the next created issue gets. */
  next: number;
  /** Issues the title search does not return yet, as just after their creation. */
  unsearchable: number[];
  /** The repository's labels. */
  labels: Label[];
  /**
   * Labels another run creates just after this one reads that they are
   * missing: the read answers HTTP 404, and the label is then there, so
   * this run's create fails because it exists. Added once, then emptied.
   */
  racingLabels: Label[];
}

/** The row's `data`: the login of the session whose `gh` this is. */
export interface RepoData {
  login: string;
}

const REPO = 'acme/app';
const PROJECT = '7';
const OWNER = 'acme';
const urlOf = (number: number) => `https://github.com/${REPO}/issues/${number}`;

/** An open issue numbered `number`, titled `title`, off the Project, with `partial` on top. */
export function repoIssue(number: number, title: string, partial: Partial<RepoIssue> = {}): RepoIssue {
  return { number, title, body: '', state: 'OPEN', assignees: [], parent: null, blockedBy: [], project: null, labels: [], ...partial };
}

/** A repository that holds `issues`, whose next issue is `next`, 390 when absent, and no label unless `labels` gives some. */
export function repoState(issues: RepoIssue[] = [], { next = 390, unsearchable = [], labels = [], racingLabels = [] }: Partial<Omit<RepoState, 'issues'>> = {}): RepoState {
  return { issues, next, unsearchable, labels, racingLabels };
}

/** A blocker in acme/app, by its number. */
export const here = (number: number, title = `issue ${number}`): Link => ({ number, url: urlOf(number), title, state: 'OPEN' });

const json = (value: unknown): StandInReply => ({ stdout: `${JSON.stringify(value)}\n` });
const fail = (stderr: string): StandInReply => ({ stderr: `${stderr}\n`, code: 1 });
const notFound = (which: string) => fail(`GraphQL: Could not resolve to an issue or pull request with the number of ${which}. (repository.issue)`);

/**
 * Answers one `gh` call on acme/app and its Project, as `data.login`, and
 * changes `state` as GitHub would. A call it does not know exits 127,
 * naming the call.
 */
export const answerRepository: StandInAnswer = ({ args, state, data, stdin }) => {
  const repo = state as RepoState;
  const { login } = data as RepoData;
  const is = (...expected: string[]) => args.length === expected.length && expected.every((arg, i) => arg === args[i]);
  const byNumber = (text: string) => {
    const number = /^(?:https:\/\/github\.com\/acme\/app\/issues\/)?([0-9]+)$/.exec(text)?.[1];
    return repo.issues.find((issue) => String(issue.number) === number);
  };
  const link = (issue: RepoIssue): Link => ({ number: issue.number, url: urlOf(issue.number), title: issue.title, state: issue.state });
  const row = (issue: RepoIssue) => ({ number: issue.number, title: issue.title, url: urlOf(issue.number) });
  const newestFirst = () => [...repo.issues].sort((a, b) => b.number - a.number);

  if (is('api', 'user')) return json({ login });

  // The title search and the newest issues.
  if (is('issue', 'list', '--state', 'all', '--search', args[5] ?? '', '--limit', '100', '--json', 'number,title,url')) {
    const phrase = /^"(.*)" in:title$/.exec(args[5])?.[1];
    if (phrase === undefined) return fail(`the stand-in cannot read the search ${args[5]}`);
    return json(newestFirst()
      .filter((issue) => !repo.unsearchable.includes(issue.number) && issue.title.toLowerCase().includes(phrase.toLowerCase()))
      .slice(0, 100).map(row));
  }
  if (is('issue', 'list', '--state', 'all', '--limit', '100', '--json', 'number,title,url')) return json(newestFirst().slice(0, 100).map(row));

  if (is('issue', 'create', '--title', args[3] ?? '', '--body-file', '-')) {
    const issue = repoIssue(repo.next++, args[3], { body: stdin });
    repo.issues.push(issue);
    return { stdout: `${urlOf(issue.number)}\n` };
  }

  if (args[0] === 'issue' && args[1] === 'view') {
    const issue = byNumber(args[2] ?? '');
    if (issue === undefined) return notFound(args[2]);
    const fields = args[4];
    if (is('issue', 'view', args[2], '--json', 'number,title,body,url,state,assignees,parent,blockedBy,subIssues')) {
      const parent = repo.issues.find((p) => p.number === issue.parent);
      return json({
        ...row(issue), body: issue.body, state: issue.state,
        assignees: issue.assignees.map((user) => ({ login: user })),
        parent: parent === undefined ? null : { number: parent.number, url: urlOf(parent.number) },
        blockedBy: issue.blockedBy,
        subIssues: repo.issues.filter((s) => s.parent === issue.number).map(link),
      });
    }
    if (is('issue', 'view', args[2], '--json', 'number,title,body')) return json({ number: issue.number, title: issue.title, body: issue.body });
    if (is('issue', 'view', args[2], '--json', 'url')) return json({ url: urlOf(issue.number) });
    if (is('issue', 'view', args[2], '--json', 'labels')) {
      return json({ labels: issue.labels.map((name) => ({ id: `label-${name}`, name, description: '', color: 'ededed' })) });
    }
    return fail(`the stand-in cannot view ${fields}`);
  }

  if (args[0] === 'issue' && args[1] === 'edit') {
    const issue = byNumber(args[2] ?? '');
    if (issue === undefined) return notFound(args[2]);
    const options = args.slice(3);
    // Check every option before changing anything, as gh does.
    for (let i = 0; i < options.length; i += 2) {
      const [option, value] = [options[i], options[i + 1]];
      if (option === '--parent' && byNumber(value) === undefined) return notFound(value);
      if (option === '--add-blocked-by' && value.split(',').some((n) => byNumber(n) === undefined)) return notFound(value);
      if (option === '--add-label' && !repo.labels.some((label) => label.name === value)) return fail(`could not add label: '${value}' not found`);
      if (!['--title', '--body-file', '--parent', '--add-blocked-by', '--add-assignee', '--add-label'].includes(option)) return fail(`the stand-in cannot edit with ${option}`);
    }
    for (let i = 0; i < options.length; i += 2) {
      const [option, value] = [options[i], options[i + 1]];
      if (option === '--title') issue.title = value;
      if (option === '--body-file' && value === '-') issue.body = stdin;
      if (option === '--parent') issue.parent = byNumber(value)!.number;
      if (option === '--add-blocked-by') {
        for (const n of value.split(',')) {
          const blocker = byNumber(n)!;
          if (issue.blockedBy.some((b) => b.url === urlOf(blocker.number))) return fail(`GraphQL: Issue ${blocker.number} already blocks this issue`);
          issue.blockedBy.push(link(blocker));
        }
      }
      if (option === '--add-assignee' && value === '@me' && !issue.assignees.includes(login)) issue.assignees.push(login);
      if (option === '--add-label' && !issue.labels.includes(value)) issue.labels.push(value);
    }
    return { stdout: `${urlOf(issue.number)}\n` };
  }

  // The repository's labels: read one by name, and create one.
  const labelRead = /^repos\/acme\/app\/labels\/([^/]+)$/.exec(args[1] ?? '')?.[1];
  if (labelRead !== undefined && is('api', args[1])) {
    const found = repo.labels.find((label) => label.name === decodeURIComponent(labelRead));
    if (found === undefined) {
      repo.labels.push(...repo.racingLabels);
      repo.racingLabels = [];
      return fail('gh: Not Found (HTTP 404)');
    }
    return json({ ...found, url: `https://api.github.com/repos/${REPO}/labels/${found.name}` });
  }
  if (args[0] === 'label' && args[1] === 'create') {
    const [name, ...rest] = args.slice(2);
    const options: Record<string, string> = {};
    for (let i = 0; i < rest.length; i += 2) {
      if (!['--description', '--color'].includes(rest[i])) return fail(`the stand-in cannot create a label with ${rest[i]}`);
      options[rest[i]] = rest[i + 1];
    }
    if (repo.labels.some((label) => label.name === name)) return fail(`label with name "${name}" already exists; use \`--force\` to update its color and description`);
    repo.labels.push({ name, color: options['--color'] ?? 'ededed', description: options['--description'] ?? '' });
    return { stdout: `✓ Label "${name}" created in ${REPO}\n` };
  }

  if (is('project', 'item-list', PROJECT, '--owner', OWNER, '--format', 'json', '--limit', '500')) {
    const items = repo.issues.filter((issue) => issue.project !== null).map((issue) => ({
      content: { type: 'Issue', number: issue.number, title: issue.title, url: urlOf(issue.number), repository: REPO },
      ...issue.project,
    }));
    return json({ items, totalCount: items.length });
  }
  if (is('project', 'item-add', PROJECT, '--owner', OWNER, '--url', args[6] ?? '')) {
    const issue = byNumber(args[6]);
    if (issue === undefined) return fail(`the stand-in has no issue at ${args[6]}`);
    issue.project ??= {};
    return json({ id: `item-${issue.number}` });
  }
  if (is('project', 'item-edit', PROJECT, '--owner', OWNER, '--url', args[6] ?? '', '--field', args[8] ?? '', '--value', args[10] ?? '')) {
    const issue = byNumber(args[6]);
    if (issue?.project == null) return fail(`the stand-in issue at ${args[6]} is not on the Project`);
    const field = { Kind: 'kind', Priority: 'priority', Size: 'size', Status: 'status' }[args[8]] as keyof ProjectFields | undefined;
    if (field === undefined) return fail(`field not found: ${args[8]}`);
    issue.project[field] = args[10];
    return {};
  }

  return { stderr: `gh: the stand-in repository has no answer for gh ${JSON.stringify(args)}\n`, code: 127 };
};
