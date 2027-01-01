// lets delegate step instructions, run as a program. The cli and
// subagent resolvers are chosen by a real lets config, and PATH holds only
// the stand-in codex, claude and agy a test writes, and git, so no real
// CLI on the developer's machine changes a result.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, type TestContext, test } from 'node:test';
import { agy, claude, codex, type EnvChanges, git, type LetsResult, runLets, tempDir } from '../support/lets.ts';

const CLI = 'version: 5\ndelegate: { resolvers: [cli] }\n';
const CLI_THEN_SUBAGENT = 'version: 5\ndelegate: { resolvers: [cli, subagent] }\n';
const LUNA = [{ slug: 'gpt-6-luna', visibility: 'list' }] as const;
// What a line holds when no selection applies to the role.
const NO_SELECTION = { selection: null, selectionSource: 'none' };

interface Setup {
  /** The text of the user's lets config. None when absent. */
  user?: string;
  /** The text of the repository's `.lets/config.yaml`. None when absent. */
  repo?: string;
  /** Run in a folder that is in no Git repository. */
  notInRepo?: boolean;
  /** Writes the stand-ins into the folder it is given. */
  standIns?: (dir: string) => void;
  /** Makes commits in the new repository, after `git init`. */
  history?: (cwd: string) => void;
  env?: EnvChanges;
  timeoutMs?: number;
}

interface Run {
  result: LetsResult;
  /** Where the user's lets config is, whether or not it exists. */
  userConfig: string;
  /** Where the repository's lets config is, whether or not it exists. */
  repoConfig: string;
}

// Runs lets delegate step instructions --for <intent> in a folder of its
// own, as setup says.
async function instructions(t: TestContext, intent: string, setup: Setup = {}): Promise<Run> {
  const home = tempDir(t);
  const userConfig = join(home, 'lets', 'config.yaml');
  if (setup.user !== undefined) {
    mkdirSync(dirname(userConfig));
    writeFileSync(userConfig, setup.user);
  }
  const cwd = tempDir(t);
  const env: EnvChanges = { XDG_CONFIG_HOME: home };
  if (setup.notInRepo) {
    // A temporary folder may sit inside some repository; git looks no higher.
    env.GIT_CEILING_DIRECTORIES = dirname(cwd);
  } else {
    git(cwd, 'init', '-q');
    setup.history?.(cwd);
  }
  const repoConfig = join(cwd, '.lets', 'config.yaml');
  if (setup.repo !== undefined) {
    mkdirSync(dirname(repoConfig));
    writeFileSync(repoConfig, setup.repo);
  }
  const standIns = tempDir(t);
  setup.standIns?.(standIns);
  const result = await runLets(['delegate', 'step', 'instructions', '--for', intent], {
    cwd, standIns, onlyStandIns: true, env: { ...env, ...setup.env }, timeoutMs: setup.timeoutMs,
  });
  return { result, userConfig, repoConfig };
}

// The one JSON line of a run that exited 0.
function line({ result }: Run): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  assert.match(result.stdout, /^[^\n]*\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

// A run that every resolver declined: exit 2, nothing on stdout, and a
// message that names file.
function declined({ result }: Run, file: string) {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /every resolver declined/);
  assert.ok(result.stderr.includes(file), result.stderr);
}

// Every family CLI on PATH, each listing nothing.
const everyCli = (dir: string) => ({ codex: codex(dir), claude: claude(dir), agy: agy(dir) });

test('reviewer instructions from cli print the intent, the resolver and its options as one JSON line', async (t) => {
  const run = await instructions(t, 'review-build', { user: CLI, standIns: (dir) => claude(dir) });
  assert.equal(run.result.stdout, '{"for":"review-build","resolver":"cli","options":["claude"],"selection":null,"selectionSource":"none"}\n');
  assert.equal(run.result.stderr, '');
});

test('step instructions from cli print the models codex lists', async (t) => {
  const run = await instructions(t, 'build', { user: CLI_THEN_SUBAGENT, standIns: (dir) => codex(dir, [...LUNA]) });
  assert.deepEqual(line(run), { for: 'build', resolver: 'cli', options: ['gpt/gpt-6-luna'], ...NO_SELECTION });
});

test('with no family CLI on PATH, cli declines and subagent answers next', async (t) => {
  for (const intent of ['review-build', 'build']) {
    const run = await instructions(t, intent, { user: CLI_THEN_SUBAGENT });
    assert.deepEqual(line(run), { for: intent, resolver: 'subagent', options: [], ...NO_SELECTION }, intent);
  }
});

test('when subagent comes first, it answers, and cli is never asked', async (t) => {
  let stand: ReturnType<typeof codex> | undefined;
  const run = await instructions(t, 'review-build', {
    user: 'version: 5\ndelegate: { resolvers: [subagent, cli] }\n',
    standIns: (dir) => { stand = codex(dir, [...LUNA]); },
  });
  assert.equal(line(run).resolver, 'subagent');
  assert.deepEqual(stand!.calls(), [], 'codex was not called');
});

