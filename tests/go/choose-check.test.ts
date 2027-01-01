// lets go choose-check, run as a program in the temporary repository of
// records-repo.ts, with a stand-in gh that keeps one pull request. The last
// tests read the section's reader and writer as the module that both
// commands share.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { CHECKS, type Choice, recordedChoice, withChoice } from '../../lets/src/go/checks.ts';
import { PULL_REQUEST_GH, type PullRequestState } from './pull-request-gh.ts';
import { ARCHIVE, CHANGE, changeState, NAME, printed, type Repo, repo } from './records-repo.ts';
import { git, type LetsResult, runLets, sharedState, type StandIn, type StandInRow, standIn, tempDir } from '../support/lets.ts';

const HEADING = '## Check choices';
const REASON = 'task-list: the plan holds only a ledger and a task list.';

interface World {
  r: Repo;
  /** The short hash of HEAD. */
  head: string;
  gh: StandIn;
  /** The pull request's body, as the last call left it. */
  body(): string;
  /** Runs `lets go choose-check <args>`. */
  choose(...args: string[]): Promise<LetsResult>;
}

/**
 * A repository on the flow `flow`, with a ready plan, and pull request #167
 * of the branch `branch` with the body `text`, which may depend on HEAD's
 * short hash, as `pr` changes it, or none when `pr` is null. `rows` answer gh before the pull request does.
 */
function world(t: TestContext, text: string | ((head: string) => string), { branch = NAME, flow = 'lets-standard', pr = {} as Partial<PullRequestState> | null, rows = [] as StandInRow[] } = {}): World {
  const r = repo(t, []);
  r.commit('chore: config', { 'openspec/config.yaml': `schema: ${flow}\n` }, '2026-11-02');
  assert.equal(git(r.root, 'branch', 'main').code, 0);
  const head = r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
  const state = pr === null ? null : { branch, number: 167, body: typeof text === 'string' ? text : text(head), state: 'OPEN', isDraft: false, baseRefName: 'main', ...pr };
  const shared = sharedState(join(tempDir(t), 'shared'), { pr: state });
  const gh = standIn(r.bin, 'gh', [...rows, { args: ['pr'], prefix: true, answer: { module: PULL_REQUEST_GH, name: 'answer' } }], { shared });
  return { r, head, gh, body: () => shared.read().pr.body, choose: (...args) => r.lets('go', 'choose-check', ...args) };
}

const flags = (check: string, choice: string, reason: string) => ['--check', check, '--choice', choice, '--reason', reason];

/** The object a run printed. Asserts exit 0, an empty stderr and exactly one line on stdout. */
function chosen(result: LetsResult): Record<string, string> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]*\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

/** The lines of `text` that are not blank, whatever its line ends. */
const filled = (text: string) => text.split(/\r?\n/).filter((line) => line.trim() !== '');

/** The lines of the Check choices section that are not blank. Asserts that `text` holds one such section. */
function section(text: string): string[] {
  const lines = filled(text);
  assert.equal(lines.filter((line) => line === HEADING).length, 1, text);
  const rest = lines.slice(lines.indexOf(HEADING) + 1);
  const next = rest.findIndex((line) => line.startsWith('## '));
  return rest.slice(0, next === -1 ? undefined : next);
}

const edits = (gh: StandIn) => gh.calls().filter((args) => args[1] === 'edit');

