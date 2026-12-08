// A fake backlog provider whose keys look like Jira's, such as PROJ-12. Its
// adapter keeps its items in memory, and records each method it takes, so a
// test can drive every lets backlog command through a backlog provider that
// is not GitHub.
//
//   const jira = fakeProvider({ items: [jiraItem('PROJ-12')] });
//   const t = backlogDeps([], { config: JIRA_CONFIG });
//   await run(['item', 'PROJ-12'], t.deps, { ...PROVIDERS, jira: jira.provider });
//   jira.calls()
import type { Adapter, Candidate, Claim, CreatePart, Item, ListedIssue } from '../../../../lets/src/backlog/adapter.ts';
import { BacklogError, WriteFailed } from '../../../../lets/src/backlog/adapter.ts';
import type { Provider } from '../../../../lets/src/backlog/providers.ts';

export const JIRA_CONFIG = 'version: 4\nbacklog:\n  provider: jira\n';
export const JIRA_KEY = /^[A-Z][A-Z0-9]*-[1-9][0-9]*$/;
export const LOGIN = 'octocat';

export const jiraItem = (key: string, extra: Partial<Item> = {}): Item => ({
  key, label: key, title: `${key.toLowerCase()} — outcome`, body: `body of ${key}`, url: `https://acme.atlassian.net/browse/${key}`, state: 'OPEN',
  kind: 'Story', priority: 'Must', size: 'S', status: 'Todo',
  assignees: [], blockedBy: [], parent: null, subIssues: [], reference: `Refs ${key}`, ...extra,
});

export const jiraCandidate = (key: string, created: string, extra: Partial<Candidate> = {}): Candidate => ({
  key, label: key, title: `${key.toLowerCase()} — outcome`, url: `https://acme.atlassian.net/browse/${key}`,
  kind: 'Story', priority: 'Must', size: 'S', status: 'Todo', free: true, mine: false, blockers: null, created, ...extra,
});

// The backlog the fake describes.
export const JIRA_BACKLOG = { title: 'PROJ board', url: 'https://acme.atlassian.net/jira/software/projects/PROJ/boards/1', issuesUrl: 'https://acme.atlassian.net/jira/software/projects/PROJ/issues' };