test('subagent lists no models and runs no program, even with every family CLI on PATH', async (t) => {
  let clis: ReturnType<typeof everyCli> | undefined;
  const run = await instructions(t, 'review-build', {
    user: 'version: 5\ndelegate: { resolvers: [subagent] }\n',
    standIns: (dir) => { clis = everyCli(dir); },
  });
  assert.deepEqual(line(run), { for: 'review-build', resolver: 'subagent', options: [], ...NO_SELECTION });
  for (const [name, stand] of Object.entries(clis!)) assert.deepEqual(stand.calls(), [], name);
});

test('instructions run only the model listings, and start no session', async (t) => {
  for (const intent of ['review-build', 'review-plan', 'build', 'test']) {
    let clis: ReturnType<typeof everyCli> | undefined;
    const run = await instructions(t, intent, { user: CLI, standIns: (dir) => { clis = everyCli(dir); } });
    assert.equal(line(run).resolver, 'cli', intent);
    assert.deepEqual(clis!.codex.calls(), [['debug', 'models']], intent);
    assert.deepEqual(clis!.agy.calls(), [['models']], intent);
    assert.deepEqual(clis!.claude.calls(), [], intent);
  }
});

test('when every resolver in the user\'s lets config declines, it is exit 2, naming that file', async (t) => {
  const run = await instructions(t, 'review-build', { user: CLI });
  declined(run, run.userConfig);
});

test('when every resolver in the repository\'s lets config declines, it is exit 2, naming that file', async (t) => {
  const run = await instructions(t, 'build', { user: CLI_THEN_SUBAGENT, repo: CLI });
  declined(run, run.repoConfig);
});

test('an empty chain declines every delegation, and is exit 2, naming the config file', async (t) => {
  const run = await instructions(t, 'review-build', { user: 'version: 5\ndelegate: { resolvers: [] }\n', standIns: everyCli });
  declined(run, run.userConfig);
});

test('cli lists the families in the order gpt, claude, gemini', async (t) => {
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => { agy(dir, ['gemini-3.8-flash-high']); claude(dir); codex(dir, [...LUNA]); },
  });
  assert.deepEqual(line(run).options, ['gpt/gpt-6-luna', 'claude', 'gemini/gemini-3.8-flash']);
});

test('cli lists only the codex slugs whose visibility is list, in codex\'s order', async (t) => {
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => codex(dir, [{ slug: 'gpt-reserve', visibility: 'hide' }, { slug: 'gpt-6-luna', visibility: 'list' }, { slug: 'gpt-6.1-sol', visibility: 'list' }]),
  });
  assert.deepEqual(line(run).options, ['gpt/gpt-6-luna', 'gpt/gpt-6.1-sol']);
});

test('cli lists each gemini model once, without its effort, and no other maker\'s model', async (t) => {
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => agy(dir, ['gemini-3.8-flash-high', 'gemini-3.8-flash-low', 'claude-sonnet-4-6', 'gemini-3.8-pro-medium']),
  });
  assert.deepEqual(line(run).options, ['gemini/gemini-3.8-flash', 'gemini/gemini-3.8-pro']);
});

test('cli lists claude as its bare family, and runs no listing for it', async (t) => {
  let stand: ReturnType<typeof claude> | undefined;
  const run = await instructions(t, 'review-build', { user: CLI, standIns: (dir) => { stand = claude(dir); } });
  assert.deepEqual(line(run).options, ['claude']);
  assert.deepEqual(stand!.calls(), []);
});

test('cli answers inside another harness', async (t) => {
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => codex(dir, [...LUNA]),
    env: { T3CODE_HOME: join(tempDir(t), '.t3') },
  });
  const { resolver, options } = line(run);
  assert.deepEqual({ resolver, options }, { resolver: 'cli', options: ['gpt/gpt-6-luna'] });
});

test('a model listing runs without the session markers, and with the rest of the environment', async (t) => {
  let stand: ReturnType<typeof codex> | undefined;
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => { stand = codex(dir, [...LUNA], { logEnv: ['CLAUDECODE', 'LETS_TEST_KEPT'] }); },
    env: { CLAUDECODE: '1', LETS_TEST_KEPT: 'kept' },
  });
  assert.equal(line(run).resolver, 'cli');
  assert.deepEqual(stand!.envs(), [{ CLAUDECODE: undefined, LETS_TEST_KEPT: 'kept' }]);
});

// What each failure's warning says, after it names codex.
const FAILURE_TEXT = {
  'signed-out': /exit 1: not logged in/,
  unreadable: /JSON/,
  'cannot-start': /cannot run codex: /,
} as const;

test('a codex listing that fails lists the bare gpt family, with one warning that names codex', async (t) => {
  for (const failure of ['signed-out', 'unreadable', 'cannot-start'] as const) {
    for (const intent of ['review-build', 'build']) {
      const what = `${failure}, ${intent}`;
      const run = await instructions(t, intent, { user: CLI, standIns: (dir) => { codex(dir, failure); claude(dir); } });
      assert.deepEqual(line(run).options, ['gpt', 'claude'], what);
      const warnings = run.result.stderr.split('\n').filter((text) => text !== '');
      assert.equal(warnings.length, 1, `${what}: ${run.result.stderr}`);
      assert.match(warnings[0], /^lets delegate: .*codex/, what);
      assert.match(warnings[0], FAILURE_TEXT[failure], what);
      assert.ok(run.result.stderr.endsWith('\n'), what);
    }
  }
});

