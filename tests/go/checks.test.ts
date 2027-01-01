// The checks key of lets go records, and what a recorded choice, and an
// archive commit with its exact revert, change in the line's other keys. Run
// as a program in the temporary repository of records-repo.ts.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { wrapGit } from './git-repo.ts';
import { ARCHIVE, CHANGE, changeState, NAME, noPr, pr, printed, type Repo, repo } from './records-repo.ts';
import { git, type LetsResult } from '../support/lets.ts';

const CONFIG = 'openspec/config.yaml';
const OWN = `${CHANGE}/.openspec.yaml`;
const BRAINSTORM = `${CHANGE}/brainstorm.md`;
const DESIGN = `${CHANGE}/design.md`;
const TASKS = `${CHANGE}/tasks.md`;
const RECORDS = 'lets/src/go/records.ts';
const OPEN_TASKS = '- [ ] 1.1 a\n- [ ] 1.2 b\n';
const TICKED_TASKS = '- [x] 1.1 a\n- [ ] 1.2 b\n';
// A hash that names no commit of any repository here.
const UNKNOWN = '0000000';

/** Runs git in the repository, asserts exit 0, and returns its stdout, trimmed. */
function g(r: Repo, ...args: string[]): string {
  const result = git(r.root, ...args);
  assert.equal(result.code, 0, `git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
}

/** The short hash of `rev`, as the records print it. */
const short = (r: Repo, rev = 'HEAD') => g(r, 'log', '-1', '--format=%h', rev);

/**
 * A repository on the flow `flow`, whose branch `main` stays at the commit
 * `start`, and whose change, on the schema `own`, was planned in the one
 * commit `plan` after it, which adds `files` too. The change state is `state`.
 */
function planned(t: TestContext, { flow = 'lets-standard', own = 'lets-standard', state = 'ready', files = {} as Record<string, string> } = {}): { r: Repo; start: string; plan: string } {
  const r = repo(t, [noPr()]);
  const start = r.commit('chore: config', { [CONFIG]: `schema: ${flow}\n`, [RECORDS]: 'r\n' }, '2026-11-02');
  g(r, 'branch', 'main');
  const plan = r.commit('docs: plan', { [OWN]: `schema: ${own}\n`, [BRAINSTORM]: 'b\n', [DESIGN]: 'd\n', [TASKS]: OPEN_TASKS, ...files }, '2026-11-03');
  r.state([changeState(state)]);
  return { r, start, plan };
}

/** The files that the commit of `planned` adds, sorted. */
const PLAN_FILES = [OWN, BRAINSTORM, DESIGN, TASKS];

/** A pull request body of `sections`, each a list of lines, one blank line apart. */
const body = (...sections: string[][]) => ['Closes #149', ...sections.map((lines) => lines.join('\n'))].join('\n\n') + '\n';
const planReview = (sha: string, verdict: string, ...lines: string[]) => ['## Plan review', '', `Reviewed: ${sha}`, '', `- **Verdict:** ${verdict}`, ...lines];
const codeReview = (head: string, ...lines: string[]) => ['## Code review', '', `Reviewed: main 1a2b3c4..${head}`, '', ...lines];
const choices = (...lines: string[]) => ['## Check choices', '', ...lines];
const planChoice = (what: 'run' | 'omitted', sha: string, reason = 'requirement: a reason.') => `- **Plan review:** ${what}, chosen at ${sha}. ${reason}`;
const codeChoice = (what: 'run' | 'omitted', sha: string, reason = 'code: a reason.') => `- **Code review:** ${what}, chosen at ${sha}. ${reason}`;
/** The lists of a plan review after its verdict. */
const lists = (required: string[], rebuttals: string[]) => [
  '- **Required changes:**', ...required.map((text, i) => `  ${i + 1}. ${text}`),
  '- **Rebuttals:**', ...rebuttals.map((text, i) => `  ${i + 1}. ${text}`),
];

interface Entry {
  covered: string | null;
  since: string;
  planning: string[];
  other: string[];
  choice: { choice: string; commit: string; reason: string } | null;
  due: boolean;
}

interface Found {
  records: Record<string, unknown>;
  plan: Entry;
  code: Entry;
  /** What `done` says of review plan. */
  reviewPlan: boolean;
}

/** Runs `lets go records`, and returns its checks. Asserts what holds of each entry, whatever the change touched. */
async function checks(r: Repo): Promise<Found> {
  const records = printed(await r.records());
  const found = records.checks as Record<string, Entry> | null | undefined;
  assert.ok(found, `checks is an object: ${JSON.stringify(found)}`);
  assert.deepEqual(Object.keys(found), ['plan-review', 'code-review']);
  for (const [name, entry] of Object.entries(found)) {
    assert.deepEqual(Object.keys(entry), ['covered', 'since', 'planning', 'other', 'choice', 'due'], name);
    if (entry.covered !== null) assert.equal(entry.since, entry.covered, `${name}: since is covered`);
    if (entry.choice !== null) {
      assert.deepEqual(Object.keys(entry.choice), ['choice', 'commit', 'reason'], name);
      assert.equal(entry.due, false, `${name}: no choice is due while one stands`);
    }
    for (const list of [entry.planning, entry.other]) assert.deepEqual(list, [...new Set(list)].sort(), `${name}: each path once, sorted`);
  }
  return { records, plan: found['plan-review'], code: found['code-review'], reviewPlan: (records.done as Record<string, boolean>)['review-plan'] };
}

/** The `line` of review plan's entry in the steps key. */
const reviewPlanLine = (records: Record<string, unknown>) =>
  (records.steps as { step: string; line: string | null }[]).find((entry) => entry.step === 'review-plan')?.line;

/** Asserts exit 4, an empty stdout and one stderr line that starts `lets go: ` and matches each of `patterns`. */
function readFailed(result: LetsResult, ...patterns: RegExp[]): void {
  assert.equal(result.code, 4, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^lets go: [^\n]*\n$/);
  for (const pattern of patterns) assert.match(result.stderr, pattern);
}

describe('what the change touched', () => {
  test('a ready plan that no review saw: both entries count from the start of the branch, and both choices are due', async (t) => {
    const r = repo(t, []);
    const start = r.commit('chore: config', { [CONFIG]: 'schema: lets-standard\n' }, '2026-11-02');
    g(r, 'branch', 'main');
    r.commit('docs: brainstorm', { [BRAINSTORM]: 'b\n' }, '2026-11-03');
    r.commit('docs: tasks', { [TASKS]: OPEN_TASKS }, '2026-11-03');
    r.answer([pr(167, 'Closes #149\n')]);
    const { records } = await checks(r);
    const entry = `{"covered":null,"since":"${start}","planning":["${BRAINSTORM}","${TASKS}"],"other":[],"choice":null,"due":true}`;
    assert.equal(JSON.stringify(records.checks), `{"plan-review":${entry},"code-review":${entry}}`);
  });

  test('a build that edits the design: the edit is in planning, the code in other, and the ticked tasks.md in neither', async (t) => {
    const { r, start, plan } = planned(t);
    r.commit('feat: a', { [RECORDS]: 'r2\n', [TASKS]: TICKED_TASKS }, '2026-11-04');
    r.commit('docs: the design', { [DESIGN]: 'd2\n' }, '2026-11-05');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    const found = await checks(r);
    assert.deepEqual(found.plan, { covered: plan, since: plan, planning: [DESIGN], other: [RECORDS], choice: null, due: true });
    assert.deepEqual(found.code, { covered: null, since: start, planning: PLAN_FILES.filter((path) => path !== TASKS), other: [RECORDS], choice: null, due: true });
    assert.equal(found.reviewPlan, false);
  });

  test('code and a tick after an approved plan: the plan review still covers the plan, and no choice is due for it', async (t) => {
    const { r, plan } = planned(t);
    r.commit('feat: a', { [RECORDS]: 'r2\n', [TASKS]: TICKED_TASKS }, '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    const found = await checks(r);
    assert.deepEqual(found.plan, { covered: plan, since: plan, planning: [], other: [RECORDS], choice: null, due: false });
    assert.equal(found.reviewPlan, true);
  });

  test('before any tick, an edit of tasks.md is in planning', async (t) => {
    const { r, plan } = planned(t);
    r.commit('docs: one more task', { [TASKS]: `${OPEN_TASKS}- [ ] 1.3 c\n` }, '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    const { plan: entry } = await checks(r);
    assert.deepEqual(entry.planning, [TASKS]);
    assert.equal(entry.due, true);
  });

  test('a path is listed once when several commits touch it, and also when the last one takes it away again', async (t) => {
    const { r, plan } = planned(t);
    r.commit('feat: a', { [RECORDS]: 'r2\n', 'lets/src/draft.ts': 'x\n' }, '2026-11-04');
    r.commit('feat: b', { [RECORDS]: 'r3\n', 'README.md': 'app 2\n' }, '2026-11-04');
    g(r, 'rm', '--quiet', 'lets/src/draft.ts');
    r.commit('feat: c', {}, '2026-11-05');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    assert.deepEqual((await checks(r)).plan.other, ['README.md', 'lets/src/draft.ts', RECORDS]);
  });

  test('a plan file that a commit moves is listed by its old and its new path', async (t) => {
    const { r, plan } = planned(t);
    r.move('docs: move the design', DESIGN, 'docs/design.md', '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    const { plan: entry } = await checks(r);
    assert.deepEqual(entry.planning, [DESIGN]);
    assert.deepEqual(entry.other, ['docs/design.md']);
    assert.equal(entry.due, true);
  });

  test('a plan file with a non-ASCII name is listed by its name, unquoted', async (t) => {
    const { r, plan } = planned(t);
    r.commit('docs: a spec', { [`${CHANGE}/specs/café/spec.md`]: 's\n' }, '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    const { plan: entry } = await checks(r);
    assert.deepEqual(entry.planning, [`${CHANGE}/specs/café/spec.md`]);
    assert.deepEqual(entry.other, []);
  });

  test('a full hash in the section of each review gives the short hash', async (t) => {
    const { r, plan } = planned(t);
    const full = g(r, 'rev-parse', 'HEAD');
    r.answer([pr(167, body(planReview(full, 'APPROVE'), codeReview(full)))]);
    const found = await checks(r);
    for (const entry of [found.plan, found.code]) {
      assert.equal(entry.covered, plan);
      assert.equal(entry.since, plan);
    }
  });

  test('a fix that a code review asked for is in neither list', async (t) => {
    const { r, plan } = planned(t);
    const fix = r.commit('fix: read the section', { [RECORDS]: 'r2\n', [DESIGN]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, body(codeReview(plan, `1. CONFIRMED. Fixed in ${fix}: records.ts reads the section.`)))]);
    const { code } = await checks(r);
    assert.deepEqual(code, { covered: plan, since: plan, planning: [], other: [], choice: null, due: false });
  });

  test('a fix that a plan review asked for is in no list of either review', async (t) => {
    const { r, plan } = planned(t);
    const adr = 'docs/decisions/ADR-099-a-decision.md';
    const fix = r.commit('docs: record the decision', { [adr]: 'x\n' }, '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE_WITH_CHANGES', ...lists(['record the decision'], [`Fixed in ${fix}: finding 1`]))))]);
    const found = await checks(r);
    assert.deepEqual(found.plan, { covered: plan, since: plan, planning: [], other: [], choice: null, due: false });
    assert.deepEqual(found.code.planning, PLAN_FILES);
  });

  test('the code review covers the commit of the first Reviewed line in its form', async (t) => {
    const { r, plan } = planned(t);
    const later = r.commit('feat: a', { [RECORDS]: 'r2\n' }, '2026-11-04');
    r.answer([pr(167, body(['## Code review', '', 'Reviewed: pending', `Reviewed: main 1a2b3c4..${plan}`, `Reviewed: main 1a2b3c4..${later}`]))]);
    const { code } = await checks(r);
    assert.equal(code.covered, plan);
    assert.deepEqual(code.other, [RECORDS]);
  });

  test('a code review covers nothing when its head is no hash, names no commit, or is not an ancestor of HEAD', async (t) => {
    const { r, start } = planned(t);
    g(r, 'checkout', '--quiet', '-b', 'old');
    const rebased = r.commit('feat: as it was', { 'old.ts': 'x\n' }, '2026-11-04');
    g(r, 'checkout', '--quiet', NAME);
    for (const head of ['HEAD', 'ABCDEF1', UNKNOWN, rebased]) {
      r.answer([pr(167, body(codeReview(head)))]);
      const { code } = await checks(r);
      assert.equal(code.covered, null, head);
      assert.equal(code.since, start, head);
      assert.equal(code.due, true, head);
    }
  });
});

describe('the base branch', () => {
  test('the base is origin/<base>, then the local branch, at their merge base with HEAD, and nothing is fetched', async (t) => {
    const r = repo(t, []);
    const first = short(r);
    g(r, 'branch', 'main');
    const start = r.commit('chore: config', { [CONFIG]: 'schema: lets-standard\n' }, '2026-11-02');
    // origin/main went on after the branch started.
    g(r, 'checkout', '--quiet', '-b', 'upstream');
    r.commit('feat: elsewhere', { 'elsewhere.ts': 'x\n' }, '2026-11-03');
    g(r, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    g(r, 'checkout', '--quiet', NAME);
    r.commit('docs: tasks', { [TASKS]: OPEN_TASKS }, '2026-11-03');
    r.answer([pr(167, 'Closes #149\n')]);
    const wrapped = wrapGit(r.bin);
    const remote = await checks(r);
    for (const entry of [remote.plan, remote.code]) {
      assert.equal(entry.since, start);
      assert.deepEqual(entry.other, []);
    }
    g(r, 'update-ref', '-d', 'refs/remotes/origin/main');
    const local = await checks(r);
    for (const entry of [local.plan, local.code]) {
      assert.equal(entry.since, first);
      assert.deepEqual(entry.other, [CONFIG]);
    }
    assert.ok(wrapped.calls().length > 0, 'the command ran the wrapped git');
    assert.deepEqual(wrapped.calls().filter((args) => args.includes('fetch')), []);
  });

  test('a stacked change counts from the branch it stacks on, and lists no path of that branch', async (t) => {
    const r = repo(t, []);
    r.commit('chore: config', { [CONFIG]: 'schema: lets-standard\n' }, '2026-11-02');
    g(r, 'branch', 'main');
    const blocker = r.commit('feat: a limit', { 'lets/src/limit.ts': 'x\n', 'docs/decisions/ADR-098-a-limit.md': 'x\n' }, '2026-11-03');
    g(r, 'update-ref', 'refs/remotes/origin/delegate-limit', 'HEAD');
    r.commit('docs: tasks', { [TASKS]: OPEN_TASKS }, '2026-11-04');
    r.answer([pr(167, 'Closes #149\n', NAME, { baseRefName: 'delegate-limit' })]);
    const found = await checks(r);
    for (const entry of [found.plan, found.code]) {
      assert.equal(entry.since, blocker);
      assert.deepEqual(entry.planning, [TASKS]);
      assert.deepEqual(entry.other, []);
    }
  });

  test('no base branch fails and names it, but only when a review has no covered commit to count from', async (t) => {
    const { r, plan } = planned(t);
    const gone = { baseRefName: 'gone-base' };
    r.answer([pr(167, body(planReview(plan, 'APPROVE')), NAME, gone)]);
    readFailed(await r.records(), /gone-base/);
    r.answer([pr(167, body(planReview(plan, 'APPROVE'), codeReview(plan)), NAME, gone)]);
    const found = await checks(r);
    assert.equal(found.plan.since, plan);
    assert.equal(found.code.since, plan);
  });

  test('a base branch that shares no commit with HEAD fails, names it and says that there is no merge base', async (t) => {
    const { r } = planned(t);
    // A commit with no parent, so origin/main has a history of its own.
    g(r, 'update-ref', 'refs/remotes/origin/main', g(r, 'commit-tree', g(r, 'write-tree'), '-m', 'another root'));
    r.answer([pr(167, 'Closes #149\n')]);
    readFailed(await r.records(), /\bmain\b/, /merge base/);
  });
});

describe('when checks is null', () => {
  // The base branch does not exist: a command that writes null needs none.
  const gone = { baseRefName: 'gone-base' };
  const open = pr(167, 'Closes #149\n', NAME, gone);
  const cases: [string, (t: TestContext) => Repo][] = [
    ['on the minimal flow', (t) => {
      const { r } = planned(t, { flow: 'lets-minimal', own: 'lets-minimal' });
      r.answer([open]);
      return r;
    }],
    ['for a plan in progress', (t) => {
      const { r } = planned(t, { state: 'blocked' });
      r.answer([open]);
      return r;
    }],
    ['with no pull request', (t) => planned(t).r],
    ...['MERGED', 'CLOSED'].map((state): [string, (t: TestContext) => Repo] => [`for a pull request that is ${state}`, (t) => {
      const { r } = planned(t);
      r.answer([pr(167, 'Closes #149\n', NAME, { ...gone, state })]);
      return r;
    }]),
    ['for an archived change', (t) => {
      const { r } = planned(t);
      r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
      r.answer([open]);
      return r;
    }],
    ['with no change folder', (t) => {
      const r = repo(t, [open]);
      r.commit('chore: config', { [CONFIG]: 'schema: lets-standard\n' }, '2026-11-02');
      return r;
    }],
  ];
  for (const [when, make] of cases) {
    test(`checks is null ${when}`, async (t) => {
      assert.equal(printed(await make(t).records()).checks, null);
    });
  }
});

describe('a recorded choice', () => {
  test('a choice that stands holds the choice, the commit and the reason as written, and none is due', async (t) => {
    const { r, plan } = planned(t);
    const full = g(r, 'rev-parse', 'HEAD');
    r.answer([pr(167, body(choices(planChoice('run', plan, 'requirement: the change adds a requirement to go-records.'), codeChoice('omitted', full, 'dependencies: only `@types/node` changed.'))))]);
    const found = await checks(r);
    assert.equal(JSON.stringify(found.plan.choice), `{"choice":"run","commit":"${plan}","reason":"requirement: the change adds a requirement to go-records."}`);
    assert.equal(JSON.stringify(found.code.choice), `{"choice":"omit","commit":"${full}","reason":"dependencies: only \`@types/node\` changed."}`);
    assert.equal(found.plan.due, false);
    assert.equal(found.code.due, false);
    assert.equal(found.reviewPlan, false, 'a chosen review has not run yet');
  });

  test('code after an omitted code review ends the choice, and another one is due', async (t) => {
    const { r, plan } = planned(t);
    r.commit('feat: a', { [RECORDS]: 'r2\n' }, '2026-11-04');
    r.answer([pr(167, body(choices(codeChoice('omitted', plan))))]);
    const { code } = await checks(r);
    assert.equal(code.choice, null);
    assert.equal(code.due, true);
  });

  test('a decision record after a chosen code review ends the choice: that review covers it too', async (t) => {
    const { r, plan } = planned(t);
    r.commit('docs: a decision', { 'docs/decisions/ADR-066-a-new-decision.md': 'x\n' }, '2026-11-04');
    r.answer([pr(167, body(choices(planChoice('run', plan), codeChoice('run', plan))))]);
    const found = await checks(r);
    assert.equal(found.code.choice, null);
    assert.equal(found.plan.choice, null);
  });

  test('an edit of the change folder ends the choice of the plan review, and not that of the code review', async (t) => {
    const { r, plan } = planned(t);
    r.commit('docs: the design', { [DESIGN]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, body(choices(planChoice('omitted', plan), codeChoice('omitted', plan))))]);
    const found = await checks(r);
    assert.equal(found.plan.choice, null);
    assert.equal(found.plan.due, true);
    assert.equal(found.code.choice?.choice, 'omit');
  });

  test('code and a tick after an omitted plan review end no choice: review plan stays done', async (t) => {
    const { r, plan } = planned(t);
    r.commit('feat: a', { [RECORDS]: 'r2\n', [TASKS]: TICKED_TASKS }, '2026-11-04');
    r.commit('feat: b', { [RECORDS]: 'r3\n', [TASKS]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
    r.answer([pr(167, body(choices(planChoice('omitted', plan))))]);
    const found = await checks(r);
    assert.equal(found.plan.choice?.choice, 'omit');
    assert.equal(found.reviewPlan, true);
  });

  test('a fix that a review asked for ends no choice', async (t) => {
    const { r, plan } = planned(t);
    const fix = r.commit('fix: read the section', { [RECORDS]: 'r2\n', [DESIGN]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, body(codeReview(plan, `1. CONFIRMED. Fixed in ${fix}: records.ts reads the section.`), choices(planChoice('omitted', plan), codeChoice('run', plan))))]);
    const found = await checks(r);
    assert.equal(found.plan.choice?.choice, 'omit');
    assert.equal(found.code.choice?.choice, 'run');
  });

  test('a line in another form records no choice, and the first line in the form counts', async (t) => {
    const { r, plan } = planned(t);
    const others = [
      `- **Code review:** omitted, chosen at \`${plan}\`. dependencies.`,
      `- **Code review:** omit, chosen at ${plan}. dependencies.`,
      `Code review: omitted, chosen at ${plan}. dependencies.`,
      `1. **Code review:** omitted, chosen at ${plan}. dependencies.`,
      '- **Code review:** omitted, chosen at abc. dependencies.',
      '- **Code review:** omitted, chosen at ABCDEF1. dependencies.',
      `- **Code review:** omitted, chosen at ${plan}.`,
      `- **Code review:** omitted, chosen at ${plan}. `,
    ];
    for (const line of others) {
      r.answer([pr(167, body(choices(line)))]);
      assert.equal((await checks(r)).code.choice, null, line);
    }
    r.answer([pr(167, body(choices(...others, codeChoice('run', plan), codeChoice('omitted', plan))))]);
    assert.equal((await checks(r)).code.choice?.choice, 'run');
  });

  test('only the Check choices section records a choice', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(['## Notes', '', planChoice('omitted', plan)], choices('Nothing yet.'), ['## More', '', codeChoice('omitted', plan)]))]);
    const found = await checks(r);
    assert.equal(found.plan.choice, null);
    assert.equal(found.code.choice, null);
  });

  test('line ends from a web form: the values hold no carriage return', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(choices(planChoice('run', plan, 'requirement: the change adds a requirement.')), codeReview(plan)).replaceAll('\n', '\r\n'))]);
    const found = await checks(r);
    assert.deepEqual(found.plan.choice, { choice: 'run', commit: plan, reason: 'requirement: the change adds a requirement.' });
    assert.equal(found.code.covered, plan);
  });

  test('a choice made for a commit that git does not find, or that is not an ancestor of HEAD, does not stand', async (t) => {
    const { r } = planned(t);
    g(r, 'checkout', '--quiet', '-b', 'old');
    const rebased = r.commit('feat: as it was', {}, '2026-11-04', undefined, { empty: true });
    g(r, 'checkout', '--quiet', NAME);
    for (const sha of [UNKNOWN, rebased]) {
      r.answer([pr(167, body(choices(planChoice('omitted', sha), codeChoice('omitted', sha))))]);
      const found = await checks(r);
      assert.equal(found.plan.choice, null, sha);
      assert.equal(found.code.choice, null, sha);
      assert.equal(found.reviewPlan, false, sha);
    }
  });
});

