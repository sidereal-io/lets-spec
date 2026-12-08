// What tests/backlog/settings.test.ts cannot check through a plugin: the
// settings the shipped GitHub provider's create receives, and an error that
// no plugin wrapper turned into lets backlog's own first.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import type { Provider } from '../../../lets/src/backlog/providers.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { backlogDeps, LOOKUP_ONE } from './fixtures/fake-gh.ts';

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
