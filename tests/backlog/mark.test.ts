// The discovery-parent mark: lets backlog create --discovery-parent and
// lets backlog edit <i> --discovery-parent, run as a program against the
// stand-in repository, whose mark is the label lets-shape-discovery.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, LOOKUP_ONE, repository } from './github.ts';
import { type Label, type RepoIssue, repoIssue, type RepoState, repoState } from './repository.ts';

const PARENT = '> Discovery status: in-progress — next phase: moscow\n> Input: rewrite the backlog around a plugin model\n';
const URL_390 = 'https://github.com/acme/app/issues/390';
const MARK = 'lets-shape-discovery';
// A label a maintainer made, with a color and description of their own.
const CHOSEN: Label = { name: MARK, color: '00ff00', description: 'Our own words' };

// The gh calls that write, in order: issues, labels and the Project.
const WRITE = /^(issue (create|edit|close)|label create|project item-(add|edit))$/;
const writes = (calls: string[][]) => calls.filter((call) => WRITE.test(call.slice(0, 2).join(' ')));
const indexOf = (calls: string[][], ...args: string[]) => calls.findIndex((call) => args.every((arg, i) => call[i] === arg));

// lets backlog <args>, in a repository that holds parent.md and the issues
// of state, with rows before the stand-in repository, after checking its
// exit code.
async function lets(t: TestContext, args: string[], { state = repoState(), rows = [] as StandInRow[], code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, repository()], { state, files: { 'parent.md': PARENT } });
  const result = await b.lets(...args);
  assert.equal(result.code, code, result.output);
  const repo = b.state() as RepoState;
  // lets backlog parents, run after, in another session whose gh answers
  // the labelled open-issue query from the repository as this command
  // left it.
  const later = async () => {
    const issues = repo.issues.map((i) => issueNode(i.number, { title: i.title, body: i.body, state: i.state, labels: i.labels }));
    const result = await b.session([...LOOKUP_ONE, issueList({ issues })]).lets('parents');
    assert.equal(result.code, 0, result.output);
    return b.json(result) as { parents: { key: string }[] };
  };
  return { out: b.json(result), calls: b.calls(), repo, issue: (n: number) => repo.issues.find((i) => i.number === n) as RepoIssue, later };
}

test('a new parent in a repository with no lets-shape-discovery label: the label is created, and the issue carries it', async (t) => {
  const { out, repo, issue, later } = await lets(t, ['create', '--title', 'Epic: Plugin backlog', '--body-file', 'parent.md', '--kind', 'Epic', '--discovery-parent']);
  assert.deepEqual(out, { result: 'created', key: '390', label: '#390', url: URL_390 });
  assert.deepEqual((await later()).parents.map((p) => p.key), ['390']);
  assert.deepEqual(repo.labels.map((l) => l.name), [MARK]);
  assert.match(repo.labels[0].description, /discovery parent/i);
  assert.deepEqual(issue(390).labels, [MARK]);
  assert.equal(issue(390).project?.kind, 'Epic');
});

test('the mark comes right after the create, before the Project add and the Kind', async (t) => {
  const { calls } = await lets(t, ['create', '--title', 'Epic: Plugin backlog', '--body-file', 'parent.md', '--kind', 'Epic', '--discovery-parent']);
  const created = indexOf(calls, 'issue', 'create');
  const marked = indexOf(calls, 'issue', 'edit', '390', '--add-label', MARK);
  const added = indexOf(calls, 'project', 'item-add');
  const kind = indexOf(calls, 'project', 'item-edit');
  assert.ok(created >= 0 && created < marked && marked < added && added < kind, JSON.stringify(calls));
});

test('an empty epic becomes its own parent: edit with --body-file and --discovery-parent writes the body and the mark', async (t) => {
  const state = repoState([repoIssue(263, 'Epic: Returns', { body: 'old', project: { kind: 'Epic' } })], { labels: [CHOSEN] });
  const { out, issue } = await lets(t, ['edit', '263', '--body-file', 'parent.md', '--discovery-parent'], { state });
  assert.equal(out.result, 'edited');
  assert.equal(issue(263).body, PARENT);
  assert.deepEqual(issue(263).labels, [MARK]);
});

test('the mark alone is enough for edit, and changes no title, body or field', async (t) => {
  const before = repoIssue(52, 'Epic: Plugins', { body: 'kept', project: { kind: 'Epic', priority: 'Should' } });
  const state = repoState([structuredClone(before)]);
  const { out, calls, issue } = await lets(t, ['edit', '52', '--discovery-parent'], { state });
  assert.deepEqual(out, { result: 'edited', key: '52', label: '#52', url: 'https://github.com/acme/app/issues/52' });
  assert.deepEqual(issue(52), { ...before, labels: [MARK] });
  assert.equal(indexOf(calls, 'project', 'item-add'), -1);
});