describe('a plan review that is not finished', () => {
  // Each gives the lines of the Plan review section for a repository whose
  // later commit `fix` changes the design and code.
  const cases: [string, (plan: string, fix: string) => string[]][] = [
    ['a REVISE verdict', (plan) => planReview(plan, 'REVISE')],
    ['a REVISE verdict for a commit that git does not find', () => planReview(UNKNOWN, 'REVISE')],
    ['a verdict that approves nothing', (plan) => planReview(plan, 'LGTM')],
    ['a required change with no fix', (plan) => planReview(plan, 'APPROVE_WITH_CHANGES', ...lists(['design.md decision 2'], ['Rebutted: no.']))],
    ['a required change with no fix, for a commit that git does not find', () => planReview(UNKNOWN, 'APPROVE_WITH_CHANGES', ...lists(['design.md decision 2'], []))],
    ['a fix that also changes code', (plan, fix) => planReview(plan, 'APPROVE_WITH_CHANGES', ...lists(['design.md decision 2'], [`Fixed in ${fix}: design.md decision 2`]))],
  ];
  for (const [name, section] of cases) {
    test(`${name}: no choice is due, omitted does not stand, and review plan is not done`, async (t) => {
      const { r, plan } = planned(t);
      const fix = r.commit('docs: fix the design', { [DESIGN]: 'd2\n', [RECORDS]: 'r2\n' }, '2026-11-04');
      const review = section(plan, fix);
      for (const lines of [[], [planChoice('omitted', fix), codeChoice('omitted', fix)]]) {
        r.answer([pr(167, body(review, choices(...lines)))]);
        const found = await checks(r);
        assert.equal(found.plan.covered, review[2] === `Reviewed: ${plan}` ? plan : null);
        assert.equal(found.plan.choice, null);
        assert.equal(found.plan.due, false);
        assert.equal(found.reviewPlan, false);
        // The plan review decides nothing for the code review.
        assert.equal(found.code.choice?.choice, lines.length === 0 ? undefined : 'omit');
      }
      r.answer([pr(167, body(review, choices(planChoice('run', fix))))]);
      const running = await checks(r);
      assert.equal(running.plan.choice?.choice, 'run');
      assert.equal(running.reviewPlan, false);
    });
  }

  test('an approved plan whose commit git does not find is finished: a choice is due, and omitted stands', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(UNKNOWN, 'APPROVE')))]);
    const before = await checks(r);
    assert.equal(before.plan.covered, null);
    assert.equal(before.plan.due, true);
    assert.equal(before.reviewPlan, false);
    r.answer([pr(167, body(planReview(UNKNOWN, 'APPROVE'), choices(planChoice('omitted', plan))))]);
    const after = await checks(r);
    assert.equal(after.plan.choice?.choice, 'omit');
    assert.equal(after.reviewPlan, true);
  });
});