describe('the recorded choice', () => {
  test('the first choice: the section comes after the text of the body, with one line', async (t) => {
    const w = world(t, 'Closes #149\n');
    chosen(await w.choose(NAME, ...flags('plan-review', 'omit', REASON)));
    assert.ok(w.body().startsWith('Closes #149\n'), w.body());
    assert.deepEqual(filled(w.body()), ['Closes #149', HEADING, `- **Plan review:** omitted, chosen at ${w.head}. ${REASON}`]);
  });

  test('an empty body gets the section alone', async (t) => {
    const w = world(t, '');
    chosen(await w.choose(NAME, ...flags('code-review', 'run', 'code: a module changed.')));
    assert.deepEqual(filled(w.body()), [HEADING, `- **Code review:** run, chosen at ${w.head}. code: a module changed.`]);
  });

  test('the second review: the line of the first stays as it is, and the plan review comes first in either order', async (t) => {
    const plan = '- **Plan review:** run, chosen at 2bbc7d0. requirement: the change adds a requirement.';
    const code = '- **Code review:** omitted, chosen at 2bbc7d0. dependencies: only versions changed.';
    const after = world(t, `Closes #149\n\n${HEADING}\n\n${plan}\n`);
    chosen(await after.choose(NAME, ...flags('code-review', 'run', 'code: a module changed.')));
    assert.deepEqual(section(after.body()), [plan, `- **Code review:** run, chosen at ${after.head}. code: a module changed.`]);

    const before = world(t, `Closes #149\n\n${HEADING}\n\n${code}\n`);
    chosen(await before.choose(NAME, ...flags('plan-review', 'omit', REASON)));
    assert.deepEqual(section(before.body()), [`- **Plan review:** omitted, chosen at ${before.head}. ${REASON}`, code]);
  });

  test('a new choice for the same review replaces its line', async (t) => {
    const reason = 'I ignored requirement: the edit of design.md only corrects a path.';
    const w = world(t, `${HEADING}\n\n- **Plan review:** run, chosen at 2bbc7d0. requirement: the change adds a requirement.\n`);
    chosen(await w.choose(NAME, ...flags('plan-review', 'omit', reason)));
    assert.deepEqual(section(w.body()), [`- **Plan review:** omitted, chosen at ${w.head}. ${reason}`]);
  });

  test('lets go records reads the choice that the command recorded', async (t) => {
    const w = world(t, 'Closes #149\n');
    const line = chosen(await w.choose(NAME, ...flags('plan-review', 'omit', REASON)));
    const records = printed(await w.r.records());
    const entry = (records.checks as Record<string, { choice: unknown }>)['plan-review'];
    assert.deepEqual(entry.choice, { choice: 'omit', commit: line.commit, reason: line.reason });
    assert.equal((records.done as Record<string, boolean>)['review-plan'], true);
  });

  test('the reason is recorded without the spaces around it, and every other character as it is', async (t) => {
    const reason = "code: `@types/node` isn't $& or $1, and \\n is two characters. See #149.";
    const w = world(t, `${HEADING}\n\n- **Code review:** run, chosen at 2bbc7d0. code.\n`);
    const line = chosen(await w.choose(NAME, ...flags('code-review', 'omit', `  ${reason} `)));
    assert.equal(line.reason, reason);
    assert.deepEqual(section(w.body()), [`- **Code review:** omitted, chosen at ${w.head}. ${reason}`]);
  });
});