// Each listing has 20 seconds. One after the other, two hanging listings
// would take at least 40, so a run under 40 shows they ran at once, and a
// run of at least 19 shows lets waited out the limit rather than giving up
// at once. The
// run's own limit is above the 52 seconds two in a row could take with
// lets's 5-second kill grace, so a lets that ran them in turn fails the
// time check, not the run.
test('two listings that hang are both stopped at their limit, at the same time, and their families listed bare', async (t) => {
  let clis: { codex: ReturnType<typeof codex>; agy: ReturnType<typeof agy> } | undefined;
  const started = performance.now();
  const run = await instructions(t, 'review-build', {
    user: CLI,
    standIns: (dir) => { clis = { codex: codex(dir, 'hangs'), agy: agy(dir, 'hangs') }; },
    timeoutMs: 60_000,
  });
  const elapsed = performance.now() - started;
  assert.ok(elapsed >= 19_000 && elapsed < 40_000, `the run took ${elapsed} ms`);
  assert.deepEqual(line(run).options, ['gpt', 'gemini']);
  const warnings = run.result.stderr.split('\n').filter((text) => text !== '');
  assert.equal(warnings.length, 2, run.result.stderr);
  for (const warning of warnings) assert.match(warning, /^lets delegate: .*no answer in 20 s/);
  assert.equal(warnings.filter((text) => /\bcodex\b/.test(text)).length, 1, run.result.stderr);
  assert.equal(warnings.filter((text) => /\bagy\b/.test(text)).length, 1, run.result.stderr);
  assert.deepEqual(clis!.codex.calls(), [['debug', 'models']]);
  assert.deepEqual(clis!.agy.calls(), [['models']]);
});

const indent = (body: string) => body.replace(/^(?=.)/gm, '  ');
// A lets config with body under delegate, indented for it. With no chain,
// subagent answers, which runs no program.
const delegate = (body: string) => `version: 5\ndelegate:\n${indent(body)}`;
// A lets config with body under team, with no chain.
const team = (body: string) => `version: 5\nteam:\n${indent(body)}`;
// The same, with body under team.roles.
const roles = (body: string) => team(`roles:\n${indent(body)}`);
// config with cli as its chain, so a test can see that no listing ran.
const withCli = (config: string) => `${config}delegate: { resolvers: [cli] }\n`;
// The selection and the source a line holds.
const selected = (run: Run) => {
  const { selection, selectionSource } = line(run);
  return [selection, selectionSource];
};

test('the selection of the role comes from the user\'s lets config, with the source role', async (t) => {
  const run = await instructions(t, 'review-build', { user: roles('review-build:\n  selection: Use the strongest gpt model.\n') });
  assert.equal(run.result.stdout, '{"for":"review-build","resolver":"subagent","options":[],"selection":"Use the strongest gpt model.","selectionSource":"role"}\n');
});

test('the plan reviewer\'s selection comes from team.roles.review-plan, and the review plan step\'s own from team.roles.plan', async (t) => {
  const user = roles('plan:\n  selection: Prefer claude.\nreview-plan:\n  selection: Prefer gpt.\n');
  const reviewer = line(await instructions(t, 'review-plan', { user }));
  assert.deepEqual([reviewer.for, reviewer.selection], ['review-plan', 'Prefer gpt.']);
  const step = line(await instructions(t, 'plan', { user }));
  assert.deepEqual([step.for, step.selection], ['plan', 'Prefer claude.']);
});

test('the review build step\'s own session takes the selection of build, not of review-build', async (t) => {
  const user = roles('build:\n  selection: Prefer claude.\nreview-build:\n  selection: Prefer gpt.\n');
  const step = line(await instructions(t, 'build', { user }));
  assert.deepEqual([step.for, step.selection], ['build', 'Prefer claude.']);
});

test('a selection for another role, or for the step a reviewer reviews, is null with the source none', async (t) => {
  const otherRole = await instructions(t, 'review-plan', { user: roles('review-build:\n  selection: Use gpt.\n') });
  assert.deepEqual(selected(otherRole), [null, 'none']);
  const theStep = await instructions(t, 'review-build', { user: roles('build:\n  selection: Use gpt.\n') });
  assert.deepEqual(selected(theStep), [null, 'none']);
});

test('the plan step\'s selection does not reach the plan reviewer', async (t) => {
  const run = await instructions(t, 'review-plan', { user: roles('plan:\n  selection: Prefer claude.\n') });
  assert.deepEqual(selected(run), [null, 'none']);
});

test('the text of the role replaces the default, and lets never joins them', async (t) => {
  const run = await instructions(t, 'build', { user: team('default:\n  selection: Never use gemini.\nroles:\n  build:\n    selection: Prefer claude.\n') });
  assert.deepEqual(selected(run), ['Prefer claude.', 'role']);
  assert.ok(!run.result.stdout.includes('Never use gemini.'), run.result.stdout);
});

