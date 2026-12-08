// Kept in process: the deadline a plugin's command gets is 60 seconds when
// the plugin gives none lets can use, so a black-box test would wait that
// long. A fake execFile records the options each command gets, and the
// plugin module comes through the fake Io's importModule.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ExecFile, ExecOptions, Provider } from '../../../lets/types/backlog-provider.d.ts';
import { run } from '../../../lets/src/backlog/commands.ts';
import type { ExecOptions as LetsExecOptions } from '../../../lets/src/io.ts';
import { backlogDeps } from './fixtures/fake-gh.ts';

// Runs lets backlog where with a plugin whose create runs `sleep` once with
// each of `given` as its options, then fails. The options each command got.
async function optionsGiven(given: unknown[]): Promise<LetsExecOptions[]> {
  const t = backlogDeps([], { repoConfig: 'version: 4\nbacklog:\n  provider: ./jira.mjs\n', files: { '/repo/.lets/jira.mjs': '' } });
  const got: LetsExecOptions[] = [];
  t.deps.io.execFile = async (cmd, _args, options = {}) => {
    if (cmd === 'git') return { stdout: '/repo\n', stderr: '', code: 0 };
    got.push(options);
    return { stdout: '', stderr: '', code: 0 };
  };
  const plugin: Provider = {
    apiVersion: 1,
    description: 'a plugin that runs commands',
    parseKey: () => null,
    compareKeys: () => 0,
    async create({ execFile }: { execFile: ExecFile }) {
      for (const options of given) await execFile('sleep', ['1'], options as ExecOptions);
      throw Object.assign(new Error('ran them'), { code: 'not-found' });
    },
  };
  t.deps.io.importModule = async () => ({ default: plugin });
  assert.equal(await run(['where'], t.deps), 1);
  assert.deepEqual(t.json(), { error: 'not-found', message: 'ran them' });
  return got;
}

test('each command a plugin runs gets a process group and the plugin\'s deadline when it is from 1 to 2147483647 ms', async () => {
  const got = await optionsGiven([{ timeoutMs: 1 }, { timeoutMs: 300 }, { timeoutMs: 2_147_483_647 }]);
  assert.deepEqual(got, [{ timeoutMs: 1, group: true }, { timeoutMs: 300, group: true }, { timeoutMs: 2_147_483_647, group: true }]);
});

test('a command with no deadline lets can use gets 60 seconds', async () => {
  const got = await optionsGiven([undefined, {}, { timeoutMs: 2_147_483_648 }, { timeoutMs: 0 }, { timeoutMs: -5 }, { timeoutMs: 1.5 }, { timeoutMs: '300' }, { timeoutMs: Infinity }, { timeoutMs: NaN }]);
  assert.equal(got.length, 9);
  for (const options of got) assert.deepEqual(options, { timeoutMs: 60_000, group: true });
});

test('a plugin\'s command passes on only cwd, env, input and maxBytes', async () => {
  const [got] = await optionsGiven([{ cwd: '/work', env: { A: '1' }, input: 'in', maxBytes: 10, timeoutMs: 500, killSignal: 'SIGINT', group: false, shell: true }]);
  assert.deepEqual(got, { cwd: '/work', env: { A: '1' }, input: 'in', maxBytes: 10, timeoutMs: 500, group: true });
});