describe('what the command leaves as it was', () => {
  const PLAN = '## Plan review\n\nReviewed: 7d16565\n\n- **Verdict:** APPROVE\n- **Rebuttals:**\n  1. None.\n\n';
  const CODE = '## Code review\n\nReviewed: main 1a2b3c4..9c0ffee\n\n1. REFUTED. `x` $& y.\n\n\nTrailing text  ';

  for (const [name, end] of [['a line feed', '\n'], ['a carriage return and a line feed', '\r\n']]) {
    test(`a section between two others, where lines end with ${name}: only the section changes`, async (t) => {
      const before = PLAN.replaceAll('\n', end);
      const after = CODE.replaceAll('\n', end);
      const w = world(t, `${before}${HEADING}${end}${end}- **Plan review:** run, chosen at 2bbc7d0. requirement: a reason.${end}${end}${after}`);
      chosen(await w.choose(NAME, ...flags('plan-review', 'omit', REASON)));
      const text = w.body();
      assert.ok(text.startsWith(before + HEADING), JSON.stringify(text));
      assert.ok(text.endsWith(`\n${after}`), JSON.stringify(text));
      assert.deepEqual(section(text), [`- **Plan review:** omitted, chosen at ${w.head}. ${REASON}`]);
    });

    test(`a body with no section, where lines end with ${name}: its text stays in front of the new section`, async (t) => {
      const old = CODE.replaceAll('\n', end);
      const w = world(t, old);
      chosen(await w.choose(NAME, ...flags('code-review', 'run', 'code: a module changed.')));
      assert.ok(w.body().startsWith(old), JSON.stringify(w.body()));
      assert.deepEqual(section(w.body()), [`- **Code review:** run, chosen at ${w.head}. code: a module changed.`]);
      assert.deepEqual(filled(w.body().slice(old.length)), [HEADING, ...section(w.body())]);
    });
  }

  for (const [name, end] of [['a line feed', '\n'], ['a carriage return and a line feed', '\r\n']]) {
    test(`other lines in the section stay, where lines end with ${name}`, async (t) => {
      const plan = '- **Plan review:** run, chosen at 2bbc7d0. requirement: a reason.';
      const note = ['', 'A note by a person.', '', '### More', '', 'Closes #12', ''].join(end);
      const second = world(t, [HEADING, '', plan, note].join(end));
      chosen(await second.choose(NAME, ...flags('code-review', 'omit', 'dependencies: a reason.')));
      assert.equal(second.body(), [HEADING, '', plan, `- **Code review:** omitted, chosen at ${second.head}. dependencies: a reason.`, note].join(end));

      const replaced = world(t, [HEADING, '', plan, note, '## Notes', ''].join(end));
      chosen(await replaced.choose(NAME, ...flags('plan-review', 'omit', REASON)));
      assert.ok(replaced.body().includes(note), JSON.stringify(replaced.body()));
      assert.ok(!replaced.body().includes(plan), replaced.body());

      const none = world(t, [HEADING, note].join(end));
      chosen(await none.choose(NAME, ...flags('plan-review', 'omit', REASON)));
      assert.equal(none.body(), [HEADING, '', `- **Plan review:** omitted, chosen at ${none.head}. ${REASON}`, note].join(end));
    });
  }

  test('the repository stays as it was, and gh changes only the body, just after it was read', async (t) => {
    const w = world(t, 'Closes #149\n');
    const head = git(w.r.root, 'rev-parse', 'HEAD').stdout;
    chosen(await w.choose(NAME, ...flags('plan-review', 'run', 'requirement: a reason.')));
    assert.equal(git(w.r.root, 'status', '--porcelain').stdout, '');
    assert.equal(git(w.r.root, 'rev-parse', 'HEAD').stdout, head);
    const calls = w.gh.calls();
    assert.deepEqual(calls.at(-2)?.slice(0, 3), ['pr', 'view', NAME]);
    assert.deepEqual(calls.at(-1), ['pr', 'edit', '167', '--body-file', '-']);
    assert.equal(edits(w.gh).length, 1);
    assert.ok(calls.slice(0, -1).every((args) => args[0] === 'pr' && args[1] === 'view'), JSON.stringify(calls));
  });
});

describe('the printed line', () => {
  test('an omitted code review: the five keys in order, and print without Markdown', async (t) => {
    const reason = 'dependencies: only package.json and the lock file changed.';
    const w = world(t, '', { branch: 'bump-yaml' });
    const result = await w.choose('bump-yaml', ...flags('code-review', 'omit', reason));
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stdout, `{"check":"code-review","choice":"omit","commit":"${w.head}","reason":"${reason}","print":"Code review: omitted, chosen at ${w.head}. ${reason}"}\n`);
  });

  test('a plan review that runs: print names it', async (t) => {
    const w = world(t, '');
    const line = chosen(await w.choose(NAME, ...flags('plan-review', 'run', 'requirement: a reason.')));
    assert.equal(line.print, `Plan review: run, chosen at ${w.head}. requirement: a reason.`);
  });
});

/** Asserts exit `code`, an empty stdout, one stderr line that holds each of `named`, and a pull request that no edit changed. */
function refused(w: World, result: LetsResult, code: number, ...named: string[]): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^[^\n]+\n$/, 'one line on stderr');
  for (const text of named) assert.ok(result.stderr.includes(text), `${text} in ${result.stderr}`);
  assert.deepEqual(edits(w.gh), []);
}