describe('when a choice is due', () => {
  test('none is due for a code review that still covers the change, also after an edit of the change folder', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(codeReview(plan)))]);
    assert.deepEqual((await checks(r)).code, { covered: plan, since: plan, planning: [], other: [], choice: null, due: false });
    r.commit('docs: the design', { [DESIGN]: 'd2\n' }, '2026-11-04');
    assert.deepEqual((await checks(r)).code, { covered: plan, since: plan, planning: [DESIGN], other: [], choice: null, due: false });
    r.commit('feat: a', { [RECORDS]: 'r2\n' }, '2026-11-05');
    assert.deepEqual((await checks(r)).code, { covered: plan, since: plan, planning: [DESIGN], other: [RECORDS], choice: null, due: true });
  });

  test('a plan edit after an approved review ends the choice that the review followed, and another one is due', async (t) => {
    const { r, plan: chosen } = planned(t);
    const sha = r.commit('docs: the design', { [DESIGN]: 'd2\n' }, '2026-11-04');
    r.commit('docs: the design again', { [DESIGN]: 'd3\n' }, '2026-11-05');
    r.answer([pr(167, body(planReview(sha, 'APPROVE'), choices(planChoice('run', chosen))))]);
    const { plan } = await checks(r);
    assert.equal(plan.covered, sha);
    assert.equal(plan.choice, null);
    assert.equal(plan.due, true);
  });
});