test('a role with no selection of its own takes the default, with the source default', async (t) => {
  const run = await instructions(t, 'story', { user: team('default:\n  selection: Never use gemini.\n') });
  assert.deepEqual(selected(run), ['Never use gemini.', 'default']);
});

test('the instructions of the role, or of the default, are left out', async (t) => {
  for (const user of [roles('build:\n  instructions: Keep each function short.\n'), team('default:\n  instructions: Keep each function short.\n')]) {
    const run = await instructions(t, 'build', { user });
    assert.deepEqual(line(run), { for: 'build', resolver: 'subagent', options: [], ...NO_SELECTION }, user);
    assert.ok(!run.result.output.includes('Keep each function short.'), run.result.output);
  }
});

test('a multi-line block keeps its lines', async (t) => {
  const run = await instructions(t, 'review-build', { user: roles('review-build:\n  selection: |\n    Prefer claude.\n    Never gemini.\n') });
  assert.equal(line(run).selection, 'Prefer claude.\nNever gemini.\n');
});

test('a step\'s selection comes from its own role, and the story intent\'s from team.roles.story', async (t) => {
  const both = roles('story:\n  selection: Prefer claude.\nbuild:\n  selection: Use gpt.\n');
  assert.equal(line(await instructions(t, 'build', { user: both })).selection, 'Use gpt.');
  assert.equal(line(await instructions(t, 'story', { user: both })).selection, 'Prefer claude.');
});

// Each role holds its own name as its selection, so the output shows which key was read.
test('each intent reads the selection of the role of its own name', async (t) => {
  const intents = ['shape', 'plan', 'review-plan', 'build', 'test', 'review-build', 'story'];
  const user = roles(intents.map((key) => `${key}:\n  selection: ${key}\n`).join(''));
  for (const intent of intents) {
    const read = line(await instructions(t, intent, { user }));
    assert.deepEqual([read.for, read.selection, read.selectionSource], [intent, intent, 'role'], intent);
  }
});

test('the test writer\'s selection comes from team.roles.test, not team.roles.build', async (t) => {
  const both = roles('test:\n  selection: Prefer gpt.\nbuild:\n  selection: Prefer claude.\n');
  assert.deepEqual(line(await instructions(t, 'test', { user: both })), { for: 'test', resolver: 'subagent', options: [], selection: 'Prefer gpt.', selectionSource: 'role' });
  assert.deepEqual(selected(await instructions(t, 'test', { user: roles('build:\n  selection: Prefer claude.\n') })), [null, 'none']);
});

test('a step\'s selection does not reach the story intent, nor the story\'s a step', async (t) => {
  assert.deepEqual(selected(await instructions(t, 'story', { user: roles('build:\n  selection: Use gpt.\n') })), [null, 'none']);
  assert.deepEqual(selected(await instructions(t, 'build', { user: roles('story:\n  selection: Prefer claude.\n') })), [null, 'none']);
});

test('a reviewer\'s selection does not reach a step', async (t) => {
  const run = await instructions(t, 'build', { user: roles('review-build:\n  selection: Prefer claude.\n') });
  assert.deepEqual(selected(run), [null, 'none']);
});

test('the repository\'s selection for one role wins, and the user\'s selection for another stays', async (t) => {
  const user = roles('review-plan:\n  selection: Prefer gpt.\nreview-build:\n  selection: Prefer claude.\n');
  const repo = roles('review-build:\n  selection: Use gemini.\n');
  assert.equal(line(await instructions(t, 'review-build', { user, repo })).selection, 'Use gemini.');
  assert.equal(line(await instructions(t, 'review-plan', { user, repo })).selection, 'Prefer gpt.');
});

test('outside a Git repository, instructions read only the user\'s lets config', async (t) => {
  const run = await instructions(t, 'review-build', {
    user: roles('review-build:\n  selection: Prefer claude.\n'),
    repo: roles('review-build:\n  selection: Use gemini.\n'),
    notInRepo: true,
  });
  assert.equal(line(run).selection, 'Prefer claude.');
});

test('a bad selection for the role is exit 2, naming the file, the key and the value, and runs no listing', async (t) => {
  const cases: { what: string; intent?: string; setup: Setup; file: keyof Omit<Run, 'result'>; named: string[] }[] = [
    { what: 'a number as the selection', setup: { user: withCli(roles('review-build:\n  selection: 42\n')) }, file: 'userConfig', named: ['team.roles.review-build.selection', '42'] },
    { what: 'a role that is not a mapping', setup: { user: withCli(roles('review-build: code\n')) }, file: 'userConfig', named: ['team.roles.review-build', 'code'] },
    { what: 'a number in the repository\'s config', setup: { user: CLI, repo: roles('review-build:\n  selection: 42\n') }, file: 'repoConfig', named: ['team.roles.review-build.selection', '42'] },
    { what: 'a bad role the review plan step takes', intent: 'plan', setup: { user: withCli(roles('plan:\n  selection: 42\n')) }, file: 'userConfig', named: ['team.roles.plan.selection', '42'] },
  ];
  for (const { what, intent = 'review-build', setup, file, named } of cases) {
    let stand: ReturnType<typeof codex> | undefined;
    const run = await instructions(t, intent, { ...setup, standIns: (dir) => { stand = codex(dir, [...LUNA]); } });
    refused(run, run[file], ...named);
    assert.deepEqual(stand!.calls(), [], `${what}: no listing ran`);
  }
});

