// What tests/backlog/settings.test.ts cannot check through a plugin: the
// settings the shipped GitHub provider's create receives, and an error that
// no plugin wrapper turned into lets backlog's own first.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import type { Provider } from '../../../lets/src/backlog/providers.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { redact } from '../../../lets/src/backlog/settings.ts';
import { backlogDeps, LOOKUP_ONE } from './fixtures/fake-gh.ts';
import { fakeProvider, JIRA_CONFIG } from './fixtures/fake-provider.ts';

// PROVIDERS.github, with a create that records the settings it received
// before the real one builds the adapter.
function recordingGithub(): { provider: Provider; received: unknown[] } {
  const received: unknown[] = [];
  const provider: Provider = {
    ...PROVIDERS.github,
    create: (io, cwd, settings) => {
      received.push(settings);
      return PROVIDERS.github.create(io, cwd, settings);
    },
  };
  return { provider, received };
}

test('The GitHub provider declares no settings: its create receives an empty object', async () => {
  const github = recordingGithub();
  const t = backlogDeps(LOOKUP_ONE, { repoConfig: 'version: 4\nbacklog:\n  github:\n    project: Roadmap\n' });
  assert.equal(await run(['where'], t.deps, { ...PROVIDERS, github: github.provider }), 0, t.stdout());
  assert.deepEqual(github.received, [{}]);
  assert.ok(Object.isFrozen(github.received[0]));
  assert.equal(t.json().title, 'Backlog');
});

test('An error that is not lets backlog\'s own: a plain Error holding the token prints as backend-failed with <JIRA_TOKEN>, and run returns 1', async () => {
  const jira = fakeProvider();
  const provider: Provider = {
    ...jira.provider,
    settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
    create: async (io, cwd, settings) => ({
      ...(await jira.provider.create(io, cwd, settings)),
      listCandidates: async () => { throw new Error(`boom ${settings.token_env}\nat a stack line ${settings.token_env}`); },
    }),
  };
  const t = backlogDeps([], { config: JIRA_CONFIG });
  t.deps.env.JIRA_TOKEN = 'tok-9f3e2a71';
  assert.equal(await run(['ready'], t.deps, { ...PROVIDERS, jira: provider }), 1);
  assert.equal(t.stderr(), '');
  assert.ok(!t.stdout().includes('tok-9f3e2a71'), t.stdout());
  const out = t.json();
  assert.deepEqual(Object.keys(out), ['error', 'message']);
  assert.equal(out.error, 'backend-failed');
  assert.ok(out.message.includes('<JIRA_TOKEN>') && out.message.includes('jira') && !out.message.includes('\n'), out.message);
});

test('Before the settings are resolved, an error that is not lets backlog\'s own is thrown as before', async () => {
  const jira = fakeProvider();
  const provider: Provider = { ...jira.provider, parseKey: () => { throw new Error('a lets bug'); } };
  const t = backlogDeps([], { config: JIRA_CONFIG });
  await assert.rejects(run(['item', 'PROJ-1'], t.deps, { ...PROVIDERS, jira: provider }), /a lets bug/);
});

// redact is a pure function with branching that the black-box tests reach
// only a few ways: these check its rules directly.
test('redact replaces every form of every secret, merging matches that overlap or touch', () => {
  const token = { value: 'xyz123', variable: 'JIRA_TOKEN' };
  const user = { value: '123abc', variable: 'JIRA_USER' };
  assert.equal(redact('denied xyz123abc', [token, user]), 'denied <JIRA_TOKEN><JIRA_USER>');
  assert.equal(redact('denied xyz123123abc', [token, user]), 'denied <JIRA_TOKEN><JIRA_USER>');
  assert.equal(redact('xyz123 and 123abc', [token, user]), '<JIRA_TOKEN> and <JIRA_USER>');
  assert.equal(redact('aaa', [{ value: 'aa', variable: 'T' }]), '<T>');
  assert.equal(redact('same', [{ value: 'same', variable: 'A' }, { value: 'same', variable: 'B' }]), '<A><B>');
  assert.equal(redact('got "tok\\"9f"', [{ value: 'tok"9f', variable: 'T' }]), 'got "<T>"');
  assert.equal(redact('first: line-one', [{ value: 'line-one\r\n\r\nline-two', variable: 'K' }]), 'first: <K>');
  assert.equal(redact('nothing here', [token]), 'nothing here');
  assert.equal(redact('anything', []), 'anything');
});

test('redact leaves no form of any secret in what it returns', () => {
  // A small, seeded generator, so a failure repeats.
  let seed = 7;
  const next = (n: number) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed % n;
  };
  const text = (alphabet: string, length: number) => Array.from({ length }, () => alphabet[next(alphabet.length)]).join('');
  for (let round = 0; round < 2000; round++) {
    // Variable names share no character with the secrets: a secret that
    // its own replacement holds, such as 1 in <V1>, reveals nothing.
    const secrets = Array.from({ length: 1 + next(3) }, (_, i) => ({ value: text('ab1"\n', 1 + next(4)), variable: ['X', 'Y', 'Z'][i] }))
      .filter(({ value }) => value.split('\n').some((line) => line !== ''));
    const message = text('ab1"\n ', next(24));
    const out = redact(message, secrets);
    for (const { value } of secrets) {
      for (const part of [value, ...value.split('\n')].filter((p) => p !== '')) {
        for (const form of [part, JSON.stringify(part).slice(1, -1)]) assert.ok(!out.includes(form), `${JSON.stringify(form)} in ${JSON.stringify(out)} from ${JSON.stringify(message)}`);
      }
    }
  }
});