/** Commits the archive of the change, with its delta spec merged, as lets-review-build does. */
function archive(r: Repo): string {
  mkdirSync(join(r.root, 'openspec/changes/archive'), { recursive: true });
  g(r, 'mv', CHANGE, ARCHIVE);
  return r.commit('chore: archive the change', { 'openspec/specs/go-records/spec.md': 'merged\n' }, '2026-11-06');
}

/** Commits the revert of HEAD with `git revert`, or, with `files`, a revert that also writes them. */
function revert(r: Repo, files?: Record<string, string>): string {
  if (files === undefined) {
    g(r, 'revert', '--no-edit', 'HEAD');
    return short(r);
  }
  g(r, 'revert', '--no-commit', 'HEAD');
  return r.commit('Revert "chore: archive the change"', files, '2026-11-07');
}

describe('an archive commit and its exact revert', () => {
  test('a reopened change keeps both reviews: neither list holds a path, and no choice is due', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(plan, 'APPROVE'), codeReview(plan)))]);
    archive(r);
    revert(r);
    const found = await checks(r);
    for (const entry of [found.plan, found.code]) assert.deepEqual(entry, { covered: plan, since: plan, planning: [], other: [], choice: null, due: false });
    assert.equal(found.reviewPlan, true);
  });

  test('a reopened change keeps the choices made before the archive', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(choices(planChoice('omitted', plan), codeChoice('omitted', plan))))]);
    archive(r);
    revert(r);
    const found = await checks(r);
    assert.equal(found.plan.choice?.commit, plan);
    assert.equal(found.code.choice?.commit, plan);
    assert.equal(found.reviewPlan, true);
  });

  for (const path of [DESIGN, `${CHANGE}/specs/café/spec.md`]) {
    test(`a revert that also changes ${path} is not exact: the plan needs another review`, async (t) => {
      const { r, plan } = planned(t, { files: { [path]: 'old\n' } });
      r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
      archive(r);
      revert(r, { [path]: 'new\n' });
      const found = await checks(r);
      assert.equal(found.reviewPlan, false);
      assert.ok(found.plan.planning.includes(path), JSON.stringify(found.plan.planning));
      assert.equal(found.plan.due, true);
    });
  }

  test('a revert that also changes code is exact for the plan only', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(plan, 'APPROVE'), codeReview(plan), choices(codeChoice('run', plan))))]);
    archive(r);
    revert(r, { [RECORDS]: 'r2\n' });
    const found = await checks(r);
    assert.equal(found.reviewPlan, true);
    assert.deepEqual(found.plan.planning, []);
    assert.equal(found.plan.due, false);
    assert.ok(found.code.other.includes(RECORDS), JSON.stringify(found.code.other));
    assert.equal(found.code.choice, null);
    assert.equal(found.code.due, true);
  });

  test('a change reopened twice keeps its plan review', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    for (let round = 0; round < 2; round++) {
      archive(r);
      revert(r);
    }
    const found = await checks(r);
    assert.equal(found.reviewPlan, true);
    assert.deepEqual(found.plan.planning, []);
    assert.deepEqual(found.plan.other, []);
  });

  test('a commit that undoes the archive is its exact revert, whatever its message says', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    r.move('chore: put it away', CHANGE, ARCHIVE, '2026-11-06');
    r.move('docs: work on it again', ARCHIVE, CHANGE, '2026-11-07');
    const found = await checks(r);
    assert.equal(found.reviewPlan, true);
    assert.deepEqual(found.plan.planning, []);
  });

  test('a plan review that saw the archive commit still covers the plan after the exact revert', async (t) => {
    const { r } = planned(t);
    const sha = archive(r);
    revert(r);
    r.answer([pr(167, body(planReview(sha, 'APPROVE')))]);
    const found = await checks(r);
    assert.deepEqual(found.plan.planning, []);
    assert.equal(found.reviewPlan, true);
  });

  test('a plan edit after the exact revert counts alone', async (t) => {
    const { r, plan } = planned(t);
    r.answer([pr(167, body(planReview(plan, 'APPROVE')))]);
    archive(r);
    revert(r);
    r.commit('docs: the design', { [DESIGN]: 'd2\n' }, '2026-11-08');
    const found = await checks(r);
    assert.equal(found.reviewPlan, false);
    assert.deepEqual(found.plan.planning, [DESIGN]);
  });

  const commitOf = (records: Record<string, unknown>, step: string) => (records[step] as { commit: string } | null)?.commit;
  const CONTRACTS = ['feat: the shared contracts', '', 'Lets-Step: build-contracts'].join('\n');
  const TESTS = ['test: add the failing tests', '', 'Lets-Step: test'].join('\n');

  test('a reopened change keeps its contracts record and its test record', async (t) => {
    const { r } = planned(t);
    const contracts = r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-11-04');
    const tests = r.commit(TESTS, { 'tests/a.test.ts': 't\n' }, '2026-11-05');
    archive(r);
    revert(r);
    const records = printed(await r.records());
    assert.equal(commitOf(records, 'build-contracts'), contracts);
    assert.equal(commitOf(records, 'test'), tests);
  });

  test('a reopened bug with no contracts round keeps its test record', async (t) => {
    const { r } = planned(t, { files: { [OWN]: 'schema: lets-standard\nissue_kind: Bug\n' } });
    const tests = r.commit(TESTS, { 'tests/a.test.ts': 't\n' }, '2026-11-05');
    archive(r);
    revert(r);
    assert.equal(commitOf(printed(await r.records()), 'test'), tests);
  });
});