test('a bad text for another role, or in a default the role does not use, stops the command too, and runs no listing', async (t) => {
  const cases: [string, string, string][] = [
    ['review-build', roles('review-plan:\n  selection: [a, b]\n'), 'team.roles.review-plan.selection'],
    ['review-build', roles('build: 42\n'), 'team.roles.build'],
    ['plan', team('default:\n  selection: [a, b]\nroles:\n  plan:\n    selection: Prefer claude.\n'), 'team.default.selection'],
    ['build', roles('biuld:\n  selection: Prefer claude.\n'), 'team.roles.biuld'],
  ];
  for (const [intent, config, key] of cases) {
    let stand: ReturnType<typeof codex> | undefined;
    const run = await instructions(t, intent, { user: withCli(config), standIns: (dir) => { stand = codex(dir, [...LUNA]); } });
    refused(run, run.userConfig, key);
    assert.deepEqual(stand!.calls(), [], `${key}: no listing ran`);
  }
});

test('a bad limit is exit 2 for a step and for a reviewer, naming the file, the key and the value, and runs no listing', async (t) => {
  for (const intent of ['build', 'review-build']) {
    let stand: ReturnType<typeof codex> | undefined;
    const run = await instructions(t, intent, { user: withCli(team('limit: 1.5\n')), standIns: (dir) => { stand = codex(dir, [...LUNA]); } });
    refused(run, run.userConfig, 'team.limit', '1.5');
    assert.deepEqual(stand!.calls(), [], `${intent}: no listing ran`);
  }
});

// A run rejected for a bad lets config: exit 2, nothing on stdout, and one
// stderr line that starts with file and holds each of named.
function refused({ result }: Run, file: string, ...named: string[]) {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^[^\n]*\n$/, `stderr is exactly one line: ${result.stderr}`);
  const start = `lets delegate: ${file}: `;
  assert.ok(result.stderr.startsWith(start), result.stderr);
  // Only after the file, so a short text such as 7 cannot match the random temporary path.
  const message = result.stderr.slice(start.length);
  for (const text of named) assert.ok(message.includes(text), `${text} in ${result.stderr}`);
}

// subagent's answer to instructions for the code reviewer, when nothing else answers.
const SUBAGENT_REVIEW = { for: 'review-build', resolver: 'subagent', options: [], ...NO_SELECTION };