test('an issue marked already gets no write', async (t) => {
  const state = repoState([repoIssue(300, 'Epic: Search', { labels: [MARK] })], { labels: [CHOSEN] });
  const { out, calls, issue } = await lets(t, ['edit', '300', '--discovery-parent'], { state });
  assert.equal(out.result, 'edited');
  assert.deepEqual(issue(300).labels, [MARK]);
  assert.deepEqual(writes(calls), []);
  assert.equal(indexOf(calls, 'api', `repos/acme/app/labels/${MARK}`), -1);
});

test('a repository label that exists keeps its color and description, and is not created again', async (t) => {
  const state = repoState([repoIssue(301, 'Epic: Search')], { labels: [CHOSEN] });
  const { out, calls, repo, issue } = await lets(t, ['edit', '301', '--discovery-parent'], { state });
  assert.equal(out.result, 'edited');
  assert.deepEqual(issue(301).labels, [MARK]);
  assert.deepEqual(repo.labels, [CHOSEN]);
  assert.equal(indexOf(calls, 'label', 'create'), -1);
});

test('a label another run created first: the create fails because it exists, and the label is still added', async (t) => {
  const state = repoState([repoIssue(301, 'Epic: Search')], { racingLabels: [CHOSEN] });
  const { out, calls, repo, issue } = await lets(t, ['edit', '301', '--discovery-parent'], { state });
  assert.equal(out.result, 'edited');
  assert.ok(indexOf(calls, 'label', 'create') >= 0);
  assert.deepEqual(repo.labels, [CHOSEN]);
  assert.deepEqual(issue(301).labels, [MARK]);
});

test('the label is created without --force', async (t) => {
  const state = repoState([repoIssue(301, 'Epic: Search')]);
  const { calls } = await lets(t, ['edit', '301', '--discovery-parent'], { state });
  const create = calls[indexOf(calls, 'label', 'create')];
  assert.ok(create !== undefined && !create.includes('--force'), JSON.stringify(create));
});

test('a create that finds its issue does not mark it', async (t) => {
  const state = repoState([repoIssue(250, 'Epic: Returns')]);
  const { out, calls, issue, later } = await lets(t, ['create', '--title', 'Epic: Returns', '--body-file', 'parent.md', '--kind', 'Epic', '--discovery-parent'], { state });
  assert.deepEqual(out, { result: 'found', key: '250', label: '#250', url: 'https://github.com/acme/app/issues/250' });
  assert.deepEqual((await later()).parents, []);
  assert.deepEqual(issue(250).labels, []);
  assert.equal(indexOf(calls, 'issue', 'edit', '250', '--add-label'), -1);
  assert.equal(issue(250).project?.kind, 'Epic');
});

test('a parent turned into one story keeps the mark', async (t) => {
  const state = repoState([repoIssue(300, 'Epic: Search', { labels: [MARK], project: { kind: 'Epic' } })], { labels: [CHOSEN] });
  const { out, issue } = await lets(t, ['edit', '300', '--title', 'one-story — the whole run', '--body-file', 'parent.md', '--kind', 'Story', '--priority', 'Should', '--size', 'M', '--status', 'Todo'], { state });
  assert.equal(out.result, 'edited');
  assert.deepEqual(issue(300).labels, [MARK]);
  assert.equal(issue(300).project?.kind, 'Story');
});

test('a label add that fails is write: discovery-parent, with the key, and no later write', async (t) => {
  const rows = [{ args: ['issue', 'edit', '390', '--add-label'], prefix: true, ...fail('GraphQL: Resource not accessible by integration (addLabelsToLabelable)') }];
  const { out, calls, issue } = await lets(t, ['create', '--title', 'Epic: Plugin backlog', '--body-file', 'parent.md', '--kind', 'Epic', '--discovery-parent'], { rows });
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'discovery-parent');
  assert.match(out.message, /Resource not accessible by integration/);
  assert.equal(out.key, '390');
  assert.equal(indexOf(calls, 'project', 'item-add'), -1);
  assert.equal(indexOf(calls, 'project', 'item-edit'), -1);
  assert.equal(issue(390).project, null);
});

test('a label read that fails other than with HTTP 404 is write: discovery-parent, and creates no label', async (t) => {
  const rows = [{ args: ['api', `repos/acme/app/labels/${MARK}`], ...fail('gh: Server Error (HTTP 502)') }];
  const state = repoState([repoIssue(301, 'Epic: Search')]);
  const { out, calls, repo } = await lets(t, ['edit', '301', '--discovery-parent'], { state, rows });
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'discovery-parent');
  assert.match(out.message, /HTTP 502/);
  assert.equal(indexOf(calls, 'label', 'create'), -1);
  assert.deepEqual(repo.labels, []);
});