describe('review plan on the standard flow', () => {
  test('a lets-minimal change with no review and no choice: review plan is not done, and a choice is due', async (t) => {
    const { r } = planned(t, { own: 'lets-minimal' });
    r.answer([pr(167, 'Closes #149\n')]);
    const found = await checks(r);
    assert.equal(found.reviewPlan, false);
    assert.equal(reviewPlanLine(found.records), null);
    assert.equal(found.plan.due, true);
  });

  for (const own of ['lets-standard', 'lets-minimal']) {
    test(`a plan review that lets-go omitted for a ${own} change: done, with its own line and no disagreement, until the plan changes`, async (t) => {
      const { r, plan } = planned(t, { own });
      r.answer([pr(167, body(choices(planChoice('omitted', plan, 'task-list: the plan holds only a ledger and a task list.'))))]);
      const found = await checks(r);
      assert.equal(found.reviewPlan, true);
      assert.equal(found.records['review-plan'], null);
      assert.deepEqual(found.records.disagreements, []);
      assert.equal(reviewPlanLine(found.records), `Skipped review plan: omitted at ${plan}, as the Check choices of pull request #167 say.`);
      r.commit('docs: a delta spec', { [`${CHANGE}/specs/go-records/spec.md`]: 's\n' }, '2026-11-04');
      const later = await checks(r);
      assert.equal(later.reviewPlan, false);
      assert.equal(later.plan.choice, null);
    });
  }

  test('a second plan review that lets-go omitted: the line names the choice, not the earlier review', async (t) => {
    const { r, plan } = planned(t);
    const edit = r.commit('docs: a path in the design', { [DESIGN]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, body(planReview(plan, 'APPROVE'), choices(planChoice('omitted', edit))))]);
    const { records } = await checks(r);
    assert.notEqual(records['review-plan'], null);
    assert.equal(reviewPlanLine(records), `Skipped review plan: omitted at ${edit}, as the Check choices of pull request #167 say.`);
  });

  test('a reviewed lets-minimal change: the line names its plan review, before and after the archive', async (t) => {
    const { r, plan } = planned(t, { own: 'lets-minimal' });
    r.answer([pr(167, body(planReview(plan, 'APPROVE'), codeReview(plan)))]);
    const line = `Skipped review plan: the Plan review in pull request #167 says APPROVE for ${plan}, committed 2026-11-03.`;
    const found = await checks(r);
    assert.equal(found.reviewPlan, true);
    assert.equal(reviewPlanLine(found.records), line);
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    assert.equal(reviewPlanLine(printed(await r.records())), line);
  });
});