// items: the issues it holds, each on the backlog. failing: the adapter
// methods that throw WriteFailed with the message given, such as
// { setField: 'field not found' }; the call is still recorded. A created
// issue's key is PROJ-<n>, from PROJ-100 up. madeAtCreate: the parts its
// create makes itself when the issue asks for them, as Jira sets the issue
// type; by default it makes only the title and body.
export function fakeProvider({ items = [], candidates = [], failing = {}, madeAtCreate = [] }: { items?: Item[]; candidates?: Candidate[]; failing?: Partial<Record<keyof Adapter, string>>; madeAtCreate?: CreatePart[] } = {}) {
  const calls: [string, ...unknown[]][] = [];
  const byKey = new Map(items.map((item) => [item.key, structuredClone(item)]));
  const onBacklog = new Set(items.map((item) => item.key));
  let nextKey = 100;
  const fails = (method: keyof Adapter) => {
    if (failing[method] !== undefined) throw new WriteFailed(failing[method]);
  };
  const comments = new Map<string, Claim[]>();
  let nextId = 1;
  // The keys that carry the discovery-parent mark, and how each closed
  // issue was closed.
  const marked = new Set<string>();
  const closedAs = new Map<string, 'completed' | 'not-planned'>();
  const reasons = new Map<string, string>();
  const find = (key: string) => {
    const item = byKey.get(key);
    if (item === undefined) throw new BacklogError('not-found', `${key} does not exist`);
    return item;
  };
  const adapter: Adapter = {
    async listCandidates() { calls.push(['listCandidates']); return candidates; },
    async readItem(key) { calls.push(['readItem', key]); return structuredClone(find(key)); },
    async searchTitles(words) { calls.push(['searchTitles', words]); return [...byKey.values()].filter((i) => i.title.includes(words)).map(({ key, label, title }) => ({ key, label, title })); },
    async assignees(key) { calls.push(['assignees', key]); return [...find(key).assignees]; },
    async signedInLogin() { calls.push(['signedInLogin']); return LOGIN; },
    async claims(key) { calls.push(['claims', key]); find(key); return [...(comments.get(key) ?? [])]; },
    async postClaim(key, token) { calls.push(['postClaim', key]); comments.set(key, [...(comments.get(key) ?? []), { id: nextId++, login: LOGIN, token }]); },
    async deleteClaim(key, id) { calls.push(['deleteClaim', key, id]); comments.set(key, (comments.get(key) ?? []).filter((c) => c.id !== id)); },
    async assignSelf(key) { calls.push(['assignSelf', key]); const item = find(key); if (!item.assignees.includes(LOGIN)) item.assignees.push(LOGIN); },
    async unassignSelf(key) { calls.push(['unassignSelf', key]); const item = find(key); item.assignees = item.assignees.filter((a) => a !== LOGIN); },
    async setStatus(key, status) { calls.push(['setStatus', key, status]); find(key).status = status; },
    async complete(key) {
      calls.push(['complete', key]);
      const item = find(key);
      if (item.state === 'CLOSED') return;
      item.state = 'CLOSED';
      closedAs.set(key, 'completed');
    },
    async describe() { calls.push(['describe']); return JIRA_BACKLOG; },
    async findTitle(title) {
      calls.push(['findTitle', title]);
      return [...byKey.values()].filter((i) => i.title.includes(title)).map(({ key, label, title, url }) => ({ key, label, title, url }));
    },
    async createIssue(issue) {
      calls.push(['createIssue', issue]);
      fails('createIssue');
      const { title, body, fields, parent, blockedBy } = issue;
      const key = `PROJ-${nextKey++}`;
      const item = jiraItem(key, { title, body, kind: null, priority: null, size: null, status: null });
      byKey.set(key, item);
      const asked: CreatePart[] = [
        'add',
        ...(fields.Kind === undefined ? [] : ['kind' as const]),
        ...(fields.Priority === undefined ? [] : ['priority' as const]),
        ...(fields.Size === undefined ? [] : ['size' as const]),
        ...(parent === undefined ? [] : ['parent' as const]),
        ...(blockedBy.length === 0 ? [] : ['blocked-by' as const]),
      ];
      const set = asked.filter((part) => madeAtCreate.includes(part));
      if (set.includes('add')) onBacklog.add(key);
      if (set.includes('kind')) item.kind = fields.Kind!;
      if (set.includes('priority')) item.priority = fields.Priority!;
      if (set.includes('size')) item.size = fields.Size!;
      if (set.includes('parent')) {
        const { label, title: parentTitle, url, body: parentBody } = find(parent!);
        item.parent = { key: parent!, label, title: parentTitle, url, body: parentBody };
      }
      if (set.includes('blocked-by')) {
        for (const blocker of blockedBy) {
          const { label, title: blockerTitle, url, state } = find(blocker);
          item.blockedBy.push({ key: blocker, label, title: blockerTitle, url, state });
        }
      }
      return { key, label: key, url: item.url, set };
    },
    async editIssue(key, change) {
      calls.push(['editIssue', key, change]);
      fails('editIssue');
      Object.assign(find(key), change);
    },
    async addToBacklog(key) { calls.push(['addToBacklog', key]); fails('addToBacklog'); find(key); onBacklog.add(key); },
    async setField(key, field, value) {
      calls.push(['setField', key, field, value]);
      fails('setField');
      const item = find(key);
      if (field === 'Kind') item.kind = value;
      else if (field === 'Priority') item.priority = value;
      else item.size = value;
    },
    async setParent(key, parent) {
      calls.push(['setParent', key, parent]);
      fails('setParent');
      const { label, title, url, body } = find(parent);
      find(key).parent = { key: parent, label, title, url, body };
    },
    async addBlockers(key, keys) {
      calls.push(['addBlockers', key, keys]);
      fails('addBlockers');
      const item = find(key);
      for (const blocker of keys) {
        const { label, title, url, state } = find(blocker);
        item.blockedBy.push({ key: blocker, label, title, url, state });
      }
    },
    async listParents() {
      calls.push(['listParents']);
      return [...byKey.values()].filter((i) => i.state === 'OPEN' && marked.has(i.key)).map(({ key, label, title, url, body }) => ({ key, label, title, url, body }));
    },
    async listIssues() {
      calls.push(['listIssues']);
      return [...byKey.values()].map((i): ListedIssue => ({
        key: i.key, label: i.label, title: i.title, url: i.url, body: i.body, state: i.state,
        closedAs: i.state === 'OPEN' ? null : closedAs.get(i.key) ?? 'completed',
        assignees: [...i.assignees], parent: i.parent === null ? null : { key: i.parent.key, label: i.parent.label },
      }));
    },
    async markDiscoveryParent(key) { calls.push(['markDiscoveryParent', key]); fails('markDiscoveryParent'); find(key); marked.add(key); },
    async closeNotPlanned(key, reason) {
      calls.push(['closeNotPlanned', key, reason]);
      const item = find(key);
      if (item.state === 'CLOSED') return;
      fails('closeNotPlanned');
      item.state = 'CLOSED';
      closedAs.set(key, 'not-planned');
      reasons.set(key, reason);
    },
  };
  const provider: Provider = {
    description: 'a fake backlog provider with Jira-style keys',
    parseKey: (text) => (JIRA_KEY.test(text) ? { key: text, label: text } : null),
    // By the keys' characters' code points, so PROJ-10 comes before PROJ-9:
    // an order that a split of keys into runs of digits disagrees with.
    compareKeys: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
    settings: {},
    create: async () => { calls.push(['create']); return adapter; },
  };
  return {
    provider, calls: () => calls, item: (key: string) => byKey.get(key), onBacklog: (key: string) => onBacklog.has(key),
    marked: (key: string) => marked.has(key), reason: (key: string) => reasons.get(key),
  };
}