describe('a choice that cannot hold', () => {
  test('a missing or bad name or value exits 2, and names it', async (t) => {
    const w = world(t, 'Closes #149\n');
    for (const name of ['../x', 'Bump-yaml', '--all']) {
      refused(w, await w.choose(...flags('plan-review', 'omit', REASON), '--', name), 2, 'lets go: ', name);
    }
    refused(w, await w.choose(NAME, ...flags('plan', 'omit', REASON)), 2, 'lets go: ', '--check', 'plan');
    refused(w, await w.choose(NAME, ...flags('code-review', 'skip', REASON)), 2, 'lets go: ', '--choice', 'skip');
    for (const reason of ['', ' ', 'two\nlines', 'two\rlines']) {
      refused(w, await w.choose(NAME, ...flags('plan-review', 'omit', reason)), 2, 'lets go: ', '--reason');
    }
    refused(w, await w.choose(...flags('plan-review', 'omit', REASON)), 2, 'name');
    for (const flag of ['--check', '--choice', '--reason']) {
      const args = flags('plan-review', 'omit', REASON);
      args.splice(args.indexOf(flag), 2);
      refused(w, await w.choose(NAME, ...args), 2, flag);
    }
    assert.equal(w.body(), 'Closes #149\n');
  });

  test('a flow other than lets-standard has no review to choose: it exits 2 and names openspec/config.yaml', async (t) => {
    for (const choice of ['run', 'omit']) {
      const w = world(t, 'Closes #149\n', { flow: 'lets-minimal' });
      refused(w, await w.choose(NAME, ...flags('code-review', choice, REASON)), 2, 'lets go: ', 'openspec/config.yaml');
    }
  });

  test('a branch with no pull request exits 2, and says that it has no open one', async (t) => {
    const w = world(t, '', { pr: null });
    refused(w, await w.choose(NAME, ...flags('plan-review', 'run', REASON)), 2, 'lets go: ', NAME, 'no open pull request');
  });

  for (const state of ['MERGED', 'CLOSED']) {
    test(`a pull request that is ${state} exits 2`, async (t) => {
      const w = world(t, 'Closes #149\n', { pr: { state } });
      refused(w, await w.choose(NAME, ...flags('plan-review', 'run', REASON)), 2, 'lets go: ', NAME);
    });
  }

  /** A body whose Plan review section gives `verdict` for `sha`, with one required change and no fix. */
  const reviewed = (sha: string, verdict: string) => `## Plan review\n\nReviewed: ${sha}\n\n- **Verdict:** ${verdict}\n- **Required changes:**\n  1. design.md\n- **Rebuttals:**\n`;

  test('a plan review that is not finished cannot be omitted, also when git finds no reviewed commit', async (t) => {
    for (const sha of [(head: string) => head, () => '0000000']) {
      const revise = world(t, (head) => reviewed(sha(head), 'REVISE'));
      refused(revise, await revise.choose(NAME, ...flags('plan-review', 'omit', REASON)), 2, 'lets go: ', 'REVISE');
      assert.equal(revise.body(), reviewed(sha(revise.head), 'REVISE'));
      const unfixed = world(t, (head) => reviewed(sha(head), 'APPROVE_WITH_CHANGES'));
      refused(unfixed, await unfixed.choose(NAME, ...flags('plan-review', 'omit', REASON)), 2, 'lets go: ');
    }
  });

  test('a plan review that is not finished can run again, and does not stop a choice for the code review', async (t) => {
    const w = world(t, reviewed('0000000', 'REVISE'));
    chosen(await w.choose(NAME, ...flags('plan-review', 'run', 'requirement: a reason.')));
    chosen(await w.choose(NAME, ...flags('code-review', 'omit', 'dependencies: a reason.')));
    assert.equal(section(w.body()).length, 2);
  });

  test('a failed read or write exits 4, and names the command and its error', async (t) => {
    const broken = (verb: string): StandInRow => ({ args: ['pr', verb], prefix: true, stderr: 'HTTP 502\n', code: 1 });
    for (const verb of ['view', 'edit']) {
      const w = world(t, 'Closes #149\n', { rows: [broken(verb)] });
      const result = await w.choose(NAME, ...flags('plan-review', 'omit', REASON));
      assert.equal(result.code, 4, result.output);
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /^lets go: [^\n]*HTTP 502[^\n]*\n$/);
      assert.ok(result.stderr.includes(`gh pr ${verb}`), result.stderr);
      assert.equal(edits(w.gh).length, verb === 'edit' ? 1 : 0);
      assert.equal(w.body(), 'Closes #149\n');
    }
  });
});