describe('an archived change with an omitted review', () => {
  /** An archived change on the schema `own`, in a repository on the standard flow. */
  function archived(t: TestContext, own: string): Repo {
    const { r } = planned(t, { own });
    r.commit('feat: a', { [RECORDS]: 'r2\n', [TASKS]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    return r;
  }
  // The choice counts whatever commit it names, so these name one that git does not find.
  const SHA = '7d16565';

  test('an omitted code review is not missing, and a chosen one is', async (t) => {
    const r = archived(t, 'lets-minimal');
    const omitted = body(choices(codeChoice('omitted', SHA, 'dependencies: only package.json and the lock file changed.')));
    r.answer([pr(167, omitted)]);
    assert.deepEqual(printed(await r.records()).disagreements, []);
    r.answer([pr(167, omitted, NAME, { isDraft: true })]);
    assert.deepEqual(printed(await r.records()).disagreements, [{ row: 'archive-not-ready', found: 'isDraft: true' }]);
    r.answer([pr(167, body(choices(codeChoice('run', SHA))))]);
    assert.deepEqual(printed(await r.records()).disagreements, [{ row: 'archive-not-ready', found: 'no Code review section' }]);
  });

  test('an omitted plan review is not missing, and its line names the choice', async (t) => {
    const r = archived(t, 'lets-standard');
    r.answer([pr(167, body(codeReview('9c0ffee'), choices(planChoice('omitted', SHA, 'I ignored requirement: the delta spec only corrects a spelling.'))))]);
    const records = printed(await r.records());
    assert.deepEqual(records.disagreements, []);
    assert.equal(reviewPlanLine(records), `Skipped review plan: omitted at ${SHA}, as the Check choices of pull request #167 say.`);
    r.answer([pr(167, body(codeReview('9c0ffee'), choices(planChoice('run', SHA))))]);
    assert.deepEqual(printed(await r.records()).disagreements, [{ row: 'archive-without-plan-review', found: 'no Plan review section' }]);
  });
});
