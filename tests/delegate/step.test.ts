// lets delegate step run, run as a program in a real Git repository. The
// cli and subagent resolvers are chosen by a real lets config, and PATH
// holds only the stand-in codex, claude and agy a test writes, and git, so
// no real CLI on the developer's machine changes a result. Each test gives
// a stand-in the exact command it expects, so the write-mode command lets
// gives each CLI is checked too.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { agy, claude, codex, git, type LetsResult, sharedState, tempDir, unstartable } from '../support/lets.ts';
import { delegateRepo, PROMPT } from './repo.ts';
import { agyRead, agyWrite, assertClockDate, assertClockMs, authorSection, claudeRead, claudeWrite, codexRead, codexWrite, ending, operatorSection, stepRun, type StepArgs } from './steps.ts';

// text, matched as itself in a RegExp, so a temporary path holds no pattern.
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const CLI = 'version: 5\ndelegate: { resolvers: [cli] }\n';
const CLI_THEN_SUBAGENT = 'version: 5\ndelegate: { resolvers: [cli, subagent] }\n';
const DONE = ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n');
const NEEDS_INPUT = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n');
const FAILED = ending('outcome: failed\nreason: tests fail on main\n');
const ANSWERS = '- question: Which schema?\n  answer: lets-minimal\n';
const RECORD_KEYS = ['for', 'resolver', 'family', 'model', 'handle', 'durationSeconds'];
const REVIEWER_KEYS = ['for', 'resolver', 'family', 'model', 'independent', 'handle', 'checkout', 'commit', 'gitClean', 'durationSeconds'];
// A reviewer's final message: findings over three paragraphs, then the line
// that names what the review read.
const FINDINGS = 'One finding.\n\nAnother, with "quotes".\n\nNo more.\nRead: /r 0123456789abcdef0123456789abcdef01234567\n';
// The session name lets makes of a reviewer's --name, X Plan Review.
const REVIEWER = 'x-plan-review';

// Where codex writes the last message of the step named name, in the root.
const lastMessage = (root: string, name = 'build-x') => join(root, '.workspace', 'lets-delegate', `${name}.last-message.md`);

// The step report of a run that exited 0: stdout's one line, as JSON.
function reportOf(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

// The record line of a run that exited 0: the last line of stderr.
function recordOf(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  return JSON.parse(result.stderr.trim().split('\n').at(-1)!);
}

// A run that failed with code: nothing on stdout, and stderr that starts
// with lets's prefix.
function failed(result: LetsResult, code: number) {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^lets delegate: /);
}

// Every family CLI on PATH, each answering only its model listing.
const everyCli = (dir: string) => ({ codex: codex(dir), claude: claude(dir), agy: agy(dir) });
const noCalls = (clis: ReturnType<typeof everyCli>) => {
  for (const [name, stand] of Object.entries(clis)) assert.deepEqual(stand.calls(), [], name);
};

