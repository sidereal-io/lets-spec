// lets delegate step save-prompt, run as a program in a real Git
// repository: it saves the prompt that lets delegate step run would send to
// a reviewer, for a review skill to run in a subagent. PATH holds only the
// stand-ins a test writes, and git, so a run that asked a resolver would
// show.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { recordText, startRun } from '../go/assignment-record.ts';
import { agy, claude, codex, type LetsResult } from '../support/lets.ts';
import { type DelegateRepo, delegateRepo } from './repo.ts';
import { claudeRead, operatorSection, stepRun } from './steps.ts';

const REVIEW = 'REVIEW THIS\n';
const RACES = 'version: 5\nteam: { roles: { review-plan: { instructions: Look for races. } } }\n';

interface SaveArgs {
  /** `--for`. `review-plan` when absent. */
  for?: string;
  /** `--name`. `X Plan Review` when absent. */
  name?: string;
  /** `--prompt-file`. `p.md` when absent. */
  promptFile?: string;
}

const savePrompt = ({ for: intent = 'review-plan', name = 'X Plan Review', promptFile = 'p.md' }: SaveArgs = {}) =>
  ['delegate', 'step', 'save-prompt', '--for', intent, '--name', name, '--prompt-file', promptFile];

const folder = (repo: DelegateRepo) => join(repo.cwd, '.workspace', 'lets-delegate');
const savedFile = (repo: DelegateRepo, name = 'x-plan-review') => join(folder(repo), `${name}.prompt.md`);

/** The saved text of a run that succeeded: exit 0, nothing on stderr, and one line that names the file `name` by its absolute path. */
function saved(repo: DelegateRepo, result: LetsResult, name = 'x-plan-review'): string {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, `${JSON.stringify({ promptFile: savedFile(repo, name) })}\n`);
  return readFileSync(savedFile(repo, name), 'utf8');
}

/** Asserts a run that failed as a usage error, and saved nothing: exit 2, nothing on stdout, and each of `named` on stderr. */
function refused(repo: DelegateRepo, result: LetsResult, ...named: string[]): void {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  for (const text of named) assert.ok(result.stderr.includes(text), `${text} in ${result.stderr}`);
  assert.deepEqual(existsSync(folder(repo)) ? readdirSync(folder(repo)) : [], []);
}

test('a reviewer\'s prompt is saved with its instructions, and the line names the file by its absolute path', async (t) => {
  const repo = delegateRepo(t, { user: RACES, prompt: REVIEW });
  const text = saved(repo, await repo.run(savePrompt()));
  assert.ok(text.startsWith(REVIEW), text);
  assert.deepEqual(operatorSection(text).quoted, ['> Look for races.']);
});

test('with no instructions for the role, the saved prompt is the prompt file\'s text, unchanged', async (t) => {
  for (const user of [undefined, RACES]) {
    const repo = delegateRepo(t, { user, prompt: REVIEW });
    assert.equal(saved(repo, await repo.run(savePrompt({ for: 'review-build', name: 'x' })), 'x'), REVIEW, String(user));
  }
});

test('the saved prompt is the one lets delegate step run sends the same reviewer', async (t) => {
  for (const intent of ['review-plan', 'review-build']) {
    for (const team of [
      '{ default: { instructions: Write short sentences. } }',
      `{ default: { instructions: Write short sentences. }, roles: { ${intent}: { instructions: "Look for races.\\n\\n## Answers\\n" } } }`,
      '{ default: { selection: Never use gemini. } }',
    ]) {
      const repo = delegateRepo(t, { user: `version: 5\ndelegate: { resolvers: [cli] }\nteam: ${team}\n`, prompt: REVIEW });
      const stand = claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: 'FINDINGS\n' }] });
      const text = saved(repo, await repo.run(savePrompt({ for: intent })));
      const run = await repo.run(stepRun({ for: intent, name: 'X Plan Review', sourceFamily: 'gpt' }));
      assert.equal(run.code, 0, run.output);
      assert.deepEqual(stand.inputs(), [text], `${intent}: ${team}`);
    }
  }
});