describe('the delegate section of the lets config', () => {
  // The one chain asked here that lists t3. An empty T3CODE_HOME holds no
  // running server, so t3 declines, whatever the developer runs.
  test('t3, cli and subagent are each a valid entry of the chain', async (t) => {
    const run = await instructions(t, 'review-build', {
      user: 'version: 5\ndelegate:\n  resolvers:\n    - t3\n    - cli\n    - subagent\n',
      env: { T3CODE_HOME: tempDir(t) },
    });
    assert.deepEqual(line(run), SUBAGENT_REVIEW);
  });

  // Every family CLI is on PATH, so a chain that held cli would answer from cli.
  test('a config with no delegate, a null or empty one, or no resolvers, has no chain, so subagent answers', async (t) => {
    for (const user of ['version: 5\n', 'version: 5\ndelegate:\n', 'version: 5\ndelegate: null\n', 'version: 5\ndelegate: {}\n', 'version: 5\ndelegate:\n  resolvers:\n']) {
      let clis: ReturnType<typeof everyCli> | undefined;
      const run = await instructions(t, 'review-build', { user, standIns: (dir) => { clis = everyCli(dir); } });
      assert.deepEqual(line(run), SUBAGENT_REVIEW, user);
      for (const [name, stand] of Object.entries(clis!)) assert.deepEqual(stand.calls(), [], `${name} for ${user}`);
    }
  });

  test('an entry that is not t3, cli or subagent exits 2, naming the file, the entry and the three names', async (t) => {
    for (const entry of ['codex', 'T3', '7', '/opt/r/old-resolver']) {
      const run = await instructions(t, 'review-build', { user: `version: 5\ndelegate:\n  resolvers:\n    - t3\n    - ${entry}\n` });
      refused(run, run.userConfig, 'delegate.resolvers[1]', entry, 't3, cli or subagent');
    }
  });

  test('a lets config that is not valid exits 2, naming the user\'s file and the bad value', async (t) => {
    const cases: [string, string][] = [
      ['version: 5\ndelegate: { resolvers: [unclosed\n', 'is not YAML'],
      ['- just\n- a list\n', 'must be a mapping with version'],
      ['version: 2\nresolvers: []\n', 'version must be 5, got 2'],
      ['version: 2\ndelegate: [t3]\n', 'version must be 5, got 2'],
      ['version: "5"\n', 'version must be 5, got "5"'],
      ['delegate: { resolvers: [] }\n', 'version must be 5'],
      ['version: 5\ndelegate: [t3]\n', 'delegate must be a mapping, got ["t3"]'],
      ['version: 5\ndelegate: t3\n', 'delegate must be a mapping, got "t3"'],
      ['version: 5\ndelegate: { resolvers: t3 }\n', 'delegate.resolvers must be a list, got "t3"'],
      ['version: 5\ndelegate:\n  resolvers:\n    - bin/old-resolver\n', '"bin/old-resolver"'],
      ['version: 5\ndelegate:\n  resolvers:\n    - ~/bin/old-resolver\n', '"~/bin/old-resolver"'],
      ['version: 5\ndelegate:\n  resolvers:\n    - 7\n', 'delegate.resolvers[0] must be t3, cli or subagent, got 7'],
    ];
    for (const [user, named] of cases) {
      const run = await instructions(t, 'review-build', { user });
      refused(run, run.userConfig, named);
    }
  });

  test('an old version is one plain line, which names the version and no key of the file', async (t) => {
    for (const version of [4, 3]) {
      const user = `version: ${version}\ndelegate:\n  review:\n    plan:\n      guidance: Prefer gpt.\n  step:\n    review-plan:\n      guidance: Prefer claude.\n`;
      const run = await instructions(t, 'review-plan', { user });
      refused(run, run.userConfig);
      assert.equal(run.result.stderr, `lets delegate: ${run.userConfig}: version must be 5, got ${version}.\n`);
    }
  });

  test('a version 4 file with a guidance for each role is refused for its version only', async (t) => {
    const keys = 'shape:\n  guidance: a\nreview-build:\n  guidance: b\nstory: null\nbuild: {}\n';
    const run = await instructions(t, 'build', { user: `version: 4\ndelegate:\n${indent(keys)}` });
    assert.equal(run.result.code, 2, run.result.output);
    assert.equal(run.result.stdout, '');
    assert.equal(run.result.stderr, `lets delegate: ${run.userConfig}: version must be 5, got 4.\n`);
  });

  test('a key lets does not know, at the top level and under delegate, is ignored', async (t) => {
    const run = await instructions(t, 'review-build', { user: 'version: 5\nsync: true\ndelegate:\n  resolvers: [subagent]\n  telemetry: true\n' });
    assert.deepEqual(line(run), SUBAGENT_REVIEW);
  });

  test('a go.questions the delegate commands do not read is ignored, even one lets go would reject', async (t) => {
    const run = await instructions(t, 'review-build', { user: 'version: 5\ndelegate:\n  resolvers: [subagent]\ngo:\n  questions: loud\n' });
    assert.deepEqual(line(run), SUBAGENT_REVIEW);
  });

  test('a step ignores the key of a reviewer under delegate, whatever it holds', async (t) => {
    const run = await instructions(t, 'build', {
      user: 'version: 5\ndelegate:\n  resolvers: [subagent]\n  review-build:\n    guidance: 42\n',
    });
    assert.deepEqual(line(run), { for: 'build', resolver: 'subagent', options: [], ...NO_SELECTION });
    assert.equal(run.result.stderr, '');
  });

  test('a handoff entry from an earlier lets is not checked, and draws no message', async (t) => {
    const run = await instructions(t, 'build', { user: 'version: 5\ndelegate:\n  resolvers: [subagent]\n  handoff: 42\n' });
    assert.deepEqual(line(run), { for: 'build', resolver: 'subagent', options: [], ...NO_SELECTION });
    assert.doesNotMatch(run.result.stderr, /handoff/);
  });

  test('the selection is null when a level is missing, null or blank', async (t) => {
    const configs = [
      'version: 5\nteam:\n', team('roles:\n'), team('default:\n'), roles('review-build:\n'), roles('review-build:\n  other: x\n'), roles('review-build: {}\n'),
      roles('review-build:\n  selection: null\n'), roles('review-build:\n  selection: "  "\n'),
    ];
    for (const user of configs) assert.deepEqual(selected(await instructions(t, 'review-build', { user })), [null, 'none'], user);
  });

  test('a role that is not a mapping exits 2, naming the user\'s file and the dotted key, and runs no listing', async (t) => {
    for (const body of ['review-build: [a]\n', 'review-build: text\n']) {
      let stand: ReturnType<typeof codex> | undefined;
      const run = await instructions(t, 'review-build', { user: withCli(roles(body)), standIns: (dir) => { stand = codex(dir, [...LUNA]); } });
      refused(run, run.userConfig, 'team.roles.review-build');
      assert.deepEqual(stand!.calls(), [], `${body}: no listing ran`);
    }
  });

  test('a repository\'s list over the user\'s role replaces it whole, and exits 2 naming the repository\'s file', async (t) => {
    const run = await instructions(t, 'review-build', {
      user: roles('review-build:\n  selection: Prefer claude.\n'),
      repo: roles('review-build: [a]\n'),
    });
    refused(run, run.repoConfig, 'team.roles.review-build');
    assert.ok(!run.result.stderr.includes(run.userConfig), run.result.stderr);
  });

  test('the user\'s chain stays under a repository\'s null resolvers, and its decline names the user\'s file', async (t) => {
    const run = await instructions(t, 'review-build', {
      user: CLI,
      repo: `${roles('review-build:\n  selection: Use gemini.\n')}delegate: { resolvers: null }\n`,
    });
    declined(run, run.userConfig);
    assert.ok(!run.result.stderr.includes(run.repoConfig), run.result.stderr);
  });
});