describe('step run', () => {
  test('codex runs in its write mode with -m, in the root, with the prompt on stdin, from a subfolder', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const docs = join(repo.cwd, 'docs');
    mkdirSync(docs);
    const args = codexWrite(repo.cwd, { model: 'gpt-6-luna' });
    const stand = codex(repo.standIns, [], { rows: [{ args, files: { [lastMessage(repo.cwd)]: DONE } }] });
    const result = await repo.run(stepRun({ for: 'shape', name: 'Build X', promptFile: '../p.md', models: ['gpt/gpt-6-luna'] }), { cwd: docs });
    assert.equal(reportOf(result).outcome, 'done');
    // The stand-in makes no folder, so lets made the scratch folder first.
    assert.deepEqual(stand.calls(), [args]);
    assert.deepEqual(stand.inputs(), [PROMPT]);
    assert.deepEqual(stand.cwds(), [repo.cwd]);
  });

  test('codex on a bare family gets no -m', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const args = codexWrite(repo.cwd);
    const stand = codex(repo.standIns, [], { rows: [{ args, files: { [lastMessage(repo.cwd)]: DONE } }] });
    assert.equal(reportOf(await repo.run(stepRun({ models: ['gpt'] }))).outcome, 'done');
    assert.deepEqual(stand.calls(), [args]);
  });

  test('claude runs in bypassPermissions mode, with --model when given, the prompt on stdin and no session markers', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const rows = [{ args: claudeWrite('low', 'claude-fable-5-1'), stdout: DONE }, { args: claudeWrite(), stdout: DONE }];
    const stand = claude(repo.standIns, { logEnv: ['CLAUDECODE'], rows });
    for (const over of [{ for: 'shape', effort: 'low', models: ['claude/claude-fable-5-1'] }, { for: 'shape' }] as const) {
      assert.equal(reportOf(await repo.run(stepRun(over), { env: { CLAUDECODE: '1' } })).outcome, 'done', JSON.stringify(over));
    }
    assert.deepEqual(stand.calls(), rows.map(({ args }) => args));
    assert.deepEqual(stand.inputs(), [PROMPT, PROMPT]);
    assert.deepEqual(stand.cwds(), [repo.cwd, repo.cwd]);
    assert.deepEqual(stand.envs(), [{ CLAUDECODE: undefined }, { CLAUDECODE: undefined }]);
  });

  test('agy runs in accept-edits mode with permissions skipped, the effort on the model, and the prompt as the argument of -p', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const rows = [{ args: agyWrite('high', '120m', PROMPT, 'gemini-3.8-flash-high'), stdout: DONE }, { args: agyWrite('high', '120m', PROMPT), stdout: DONE }];
    const stand = agy(repo.standIns, [], { rows });
    for (const models of [['gemini/gemini-3.8-flash'], ['gemini']]) {
      assert.equal(reportOf(await repo.run(stepRun({ for: 'shape', models }))).outcome, 'done', models[0]);
    }
    assert.deepEqual(stand.calls(), rows.map(({ args }) => args));
    assert.deepEqual(stand.cwds(), [repo.cwd, repo.cwd]);
  });

  test('a step has 120 minutes at every effort, a story 600, and --timeout-minutes sets either', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    // agy is told the time limit lets chose, so its arguments show it.
    const cases: [StepArgs, string][] = [
      [{ for: 'shape', effort: 'low' }, '120m'],
      [{ for: 'shape', effort: 'medium' }, '120m'],
      [{ for: 'shape', effort: 'high' }, '120m'],
      [{ for: 'shape', effort: 'medium', timeoutMinutes: 30 }, '30m'],
      [{ for: 'story' }, '600m'],
      [{ for: 'story', timeoutMinutes: 900 }, '900m'],
    ];
    const rows = cases.map(([over, timeout]) => ({ args: agyWrite(over.effort ?? 'high', timeout, PROMPT, `gemini-3.8-flash-${over.effort ?? 'high'}`), stdout: DONE }));
    const stand = agy(repo.standIns, [], { rows });
    for (const [over] of cases) {
      assert.equal(reportOf(await repo.run(stepRun({ ...over, models: ['gemini/gemini-3.8-flash'] }))).outcome, 'done', JSON.stringify(over));
    }
    assert.deepEqual(stand.calls(), rows.map(({ args }) => args));
  });

  test('a test step has 120 minutes at every effort, and --timeout-minutes sets another', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const model = 'gemini/gemini-3.8-flash';
    // A test step's prompt carries its author section, which agy is given too.
    const prompt = `${PROMPT}\n${authorSection(model)}`;
    const cases: [StepArgs, string][] = [
      [{ for: 'test', effort: 'low' }, '120m'],
      [{ for: 'test', effort: 'medium' }, '120m'],
      [{ for: 'test', effort: 'high' }, '120m'],
      [{ for: 'test', effort: 'high', timeoutMinutes: 30 }, '30m'],
    ];
    const rows = cases.map(([over, timeout]) => ({ args: agyWrite(over.effort!, timeout, prompt, `gemini-3.8-flash-${over.effort}`), stdout: DONE }));
    const stand = agy(repo.standIns, [], { rows });
    for (const [over] of cases) {
      assert.equal(reportOf(await repo.run(stepRun({ ...over, models: [model] }))).outcome, 'done', JSON.stringify(over));
    }
    assert.deepEqual(stand.calls(), rows.map(({ args }) => args));
  });

  test('a done report is printed at exit 0 with its evidence and the date it was printed', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    const before = Date.now();
    const result = await repo.run(stepRun());
    const after = Date.now();
    assert.ok(result.stdout.startsWith('{"outcome":"done",'), result.stdout);
    const { date, ...rest } = reportOf(result);
    assert.deepEqual(rest, { outcome: 'done', evidence: ['commit 3f2a1c0'] });
    assertClockDate(date, before, after);
  });

  test('the record line on stderr names the session that ran the step, its keys in order', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    const result = await repo.run(stepRun({ for: 'plan', models: ['claude/claude-opus-5-5'] }));
    const record = recordOf(result);
    assert.match(result.stderr, /^[^\n]+\n$/, 'stderr is exactly one line');
    assert.deepEqual(Object.keys(record), RECORD_KEYS);
    const { durationSeconds, ...rest } = record;
    assert.deepEqual(rest, { for: 'plan', resolver: 'cli', family: 'claude', model: 'claude-opus-5-5', handle: { kind: 'process', id: 'build-x' } });
    assert.ok(Number.isInteger(durationSeconds) && (durationSeconds as number) >= 0, String(durationSeconds));
  });

  test('a bare family is the record\'s model', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(recordOf(await repo.run(stepRun({ models: ['claude'] }))).model, 'claude');
  });

  test('a needs-input report is printed at exit 0, its questions in order, with ask: true kept and ask: false dropped', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n    ask: true\n  - question: Split it?\n    recommendation: no\n    ask: false\n');
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: text }] });
    const result = await repo.run(stepRun());
    assert.ok(result.stdout.startsWith('{"outcome":"needs-input",'), result.stdout);
    assert.deepEqual(reportOf(result), { outcome: 'needs-input', questions: [{ question: 'Which schema?', ask: true }, { question: 'Split it?', recommendation: 'no' }] });
  });

  test('a disputed test: a question with an old dispute is printed with no dispute', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const text = ending('outcome: needs-input\nquestions:\n  - question: Is the test right?\n    dispute:\n      test: records print the plan key\n      file: tests/go/records.test.ts\n  - question: Write a test for it?\n    dispute: null\n');
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: text }] });
    const result = await repo.run(stepRun());
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stdout, '{"outcome":"needs-input","questions":[{"question":"Is the test right?"},{"question":"Write a test for it?"}]}\n');
  });

  test('a failed report from the session is printed at exit 0, as given', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: FAILED }] });
    const result = await repo.run(stepRun());
    assert.ok(result.stdout.startsWith('{"outcome":"failed",'), result.stdout);
    assert.deepEqual(reportOf(result), { outcome: 'failed', reason: 'tests fail on main' });
  });

  test('a final message with no report is a failed report holding the message, at exit 0', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: 'I stopped.' }] });
    const { outcome, reason, message } = reportOf(await repo.run(stepRun()));
    assert.deepEqual({ outcome, message }, { outcome: 'failed', message: 'I stopped.' });
    assert.match(String(reason), /step-report/);
  });

  test('a CLI that prints and then exits non-zero is a failed report with its reason, and no handle', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: 'half an answer', stderr: 'rate limited\n', code: 2 }] });
    const result = await repo.run(stepRun());
    const { outcome, reason } = reportOf(result);
    assert.equal(outcome, 'failed');
    assert.match(String(reason), /claude failed: exit 2: rate limited/);
    assert.equal(recordOf(result).handle, null);
  });

  test('a codex step that writes no last message is a failed report naming step-report', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd), stdout: 'working...\n' }] });
    const { outcome, reason } = reportOf(await repo.run(stepRun({ models: ['gpt'] })));
    assert.equal(outcome, 'failed');
    assert.match(String(reason), /step-report/);
  });

  test('a done codex step removes its last-message file, and any other outcome keeps it', async (t) => {
    for (const [message, outcome, kept] of [[DONE, 'done', false], [NEEDS_INPUT, 'needs-input', true], [FAILED, 'failed', true], ['no report', 'failed', true]] as const) {
      const repo = delegateRepo(t, { user: CLI });
      codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd), files: { [lastMessage(repo.cwd)]: message } }] });
      assert.equal(reportOf(await repo.run(stepRun({ models: ['gpt'] }))).outcome, outcome, message);
      assert.equal(existsSync(lastMessage(repo.cwd)), kept, message);
    }
  });

  test('files the session changes, and commits it makes, do not count: the step is done', async (t) => {
    const writes = delegateRepo(t, { user: CLI });
    claude(writes.standIns, { rows: [{ args: claudeWrite(), files: { 'notes.md': 'a note\n' }, stdout: DONE }] });
    assert.equal(reportOf(await writes.run(stepRun())).outcome, 'done');
    assert.equal(git(writes.cwd, 'status', '--porcelain').stdout, '?? notes.md\n');
    const commits = delegateRepo(t, { user: CLI });
    claude(commits.standIns, { rows: [{ args: claudeWrite(), files: { 'a.md': 'a\n' }, commit: 'a session commit', stdout: DONE }] });
    assert.equal(reportOf(await commits.run(stepRun())).outcome, 'done');
    assert.notEqual(git(commits.cwd, 'rev-parse', 'HEAD').stdout.trim(), commits.head);
  });

  test('when every resolver in the chain declines, a step is exit 2, naming the config', async (t) => {
    // No CLI on PATH, so cli declines.
    const repo = delegateRepo(t, { user: CLI });
    const result = await repo.run(stepRun());
    failed(result, 2);
    assert.match(result.stderr, /every resolver declined/);
    assert.ok(result.stderr.includes(repo.userConfig), result.stderr);
  });

  test('a resolver that declines passes the step down the chain: with no CLI, subagent answers with exit 3', async (t) => {
    // Every real resolver runs steps, so tests/lets/delegate/step.test.ts
    // checks a resolver with no step, with a fake adapter.
    const repo = delegateRepo(t, { user: CLI_THEN_SUBAGENT });
    const result = await repo.run(stepRun());
    failed(result, 3);
    assert.match(result.stderr, /no resolver started a session.*subagent.*\.workspace\/lets-delegate\/build-x\.prompt\.md/);
  });

  test('a resolver lets does not know is exit 2, naming the file and the entry, and no CLI runs', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [codex] }\n' });
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun());
    failed(result, 2);
    assert.match(result.stderr, new RegExp(`${escape(repo.userConfig)}.*codex`));
    noCalls(clis);
  });

  test('a step ignores any key under delegate but resolvers, whatever it holds', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate:\n  resolvers: [cli]\n  build:\n    guidance: 42\n' });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun())).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('claude')}`]);
  });

  test('a step ignores a guidance key of an earlier format, with no message about it', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate:\n  resolvers: [cli]\n  review:\n    code:\n      guidance: Prefer gpt.\n  step:\n    build:\n      guidance: Prefer claude.\n' });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    const result = await repo.run(stepRun());
    assert.equal(reportOf(result).outcome, 'done');
    assert.doesNotMatch(result.stderr, /guidance|delegate\.(review|step)/);
  });

  test('a bad --model is exit 2, naming it, and no CLI runs', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun({ models: ['gpt', 'llama/llama-4'] }));
    // lets's option parser rejects it, before step run starts.
    assert.equal(result.code, 2, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /--model .*llama\/llama-4/);
    noCalls(clis);
  });

  test('a refused model passes to the next one on the same resolver', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const clis = {
      codex: codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-astra' }), stderr: 'error: model gpt-6-astra not available\n', code: 1 }] }),
      claude: claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] }),
    };
    const result = await repo.run(stepRun({ models: ['gpt/gpt-6-astra', 'claude'] }));
    assert.equal(reportOf(result).outcome, 'done');
    assert.equal(recordOf(result).family, 'claude');
    assert.equal(clis.codex.calls().length, 1);
    assert.equal(clis.claude.calls().length, 1);
  });

  test('a step whose every model is refused is exit 3, with one line per model', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-astra' }), stderr: 'error: model gpt-6-astra not available\n', code: 1 }] });
    agy(repo.standIns, [], { rows: [{ args: agyWrite('high', '120m', PROMPT), stderr: 'model not found\n', code: 1 }] });
    const result = await repo.run(stepRun({ for: 'shape', models: ['gpt/gpt-6-astra', 'gemini'] }));
    failed(result, 3);
    assert.match(result.stderr, /^lets delegate: gpt\/gpt-6-astra: codex refused: exit 1: error: model gpt-6-astra not available\n+gemini: agy refused: exit 1: model not found\n+$/);
  });

  test('a refusal never moves down the chain: subagent saves no prompt', async (t) => {
    const repo = delegateRepo(t, { user: CLI_THEN_SUBAGENT });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-astra' }), stderr: 'model not available\n', code: 1 }] });
    const result = await repo.run(stepRun({ models: ['gpt/gpt-6-astra'] }));
    failed(result, 3);
    assert.match(result.stderr, /codex refused: exit 1: model not available/);
    assert.doesNotMatch(result.stderr, /no resolver started a session/);
    assert.equal(existsSync(join(repo.cwd, '.workspace', 'lets-delegate', 'build-x.prompt.md')), false);
  });

  test('a CLI that cannot start is a refusal, exit 3, naming the CLI', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    unstartable(repo.standIns, 'claude');
    const result = await repo.run(stepRun());
    failed(result, 3);
    assert.match(result.stderr, /^lets delegate: claude: cannot run claude: /m);
  });

  test('a folder where the last message goes is exit 4, with the error, and codex does not run', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    mkdirSync(lastMessage(repo.cwd), { recursive: true });
    const stand = codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd), files: { [lastMessage(repo.cwd)]: DONE } }] });
    const result = await repo.run(stepRun({ models: ['gpt'] }));
    failed(result, 4);
    assert.match(result.stderr, /EISDIR/);
    assert.deepEqual(stand.calls(), []);
  });

  test('the repository\'s chain replaces the user\'s, and a bad resolver there is exit 2, naming that file', async (t) => {
    const wins = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [subagent] }\n', repo: CLI });
    claude(wins.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(recordOf(await wins.run(stepRun())).resolver, 'cli');
    const bad = delegateRepo(t, { user: CLI, repo: 'version: 5\ndelegate: { resolvers: [codex] }\n' });
    const clis = everyCli(bad.standIns);
    const result = await bad.run(stepRun());
    failed(result, 2);
    assert.match(result.stderr, new RegExp(`${escape(bad.repoConfig)}.*codex`));
    noCalls(clis);
  });

  test('--answers-file sends the prompt, a blank line, then the answers section, and without it the prompt alone', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'shape', answersFile: 'a.yaml' }))).outcome, 'done');
    assert.equal(reportOf(await repo.run(stepRun({ for: 'shape' }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [
      `${PROMPT}\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n`,
      PROMPT,
    ]);
  });

  test('a plan step sends the prompt, then an author section naming the --model value', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'plan', models: ['claude/claude-opus-5-5'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('claude/claude-opus-5-5')}`]);
  });

  test('a plan step on a bare family names the family in its author line', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'plan', models: ['claude'] }))).outcome, 'done');
    assert.match(stand.inputs()[0], /^Co-Authored-By: claude$/m);
  });

  test('after a refused model, a plan step\'s author section names only the next model', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), stderr: 'model not available\n', code: 1 }] });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'plan', models: ['gpt/gpt-6-luna', 'claude/claude-opus-5-5'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('claude/claude-opus-5-5')}`]);
  });

  test('after a refused model, a build step\'s author section names only the next model', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), stderr: 'model not available\n', code: 1 }] });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'build', models: ['gpt/gpt-6-luna', 'claude/claude-opus-5-5'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('claude/claude-opus-5-5')}`]);
    assert.doesNotMatch(stand.inputs()[0], /gpt-6-luna/);
  });

  test('a resumed plan step sends the prompt, then the author section, then the answers', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'plan', models: ['claude/claude-opus-5-5'], answersFile: 'a.yaml' }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [
      `${PROMPT}\n${authorSection('claude/claude-opus-5-5')}\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n`,
    ]);
  });

  test('a resumed build step sends the prompt, then the author section, then the answers', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'build', models: ['claude/claude-opus-5-5'], answersFile: 'a.yaml' }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [
      `${PROMPT}\n${authorSection('claude/claude-opus-5-5')}\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n`,
    ]);
  });

  test('a build step sends the prompt, then the same author section a plan step sends', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), files: { [lastMessage(repo.cwd)]: DONE } }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'build', models: ['gpt/gpt-6-luna'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('gpt/gpt-6-luna')}`]);
  });

  test('a test step sends the prompt, then the same author section a plan step sends', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), files: { [lastMessage(repo.cwd)]: DONE } }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'test', models: ['gpt/gpt-6-luna'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('gpt/gpt-6-luna')}`]);
  });

  test('after a refused model, a test step\'s author section names only the next model', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), stderr: 'model not available\n', code: 1 }] });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'test', models: ['gpt/gpt-6-luna', 'claude/claude-opus-5-5'] }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [`${PROMPT}\n${authorSection('claude/claude-opus-5-5')}`]);
    assert.doesNotMatch(stand.inputs()[0], /gpt-6-luna/);
  });

  test('a resumed test step sends the prompt, then the author section, then the answers', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const stand = codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-luna' }), files: { [lastMessage(repo.cwd)]: DONE } }] });
    assert.equal(reportOf(await repo.run(stepRun({ for: 'test', models: ['gpt/gpt-6-luna'], answersFile: 'a.yaml' }))).outcome, 'done');
    assert.deepEqual(stand.inputs(), [
      `${PROMPT}\n${authorSection('gpt/gpt-6-luna')}\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n`,
    ]);
  });

  for (const intent of ['shape', 'story']) {
    test(`--for ${intent} sends the prompt unchanged, with no author section`, async (t) => {
      const repo = delegateRepo(t, { user: CLI });
      const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
      assert.equal(reportOf(await repo.run(stepRun({ for: intent, models: ['claude/claude-opus-5-5'] }))).outcome, 'done');
      assert.deepEqual(stand.inputs(), [PROMPT]);
    });
  }

  test('an answers file that is missing, a mapping, empty or blank is exit 2, naming --answers-file, and no CLI runs', async (t) => {
    for (const [name, answers] of [['missing', undefined], ['a mapping', 'question: Which?\nanswer: x\n'], ['empty', '[]\n'], ['blank', '- question: Which?\n  answer: "  "\n']] as const) {
      const repo = delegateRepo(t, { user: CLI });
      if (answers !== undefined) writeFileSync(join(repo.cwd, 'a.yaml'), answers);
      const clis = everyCli(repo.standIns);
      const result = await repo.run(stepRun({ answersFile: 'a.yaml' }));
      failed(result, 2);
      assert.match(result.stderr, /--answers-file a\.yaml/, name);
      noCalls(clis);
    }
  });

  test('with no lets config, subagent saves the composed prompt and is exit 3, and no CLI runs', async (t) => {
    const repo = delegateRepo(t);
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun({ for: 'plan', name: 'plan-x', answersFile: 'a.yaml' }));
    failed(result, 3);
    const saved = readFileSync(join(repo.cwd, '.workspace', 'lets-delegate', 'plan-x.prompt.md'), 'utf8');
    assert.ok(saved.startsWith(PROMPT) && saved.includes('Which schema?') && saved.includes('lets-minimal'), saved);
    assert.match(result.stderr, /no resolver.*subagent.*\.workspace\/lets-delegate\/plan-x\.prompt\.md.*lets delegate step read/);
    assert.doesNotMatch(result.stderr, /installed/);
    noCalls(clis);
  });

  test('with no lets config, the prompt subagent saves for a plan step holds the author line', async (t) => {
    const repo = delegateRepo(t);
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun({ for: 'plan', name: 'plan-x', models: ['claude'] }));
    failed(result, 3);
    const saved = readFileSync(join(repo.cwd, '.workspace', 'lets-delegate', 'plan-x.prompt.md'), 'utf8');
    assert.match(saved, /^Co-Authored-By: claude$/m);
    noCalls(clis);
  });

  test('with no lets config, the prompt subagent saves for a build step holds the author line', async (t) => {
    const repo = delegateRepo(t);
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun({ for: 'build', name: 'build-x', models: ['claude'] }));
    failed(result, 3);
    const saved = readFileSync(join(repo.cwd, '.workspace', 'lets-delegate', 'build-x.prompt.md'), 'utf8');
    assert.match(saved, /^Co-Authored-By: claude$/m);
    noCalls(clis);
  });

  test('with no lets config, the prompt subagent saves for a test step holds the author line', async (t) => {
    const repo = delegateRepo(t);
    const clis = everyCli(repo.standIns);
    const result = await repo.run(stepRun({ for: 'test', name: 'test-x', models: ['claude'] }));
    failed(result, 3);
    const saved = readFileSync(join(repo.cwd, '.workspace', 'lets-delegate', 'test-x.prompt.md'), 'utf8');
    assert.match(saved, /^Co-Authored-By: claude$/m);
    noCalls(clis);
  });

  test('--exit-file records the exit code and the clock, last', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    const before = Date.now();
    assert.equal(reportOf(await repo.run(stepRun({ exitFile: 'e.json' }))).outcome, 'done');
    const after = Date.now();
    const text = readFileSync(join(repo.cwd, 'e.json'), 'utf8');
    assert.match(text, /^\{"exit":0,"endedAt":\d+\}\n$/);
    assertClockMs(JSON.parse(text).endedAt, before, after);
  });

  test('--exit-file records exit 2 when the prompt file cannot be read', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    failed(await repo.run(stepRun({ promptFile: 'gone.md', exitFile: 'e.json' })), 2);
    assert.equal(JSON.parse(readFileSync(join(repo.cwd, 'e.json'), 'utf8')).exit, 2);
  });

  test('--exit-file is read from the working directory', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const docs = join(repo.cwd, 'docs');
    mkdirSync(docs);
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun({ promptFile: '../p.md', exitFile: 'e.json' }), { cwd: docs })).outcome, 'done');
    assert.equal(JSON.parse(readFileSync(join(docs, 'e.json'), 'utf8')).exit, 0);
    assert.equal(existsSync(join(repo.cwd, 'e.json')), false);
  });

  test('without --exit-file, no exit file is written', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    assert.equal(reportOf(await repo.run(stepRun())).outcome, 'done');
    const files = readdirSync(repo.cwd, { recursive: true, encoding: 'utf8' }).filter((path) => !path.startsWith('.git/'));
    assert.deepEqual(files.filter((path) => path.endsWith('.exit.json') || path.endsWith('e.json')), [], files.join(', '));
  });

  test('a disputed test has no key in step run --help: the help names messages and each key that a message is printed with', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const text = ending('outcome: needs-input\nmessages:\n  - to: test\n    text: The test reads another line.\n    evidence: The scenario expects plan.\n    answers: 3f2a9c1d\n');
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: text }] });
    const report = reportOf(await repo.run(stepRun()));
    assert.deepEqual(Object.keys(report), ['outcome', 'messages']);
    const [message] = report.messages as Record<string, string>[];
    assert.deepEqual(Object.keys(message), ['to', 'text', 'evidence', 'answers']);
    const result = await repo.run(['delegate', 'step', 'run', '--help']);
    assert.equal(result.code, 0, result.output);
    for (const key of ['messages', ...Object.keys(message)]) assert.match(result.stdout, new RegExp(`\\b${key}\\b`), key);
    assert.doesNotMatch(result.stdout, /\bdispute\b/);
  });

  test('step run --help names --answers-file, and not --exit-file', async (t) => {
    const repo = delegateRepo(t);
    const result = await repo.run(['delegate', 'step', 'run', '--help']);
    assert.equal(result.code, 0, result.output);
    assert.match(result.stdout, /--answers-file/);
    assert.doesNotMatch(result.output, /exit-file/);
  });
});

// A code review named X Plan Review of claude's work, on gpt/gpt-6-luna,
// unless over says otherwise.
const reviewer = (over: StepArgs = {}) => stepRun({ for: 'review-build', name: 'X Plan Review', sourceFamily: 'claude', models: ['gpt/gpt-6-luna'], ...over });
// A codex row for a reviewer that writes message as its last message, and the files given.
const codexReviews = (cwd: string, message = FINDINGS, files: Record<string, string> = {}) =>
  ({ args: codexRead(cwd, { model: 'gpt-6-luna', name: REVIEWER }), files: { [lastMessage(cwd, REVIEWER)]: message, ...files } });

describe('step run for a reviewer', () => {
  test('a reviewer runs codex read-only, and prints its final message unchanged as the findings of a done report', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = codex(repo.standIns, [], { rows: [codexReviews(repo.cwd)] });
    const before = Date.now();
    const result = await repo.run(reviewer());
    const after = Date.now();
    assert.ok(result.stdout.startsWith('{"outcome":"done",'), result.stdout);
    const { date, ...rest } = reportOf(result);
    assert.deepEqual(rest, { outcome: 'done', findings: FINDINGS });
    assertClockDate(date, before, after);
    assert.deepEqual(stand.calls(), [codexRead(repo.cwd, { model: 'gpt-6-luna', name: REVIEWER })]);
    assert.deepEqual(stand.inputs(), [PROMPT]);
  });

  test('a reviewer\'s record line names the review, the checkout and the commit, its keys in order', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [codexReviews(repo.cwd)] });
    const result = await repo.run(reviewer());
    assert.match(result.stderr, /^[^\n]+\n$/, 'stderr is exactly one line');
    const record = recordOf(result);
    assert.deepEqual(Object.keys(record), REVIEWER_KEYS);
    const { durationSeconds, ...rest } = record;
    assert.deepEqual(rest, {
      for: 'review-build', resolver: 'cli', family: 'gpt', model: 'gpt-6-luna', independent: true,
      handle: { kind: 'process', id: REVIEWER }, checkout: repo.cwd, commit: repo.head, gitClean: true,
    });
    assert.ok(Number.isInteger(durationSeconds) && (durationSeconds as number) >= 0, String(durationSeconds));
  });

  test('a plan reviewer of the same family as the work is not independent', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: FINDINGS }] });
    const { for: intent, independent } = recordOf(await repo.run(reviewer({ for: 'review-plan', sourceFamily: 'claude', models: ['claude'] })));
    assert.deepEqual({ intent, independent }, { intent: 'review-plan', independent: false });
  });

  test('a reviewer that writes a step-report block is done, with the block in its findings', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: NEEDS_INPUT }] });
    const { outcome, findings } = reportOf(await repo.run(reviewer({ models: ['claude'] })));
    assert.deepEqual({ outcome, findings }, { outcome: 'done', findings: NEEDS_INPUT });
  });

  test('a reviewer that commits gives the commit it made, read after the session', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeRead(), commit: 'a session commit', stdout: FINDINGS }] });
    const { commit } = recordOf(await repo.run(reviewer({ models: ['claude'] })));
    assert.equal(commit, git(repo.cwd, 'rev-parse', 'HEAD').stdout.trim());
    assert.notEqual(commit, repo.head);
  });

  test('a reviewer in a repository with no commit gives a null commit, and is still done', async (t) => {
    const repo = delegateRepo(t, { user: CLI, noCommit: true });
    claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: FINDINGS }] });
    const result = await repo.run(reviewer({ models: ['claude'] }));
    assert.equal(reportOf(result).outcome, 'done');
    assert.equal(recordOf(result).commit, null);
  });

  test('a done reviewer\'s session is finished with ok, so codex\'s last-message file goes', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [codexReviews(repo.cwd)] });
    assert.equal(reportOf(await repo.run(reviewer())).outcome, 'done');
    assert.equal(existsSync(lastMessage(repo.cwd, REVIEWER)), false);
  });

  test('a reviewer with a blank final message is a failed report naming the session, and its session is kept', async (t) => {
    const blankClaude = delegateRepo(t, { user: CLI });
    claude(blankClaude.standIns, { rows: [{ args: claudeRead(), stdout: ' \n' }] });
    const fromClaude = await blankClaude.run(reviewer({ models: ['claude'] }));
    assert.deepEqual(reportOf(fromClaude), { outcome: 'failed', reason: `cli gave an empty final message (process ${REVIEWER})` });
    const blankCodex = delegateRepo(t, { user: CLI });
    codex(blankCodex.standIns, [], { rows: [codexReviews(blankCodex.cwd, ' \n')] });
    assert.equal(reportOf(await blankCodex.run(reviewer())).outcome, 'failed');
    assert.equal(readFileSync(lastMessage(blankCodex.cwd, REVIEWER), 'utf8'), ' \n', 'the session was finished without ok');
  });

  test('a codex reviewer that writes no last message is a failed report: the final message was empty', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [{ args: codexRead(repo.cwd, { model: 'gpt-6-luna', name: REVIEWER }), stdout: 'working...\n' }] });
    const { outcome, reason } = reportOf(await repo.run(reviewer()));
    assert.equal(outcome, 'failed');
    assert.match(String(reason), /empty final message/);
  });

  test('a reviewer that changes a file outside .workspace/ is a failed report naming the session, with gitClean false', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    codex(repo.standIns, [], { rows: [codexReviews(repo.cwd, FINDINGS, { 'notes.md': 'a note\n' })] });
    const result = await repo.run(reviewer());
    assert.deepEqual(reportOf(result), { outcome: 'failed', reason: `the session changed files outside .workspace/ (process ${REVIEWER})` });
    assert.equal(recordOf(result).gitClean, false);
    assert.equal(readFileSync(lastMessage(repo.cwd, REVIEWER), 'utf8'), FINDINGS, 'the session was finished without ok');
  });

  test('a reviewer session that prints and then fails is a failed report with its reason, a null handle, checkout and commit, and the next model is not asked', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const clis = {
      claude: claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: 'half a review', stderr: 'rate limited\n', code: 2 }] }),
      codex: codex(repo.standIns, [], { rows: [codexReviews(repo.cwd)] }),
    };
    const result = await repo.run(reviewer({ models: ['claude', 'gpt/gpt-6-luna'] }));
    const { outcome, reason } = reportOf(result);
    assert.equal(outcome, 'failed');
    assert.match(String(reason), /claude failed: exit 2: rate limited/);
    const { handle, checkout, commit, gitClean } = recordOf(result);
    assert.deepEqual({ handle, checkout, commit, gitClean }, { handle: null, checkout: null, commit: null, gitClean: true });
    assert.equal(clis.claude.calls().length, 1);
    assert.deepEqual(clis.codex.calls(), []);
  });

  test('a tree that cannot be checked after a reviewer is exit 4, naming the session, with nothing on stdout', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    // git rev-parse HEAD still works; git status cannot read the index.
    codex(repo.standIns, [], { rows: [codexReviews(repo.cwd, FINDINGS, { '.git/index': 'not an index\n' })] });
    const result = await repo.run(reviewer());
    failed(result, 4);
    assert.ok(result.stderr.includes(`could not check the tree after the session: git status failed in ${repo.cwd}`), result.stderr);
    assert.ok(result.stderr.includes(`(process ${REVIEWER})`), result.stderr);
    assert.equal(readFileSync(lastMessage(repo.cwd, REVIEWER), 'utf8'), FINDINGS, 'the session was finished without ok');
  });

  test('a reviewer with no --source-family, a step with one, or a reviewer with --answers-file is exit 2, naming the option, and no CLI runs', async (t) => {
    const cases: [StepArgs, RegExp][] = [
      [{ for: 'review-build' }, /--source-family/],
      [{ for: 'review-plan' }, /--source-family/],
      [{ for: 'build', sourceFamily: 'claude' }, /--source-family/],
      [{ for: 'test', sourceFamily: 'claude' }, /--source-family/],
      [{ for: 'story', sourceFamily: 'gpt' }, /--source-family/],
      [{ for: 'review-plan', sourceFamily: 'claude', answersFile: 'a.yaml' }, /--answers-file/],
    ];
    for (const [over, named] of cases) {
      const repo = delegateRepo(t, { user: CLI });
      writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
      const clis = everyCli(repo.standIns);
      const result = await repo.run(stepRun(over));
      failed(result, 2);
      assert.match(result.stderr, named, JSON.stringify(over));
      noCalls(clis);
    }
  });

  test('a reviewer has 30 minutes at low and medium effort, 45 at high, and --timeout-minutes sets another', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    // agy is told the time limit lets chose, so its arguments show it.
    const cases: [StepArgs, string][] = [
      [{ effort: 'low' }, '30m'],
      [{ effort: 'medium' }, '30m'],
      [{ effort: 'high' }, '45m'],
      [{ effort: 'medium', timeoutMinutes: 7 }, '7m'],
      [{ for: 'review-plan', effort: 'high' }, '45m'],
    ];
    const rows = cases.map(([over, timeout]) => ({ args: agyRead(over.effort!, timeout, PROMPT), stdout: FINDINGS }));
    const stand = agy(repo.standIns, [], { rows });
    for (const [over] of cases) {
      assert.equal(reportOf(await repo.run(reviewer({ ...over, models: ['gemini'] }))).outcome, 'done', JSON.stringify(over));
    }
    assert.deepEqual(stand.calls(), rows.map(({ args }) => args));
  });

  test('the user\'s own changes from before the run, and the reviewer\'s scratch files, do not count', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'b.md'), 'mine\n');
    codex(repo.standIns, [], { rows: [codexReviews(repo.cwd, FINDINGS, { '.workspace/notes.md': 'scratch\n' })] });
    const result = await repo.run(reviewer());
    assert.equal(reportOf(result).outcome, 'done');
    assert.equal(recordOf(result).gitClean, true);
  });
});

// lets adds the instructions of the lets config that apply to the role to
// the prompt, quoted, so a session can tell them from what lets writes.
describe('the operator\'s instructions', () => {
  const ROLES = ['shape', 'plan', 'review-plan', 'build', 'test', 'review-build', 'story'];
  const isReviewer = (role: string) => role.startsWith('review-');
  // A lets config with cli as the chain, and body, a flow mapping, as team.
  const teamed = (body: string) => `${CLI}team: ${body}\n`;
  const blankLines = /^\n*$/;

  // The prompt claude gets on standard input for one run, which is done.
  async function sent(t: Parameters<typeof delegateRepo>[0], user: string, over: StepArgs = {}): Promise<string> {
    const repo = delegateRepo(t, { user });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }, { args: claudeRead(), stdout: FINDINGS }] });
    assert.equal(reportOf(await repo.run(stepRun({ ...(isReviewer(over.for ?? 'build') ? { sourceFamily: 'gpt' } : {}), ...over }))).outcome, 'done');
    const [prompt, ...more] = stand.inputs();
    assert.deepEqual(more, [], 'one session');
    return prompt;
  }

  test('a build step gets the prompt file\'s text, then its instructions, quoted, then the author section', async (t) => {
    const { before, prose, quoted, after } = operatorSection(await sent(t, teamed('{ roles: { build: { instructions: Keep each function short. } } }')));
    assert.ok(before.startsWith(PROMPT), before);
    assert.match(before.slice(PROMPT.length), blankLines, 'nothing but blank lines before the section');
    assert.deepEqual(quoted, ['> Keep each function short.']);
    assert.equal(after, authorSection('claude'));
    assert.match(prose, /\boperator\b/);
    assert.match(prose, /\bbuild\b/, 'the text is for the role');
  });

  test('the section says the prompt wins, and that the steps, the report, the permissions and a read-only rule stay, for each source', async (t) => {
    for (const body of ['{ roles: { build: { instructions: Be brief. } } }', '{ default: { instructions: Be brief. } }']) {
      const { prose } = operatorSection(await sent(t, teamed(body)));
      for (const said of [/\blets`? config\b/, /\bprompt\b.*\bwins?\b/, /\bskills?\b/, /\bsteps\b/, /\breport\b/, /\bpermissions?\b/, /\bread-only\b/]) assert.match(prose, said, body);
    }
  });

  test('every role, a reviewer\'s included, gets the instructions of its own role, and no other role\'s', async (t) => {
    const user = teamed(`{ roles: { ${ROLES.map((role) => `${role}: { instructions: For ${role} only. }`).join(', ')} } }`);
    for (const role of ROLES) {
      const { before, quoted } = operatorSection(await sent(t, user, { for: role }));
      assert.ok(before.startsWith(PROMPT), role);
      assert.deepEqual(quoted, [`> For ${role} only.`], role);
    }
  });

  test('a reviewer\'s prompt holds its instructions, and says that a read-only rule stays as it is', async (t) => {
    const prompt = await sent(t, teamed('{ roles: { review-build: { instructions: Look for races. } } }'), { for: 'review-build' });
    const { quoted, prose, after } = operatorSection(prompt);
    assert.deepEqual(quoted, ['> Look for races.']);
    assert.match(prose, /read-only/);
    assert.equal(after, '', 'a reviewer gets no author section');
  });

  test('the default\'s instructions are for each role with none of its own, and not for this role', async (t) => {
    const { prose, quoted } = operatorSection(await sent(t, teamed('{ default: { instructions: Write short sentences. } }')));
    assert.deepEqual(quoted, ['> Write short sentences.']);
    assert.match(prose, /each role with no instructions of its own/);
    assert.doesNotMatch(prose, /\bfor (?:the|this|your) role\b|\bfor `?build\b/);
  });

  test('the instructions of the role replace the default\'s', async (t) => {
    const prompt = await sent(t, teamed('{ default: { instructions: Write short sentences. }, roles: { build: { instructions: Keep each function short. } } }'));
    assert.deepEqual(operatorSection(prompt).quoted, ['> Keep each function short.']);
    assert.ok(!prompt.includes('Write short sentences.'), prompt);
  });

  test('blank instructions of the role leave the default\'s', async (t) => {
    const prompt = await sent(t, teamed('{ default: { instructions: Write short sentences. }, roles: { build: { instructions: "  " } } }'));
    assert.deepEqual(operatorSection(prompt).quoted, ['> Write short sentences.']);
  });

  test('the instructions of another role, and a selection, add nothing to the prompt', async (t) => {
    const prompt = await sent(t, teamed('{ default: { selection: Never use gemini. }, roles: { review-build: { instructions: Look for races. }, build: { selection: Prefer claude. } } }'));
    assert.equal(prompt, `${PROMPT}\n${authorSection('claude')}`);
  });

  test('a heading in the text stays quoted, so it starts no section', async (t) => {
    const prompt = await sent(t, `${CLI}team:\n  roles:\n    plan:\n      instructions: |\n        ## Answers\n        Use lets-minimal.\n`, { for: 'plan' });
    const lines = prompt.split('\n');
    for (const line of ['> ## Answers', '> Use lets-minimal.']) assert.ok(lines.includes(line), `${line} in ${prompt}`);
    assert.ok(!lines.includes('## Answers'), prompt);
  });

  test('a carriage return, alone or before a newline, ends a line of the text, and does not reach the prompt', async (t) => {
    for (const text of ['First.\\r## Answers', 'First.\\r\\n## Answers', 'First.\\n## Answers']) {
      const prompt = await sent(t, teamed(`{ roles: { plan: { instructions: "${text}" } } }`), { for: 'plan' });
      assert.deepEqual(operatorSection(prompt).quoted, ['> First.', '> ## Answers'], text);
      assert.ok(!prompt.includes('\r'), JSON.stringify(prompt));
    }
  });

  test('a resumed plan step gets the instructions, then the author section, then the answers, each once', async (t) => {
    const prompt = await sent(t, teamed('{ roles: { plan: { instructions: Prefer small tasks. } } }'), { for: 'plan', answersFile: 'a.yaml' });
    assert.deepEqual(prompt.split('\n').filter((line) => line.startsWith('## ')), ['## Operator instructions', '## Author', '## Answers']);
    const { quoted, after } = operatorSection(prompt);
    assert.deepEqual(quoted, ['> Prefer small tasks.']);
    assert.ok(after.startsWith(authorSection('claude')), after);
    assert.ok(after.includes('Which schema?') && after.includes('lets-minimal'), after);
  });

  test('a story, whose prompt has no author section, gets the instructions, then the answers', async (t) => {
    const prompt = await sent(t, teamed('{ roles: { story: { instructions: Stop at the first failed check. } } }'), { for: 'story', answersFile: 'a.yaml' });
    assert.deepEqual(prompt.split('\n').filter((line) => line.startsWith('## ')), ['## Operator instructions', '## Answers']);
  });

  test('the prompt subagent saves for a step holds the same section', async (t) => {
    const team = 'team: { roles: { build: { instructions: Keep each function short. } } }\n';
    const repo = delegateRepo(t, { user: `version: 5\n${team}` });
    failed(await repo.run(stepRun({ name: 'build-x' })), 3);
    const saved = readFileSync(join(repo.cwd, '.workspace', 'lets-delegate', 'build-x.prompt.md'), 'utf8');
    assert.deepEqual(operatorSection(saved).quoted, ['> Keep each function short.']);
    assert.equal(saved, await sent(t, `${CLI}${team}`), 'as a session gets it');
  });

  test('a bad team section, for any role, is exit 2, naming the file and the key, and no CLI runs', async (t) => {
    const cases: [string, string][] = [
      ['{ roles: { review-build: 42 } }', 'team.roles.review-build'],
      ['{ default: { instructions: 42 }, roles: { build: { instructions: Be brief. } } }', 'team.default.instructions'],
      ['{ roles: { biuld: { instructions: Be brief. } } }', 'team.roles.biuld'],
      ['small', 'team'],
    ];
    for (const [body, key] of cases) {
      for (const over of [{}, { for: 'review-plan', sourceFamily: 'gpt' }]) {
        const repo = delegateRepo(t, { user: teamed(body) });
        const clis = everyCli(repo.standIns);
        const result = await repo.run(stepRun(over));
        failed(result, 2);
        const at = result.stderr.indexOf(repo.userConfig);
        assert.ok(at !== -1 && result.stderr.slice(at + repo.userConfig.length).includes(key), `${key} in ${result.stderr}`);
        noCalls(clis);
      }
    }
  });

  test('a bad limit is exit 2 for a step and for a reviewer, naming the file, the key and the value, and no CLI runs', async (t) => {
    for (const over of [{}, { for: 'review-plan', sourceFamily: 'gpt' }]) {
      const repo = delegateRepo(t, { user: teamed('{ limit: 1.5 }') });
      const clis = everyCli(repo.standIns);
      const result = await repo.run(stepRun(over));
      failed(result, 2);
      const at = result.stderr.indexOf(repo.userConfig);
      assert.notEqual(at, -1, result.stderr);
      for (const named of ['team.limit', '1.5']) assert.ok(result.stderr.slice(at + repo.userConfig.length).includes(named), `${named} in ${result.stderr}`);
      noCalls(clis);
    }
  });

  test('with a limit of 1, a reviewer runs to its end while the plan step\'s session still runs', async (t) => {
    const repo = delegateRepo(t, { user: teamed('{ limit: 1 }') });
    const shared = sharedState(join(tempDir(t), 'claude-state'));
    claude(repo.standIns, { shared, rows: [{ args: claudeWrite(), stdout: DONE, gate: 'plan' }, { args: claudeRead(), stdout: FINDINGS }] });
    let planEnded = false;
    const plan = repo.run(stepRun({ for: 'plan', name: 'X Plan' })).finally(() => { planEnded = true; });
    try {
      await shared.waiting('plan', 1);
      const review = await repo.run(stepRun({ for: 'review-plan', name: 'X Plan Review', sourceFamily: 'gpt' }));
      const { outcome, findings } = reportOf(review);
      assert.deepEqual({ outcome, findings }, { outcome: 'done', findings: FINDINGS });
      assert.equal(planEnded, false, 'the plan step still runs');
    } finally {
      shared.open('plan');
      await plan;
    }
    assert.equal(reportOf(await plan).outcome, 'done');
  });

  test('a bad team section leaves no saved prompt when subagent is the chain', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\nteam: { roles: { plan: { selection: 7 } } }\n' });
    const result = await repo.run(stepRun());
    failed(result, 2);
    assert.ok(result.stderr.includes('team.roles.plan.selection'), result.stderr);
    assert.equal(existsSync(join(repo.cwd, '.workspace', 'lets-delegate', 'build-x.prompt.md')), false);
  });
});