describe('from a ready plan to an archived change', () => {
  type Entry = { planning: string[]; other: string[]; choice: { choice: string; commit: string } | null; due: boolean };
  type Output = { done: Record<string, boolean>; checks: Record<string, Entry> | null; disagreements: unknown[] };

  test('each choice stands until the change touches more, and after the archive and its exact revert', async (t) => {
    const w = world(t, 'Closes #149\n');
    const read = async () => printed(await w.r.records()) as unknown as Output;
    const entry = async (check: string) => (await read()).checks![check];

    assert.equal((await entry('plan-review')).due, true);
    chosen(await w.choose(NAME, ...flags('plan-review', 'omit', REASON)));
    const omitted = await read();
    assert.equal(omitted.done['review-plan'], true);
    assert.equal(omitted.checks!['plan-review'].due, false);

    w.r.commit('docs: the design', { [`${CHANGE}/design.md`]: 'd\n' }, '2026-11-04');
    const edited = await read();
    assert.equal(edited.done['review-plan'], false);
    assert.equal(edited.checks!['plan-review'].due, true);
    const plan = chosen(await w.choose(NAME, ...flags('plan-review', 'omit', 'I ignored requirement: the design only names a path.')));

    w.r.commit('chore: bump', { 'package.json': '{}\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    w.r.state([changeState('all_done')]);
    assert.equal((await entry('plan-review')).choice?.commit, plan.commit);
    assert.equal((await entry('code-review')).due, true);
    const code = chosen(await w.choose(NAME, ...flags('code-review', 'omit', 'dependencies: only package.json changed.')));

    w.r.move('chore: archive the change', CHANGE, ARCHIVE, '2026-11-06');
    const archived = await read();
    assert.deepEqual(archived.disagreements, []);
    assert.ok(Object.values(archived.done).every(Boolean), JSON.stringify(archived.done));

    assert.equal(git(w.r.root, 'revert', '--no-edit', 'HEAD').code, 0);
    const reopened = await read();
    assert.deepEqual(reopened.disagreements, []);
    assert.equal(reopened.done['review-plan'], true);
    assert.equal(reopened.checks!['plan-review'].choice?.commit, plan.commit);
    assert.equal(reopened.checks!['code-review'].choice?.commit, code.commit);
  });
});

describe('the help', () => {
  test('lets go choose-check --help names the flags that the command takes, the keys it prints, the line it writes and the exit codes', async (t) => {
    const w = world(t, '');
    const args = flags('plan-review', 'omit', REASON);
    const line = chosen(await w.choose(NAME, ...args));
    const group = await runLets(['go', '--help'], { cwd: w.r.root });
    assert.match(group.stdout, /^\s+choose-check\b/m);
    const help = await runLets(['go', 'choose-check', '--help'], { cwd: w.r.root });
    assert.equal(help.code, 0, help.output);
    const names = [...args.filter((arg) => arg.startsWith('--')), ...Object.keys(line), 'plan-review', 'code-review', 'run', 'omit', 'Check choices', '- **Plan review:** ', '- **Code review:** ', 'chosen at'];
    for (const name of names) assert.ok(help.stdout.includes(name), `${name} in ${help.stdout}`);
    for (const code of ['0', '2', '4']) assert.match(help.stdout, new RegExp(`^ {2}${code} {2}`, 'm'), `exit code ${code}`);
  });
});

describe('the section\'s reader and writer', () => {
  const bodies: Record<string, string> = {
    'no section': 'Closes #149\n',
    'no text': '',
    'no last line end': 'Closes #149',
    'an empty section': `Closes #149\n\n${HEADING}\n`,
    'an empty section before another': `${HEADING}\n## Code review\n\nx\n`,
    'both lines': `${HEADING}\n\n- **Plan review:** run, chosen at 2bbc7d0. a.\n- **Code review:** omitted, chosen at 7d16565. b.\n\n## Notes\n\nx\n`,
    'two lines for one review': `${HEADING}\n\n- **Code review:** run, chosen at 2bbc7d0. a.\n- **Code review:** omitted, chosen at 7d16565. b.\n`,
    'the same line in another section': `## Notes\n\n- **Plan review:** run, chosen at 2bbc7d0. a.\n`,
  };
  const some: Choice[] = [
    { choice: 'run', commit: '9c0ffee', reason: 'requirement: a reason, chosen at 2bbc7d0. Twice.' },
    { choice: 'omit', commit: '9c0ffee9c0ffee9c0ffee9c0ffee9c0ffee9c0ff', reason: '$& ## Check choices `x`' },
  ];
  for (const [name, lf] of Object.entries(bodies)) {
    test(`what the writer writes, the reader reads, and the other review stays: a body with ${name}`, () => {
      for (const text of [lf, lf.replaceAll('\n', '\r\n')]) {
        for (const check of CHECKS) {
          const other = CHECKS.find((one) => one !== check)!;
          for (const choice of some) {
            const written = withChoice(text, check, choice);
            assert.deepEqual(recordedChoice(written, check), choice);
            assert.deepEqual(recordedChoice(written, other), recordedChoice(text, other));
          }
        }
      }
    });
  }
});