// lets reads only resolvers under delegate. Each test here was a refusal or
// a guidance of an earlier format.
describe('a guidance key of an earlier format in a version 5 file', () => {
  // A run that ignored the key: no selection, and no message.
  function ignored(run: Run, intent: string) {
    assert.deepEqual(line(run), { for: intent, resolver: 'subagent', options: [], ...NO_SELECTION });
    assert.equal(run.result.stderr, '');
  }

  test('a reviewer\'s key of version 3 does not stop step instructions, which still lists the models', async (t) => {
    const run = await instructions(t, 'build', {
      user: delegate('resolvers: [cli]\nreview:\n  code:\n    guidance: Prefer gpt.\n'), standIns: (dir) => codex(dir, [...LUNA]),
    });
    assert.deepEqual(line(run), { for: 'build', resolver: 'cli', options: ['gpt/gpt-6-luna'], ...NO_SELECTION });
    assert.equal(run.result.stderr, '');
  });

  test('a step\'s key of version 3 is ignored for a reviewer', async (t) => {
    ignored(await instructions(t, 'review-build', { user: delegate('step:\n  review-build:\n    guidance: Prefer claude.\n') }), 'review-build');
  });

  test('delegate.<role>.guidance of version 4 gives no selection, for any role', async (t) => {
    for (const intent of ['shape', 'plan', 'review-plan', 'build', 'test', 'review-build', 'story']) {
      ignored(await instructions(t, intent, { user: delegate(`${intent}:\n  guidance: Prefer gpt.\n`) }), intent);
    }
  });

  test('an old key in each of the two files is ignored', async (t) => {
    ignored(await instructions(t, 'plan', {
      user: delegate('review:\n  plan:\n    guidance: Prefer gpt.\n'),
      repo: delegate('step:\n  plan:\n    guidance: Prefer claude.\n'),
    }), 'plan');
  });

  test('an old entry that is not a mapping is ignored', async (t) => {
    ignored(await instructions(t, 'plan', { user: delegate('step: 42\nplan: 42\n') }), 'plan');
  });

  test('an old key in the repository\'s lets config is ignored', async (t) => {
    ignored(await instructions(t, 'build', { user: 'version: 5\n', repo: delegate('step:\n  build:\n    guidance: Prefer claude.\n') }), 'build');
  });

  test('an old key beside a selection leaves the selection as it is', async (t) => {
    const run = await instructions(t, 'review-build', { user: `${roles('review-build:\n  selection: Prefer gpt.\n')}delegate:\n  review: null\n  review-build:\n    guidance: Prefer claude.\n` });
    assert.deepEqual(selected(run), ['Prefer gpt.', 'role']);
  });
});