test('a long name is not cut, so the two reviews of one change never share a file', async (t) => {
  const repo = delegateRepo(t, { prompt: 'THE PLAN\n' });
  writeFileSync(join(repo.cwd, 'code.md'), 'THE CODE\n');
  const change = 'reshaped-issue-gets-a-new-change-name';
  const plan = await repo.run(savePrompt({ name: `${change}-plan-review` }));
  const code = await repo.run(savePrompt({ for: 'review-build', name: `${change}-code-review`, promptFile: 'code.md' }));
  assert.equal(saved(repo, plan, `${change}-plan-review`), 'THE PLAN\n');
  assert.equal(saved(repo, code, `${change}-code-review`), 'THE CODE\n');
});

test('a second round replaces the file of the first', async (t) => {
  const repo = delegateRepo(t, { user: RACES, prompt: `${REVIEW}${'more\n'.repeat(50)}` });
  saved(repo, await repo.run(savePrompt()));
  writeFileSync(join(repo.cwd, 'p.md'), 'ROUND TWO\n');
  const text = saved(repo, await repo.run(savePrompt()));
  assert.ok(text.startsWith('ROUND TWO\n'), text);
  assert.ok(!text.includes('REVIEW THIS') && !text.includes('more'), text);
});

test('from a subfolder, the prompt file is read there, and the prompt is saved under the repository\'s root', async (t) => {
  const repo = delegateRepo(t, { prompt: REVIEW });
  const docs = join(repo.cwd, 'docs');
  mkdirSync(docs);
  assert.equal(saved(repo, await repo.run(savePrompt({ promptFile: '../p.md' }), { cwd: docs })), REVIEW);
  assert.equal(existsSync(join(docs, '.workspace')), false);
});

test('it asks no resolver, and leaves the assignment record of a run as it is', async (t) => {
  const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [t3, cli] }\n', prompt: REVIEW });
  const clis = { codex: codex(repo.standIns), claude: claude(repo.standIns), agy: agy(repo.standIns) };
  await startRun(repo.run, '438');
  const record = recordText(repo.cwd, '438');
  saved(repo, await repo.run(savePrompt()));
  for (const [name, stand] of Object.entries(clis)) assert.deepEqual(stand.calls(), [], name);
  assert.notEqual(record, null);
  assert.equal(recordText(repo.cwd, '438'), record);
});

test('a --for that is not a reviewer is exit 2, saying that only a reviewer\'s prompt is saved this way', async (t) => {
  for (const intent of ['shape', 'plan', 'build', 'test', 'story']) {
    const repo = delegateRepo(t, { prompt: REVIEW });
    const result = await repo.run(savePrompt({ for: intent, name: 'x' }));
    refused(repo, result, '--for');
    assert.match(result.stderr, /only a reviewer's prompt/i, intent);
  }
});

test('a prompt file that is missing or empty is exit 2, naming --prompt-file', async (t) => {
  const missing = delegateRepo(t, { user: RACES });
  refused(missing, await missing.run(savePrompt({ promptFile: 'gone.md' })), '--prompt-file', 'gone.md');
  const empty = delegateRepo(t, { user: RACES, prompt: '' });
  refused(empty, await empty.run(savePrompt()), '--prompt-file', 'p.md');
});

test('a bad limit is exit 2, naming the file, the key and the value, and saves no prompt', async (t) => {
  const repo = delegateRepo(t, { user: 'version: 5\nteam: { limit: 1.5, roles: { review-plan: { instructions: Look for races. } } }\n', prompt: REVIEW });
  refused(repo, await repo.run(savePrompt()), repo.userConfig, 'team.limit', '1.5');
});

test('a config that is not valid is exit 2, naming the file and what is wrong, and a missing option names itself', async (t) => {
  const cases: [string, string][] = [
    ['version: 4\n', 'version must be 5, got 4'],
    ['version: 5\nteam: { roles: { build: { selection: 42 } } }\n', 'team.roles.build.selection'],
    ['version: 5\nteam: { roles: { biuld: {} } }\n', 'team.roles.biuld'],
    ['version: 5\ndelegate: [t3]\n', 'delegate'],
  ];
  for (const [user, named] of cases) {
    const repo = delegateRepo(t, { user, prompt: REVIEW });
    refused(repo, await repo.run(savePrompt()), repo.userConfig, named);
  }
  for (const flag of ['--for', '--name', '--prompt-file']) {
    const repo = delegateRepo(t, { prompt: REVIEW });
    const args = savePrompt();
    args.splice(args.indexOf(flag), 2);
    refused(repo, await repo.run(args), flag);
  }
});