// lets delegate step instructions --for test and --for build list the models
// outside the builder families first: the families the Co-Authored-By
// trailers of the change's contracts commit, or test commit, name. The change
// is the current branch. cli lists gpt, claude, gemini in that order, and
// claude bare, so each case picks a builder that the order visibly moves.
describe('the family order for the test step and the build step', () => {
  const GEMINI = ['gemini-3.8-flash-high'];
  const GPT = 'gpt/gpt-6-luna';
  const GEMINI_MODEL = 'gemini/gemini-3.8-flash';
  // Each family's CLI on PATH, so cli lists gpt/gpt-6-luna, claude and gemini/gemini-3.8-flash.
  const threeFamilies = (dir: string) => { codex(dir, [...LUNA]); claude(dir); agy(dir, GEMINI); };
  const twoFamilies = (dir: string) => { codex(dir, [...LUNA]); claude(dir); };

  // A commit with message subject, then trailers in their own paragraph,
  // that writes each of files. The repository must be on its branch.
  function commit(cwd: string, subject: string, files: Record<string, string>, trailers: string[] = []) {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    git(cwd, 'add', '-A');
    const message = trailers.length === 0 ? subject : `${subject}\n\n${trailers.join('\n')}`;
    const result = git(cwd, 'commit', '-q', '--allow-empty', '-m', message);
    assert.equal(result.code, 0, result.stderr);
  }

  // On branch, the change's plan, then its contracts commit with those
  // Co-Authored-By values, then, when test is given, its test commit with those.
  const change = (branch: string, contracts: string[], test?: string[]) => (cwd: string) => {
    git(cwd, 'checkout', '-q', '-b', branch);
    commit(cwd, 'docs: plan', { [`openspec/changes/${branch}/tasks.md`]: '- [ ] 1.1 a task\n' });
    commit(cwd, 'feat: contracts', { 'src/a.ts': 'export {};\n' }, ['Lets-Step: build-contracts', ...contracts.map((value) => `Co-Authored-By: ${value}`)]);
    if (test !== undefined) commit(cwd, 'test: tests', { 'tests/a.test.ts': '\n' }, ['Lets-Step: test', ...test.map((value) => `Co-Authored-By: ${value}`)]);
  };

  // The options of a run, which must exit 0 with nothing on stderr.
  function options(run: Run): unknown {
    const value = line(run).options;
    assert.equal(run.result.stderr, '');
    return value;
  }

  test('--for test lists the models outside the contracts round\'s family first', async (t) => {
    const run = await instructions(t, 'test', { user: CLI, standIns: twoFamilies, history: change('demo', [GPT]) });
    assert.deepEqual(options(run), ['claude', GPT]);
  });

  test('--for test keeps a model of the builder\'s family when it is the only one', async (t) => {
    const run = await instructions(t, 'test', { user: CLI, standIns: (dir) => codex(dir, [...LUNA]), history: change('demo', [GPT]) });
    assert.deepEqual(options(run), [GPT]);
  });

  test('--for test orders the options under a selection too, and leaves the selection as it is', async (t) => {
    const run = await instructions(t, 'test', {
      user: withCli(roles('test:\n  selection: Prefer gpt.\n')), standIns: twoFamilies, history: change('demo', [GPT]),
    });
    assert.deepEqual(line(run), { for: 'test', resolver: 'cli', options: ['claude', GPT], selection: 'Prefer gpt.', selectionSource: 'role' });
  });

  test('--for build lists the models outside the test writer\'s family first, not the contracts round\'s', async (t) => {
    const history = change('demo', [GPT], ['claude']);
    const build = await instructions(t, 'build', { user: CLI, standIns: threeFamilies, history });
    assert.deepEqual(options(build), [GPT, GEMINI_MODEL, 'claude']);
    const tests = await instructions(t, 'test', { user: CLI, standIns: threeFamilies, history });
    assert.deepEqual(options(tests), ['claude', GEMINI_MODEL, GPT]);
  });

  test('--for build keeps the resolver\'s order before the test step, even after the contracts round', async (t) => {
    const run = await instructions(t, 'build', { user: CLI, standIns: twoFamilies, history: change('demo', [GPT]) });
    assert.deepEqual(options(run), [GPT, 'claude']);
  });

  test('with no builder family, --for test keeps the resolver\'s order, exits 0 and warns of nothing', async (t) => {
    const cases: { what: string; setup: Setup }[] = [
      {
        what: 'no contracts round yet: a commit credits gpt, but has no Lets-Step trailer',
        setup: { history: (cwd) => {
          git(cwd, 'checkout', '-q', '-b', 'demo');
          commit(cwd, 'docs: plan', { 'openspec/changes/demo/tasks.md': '- [ ] 1.1 a task\n' }, [`Co-Authored-By: ${GPT}`]);
        } },
      },
      {
        what: 'another change\'s contracts round, on the branch this one starts from',
        setup: { history: (cwd) => {
          change('base', [GPT])(cwd);
          git(cwd, 'checkout', '-q', '-b', 'demo');
          commit(cwd, 'docs: plan', { 'openspec/changes/demo/tasks.md': '- [ ] 1.1 a task\n' });
        } },
      },
      { what: 'a trailer that names no family', setup: { history: change('demo', ['A Person <person@example.com>']) } },
      { what: 'a detached HEAD', setup: { history: (cwd) => { change('demo', [GPT])(cwd); git(cwd, 'checkout', '-q', '--detach'); } } },
      {
        what: 'a branch whose name is not a change\'s name',
        setup: { history: (cwd) => {
          git(cwd, 'checkout', '-q', '-b', 'Demo');
          commit(cwd, 'docs: plan', { 'openspec/changes/Demo/tasks.md': '- [ ] 1.1 a task\n' });
          commit(cwd, 'feat: contracts', {}, ['Lets-Step: build-contracts', `Co-Authored-By: ${GPT}`]);
        } },
      },
      { what: 'a Git read that fails: a repository with no commit', setup: {} },
      { what: 'no Git repository', setup: { notInRepo: true } },
    ];
    for (const { what, setup } of cases) {
      const run = await instructions(t, 'test', { user: CLI, standIns: twoFamilies, ...setup });
      assert.equal(run.result.code, 0, `${what}: ${run.result.output}`);
      assert.equal(run.result.stderr, '', what);
      assert.deepEqual(JSON.parse(run.result.stdout).options, [GPT, 'claude'], what);
    }
  });

  test('every intent but test and build keeps the resolver\'s order', async (t) => {
    const history = change('demo', [GPT], [GPT]);
    for (const intent of ['shape', 'plan', 'review-plan', 'review-build', 'story']) {
      const run = await instructions(t, intent, { user: CLI, standIns: twoFamilies, history });
      assert.deepEqual(options(run), [GPT, 'claude'], intent);
    }
  });

  test('the help names the family order for --for test and --for build, read from Co-Authored-By, leaving no model out', async (t) => {
    const result = await runLets(['delegate', 'step', 'instructions', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    for (const said of [
      '--for test lists the models outside the contracts round\'s family first',
      '--for build the models outside the test step\'s family first',
      'Co-Authored-By trailers of the commit that lets go records <current branch> names',
      'no model is left out',
    ]) assert.ok(text.includes(said), said);
  });

  test('--for test moves every family a trailer names behind the rest, each group in the resolver\'s order', async (t) => {
    const run = await instructions(t, 'test', { user: CLI, standIns: threeFamilies, history: change('demo', [GPT, 'claude']) });
    assert.deepEqual(options(run), [GEMINI_MODEL, GPT, 'claude']);
  });
});
