// lets go team, run as a program, with a real user's lets config and a real
// repository's lets config. It prints the guidance that applies to each
// role, so it shows how the team section is checked, how lets finds each
// text, and the one line lets-go shows. The commands that use one role's
// guidance are tested in tests/delegate/.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { INTENTS } from '../../lets/src/delegate/intents.ts';
import type { RoleGuidance, Team, TextSource } from '../../lets/src/delegate/config.ts';
import { lineOf } from '../../lets/src/go/team.ts';
import { delegateRepo } from '../delegate/repo.ts';
import { agy, claude, codex, type LetsResult } from '../support/lets.ts';

const ROLES = ['shape', 'plan', 'review-plan', 'build', 'test', 'review-build', 'story'] as const;
const NONE: RoleGuidance = { selection: null, selectionSource: 'none', instructions: null, instructionsSource: 'none' };
const team = ['go', 'team'];

// JSON is YAML, so a config is written as the object it holds.
const config = (section: unknown, more: object = {}) => `${JSON.stringify({ version: 5, team: section, ...more })}\n`;

/**
 * The line of a run that succeeded. Asserts exit 0, an empty stderr and
 * exactly one JSON line on stdout. Fails with the run's output otherwise.
 */
function printed(result: LetsResult): { roles: Record<string, RoleGuidance>; line: string | null } {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

/**
 * Asserts that a run was rejected for a bad config: exit 2, an empty
 * stdout, and a stderr that names `file` and, after it, each of `named`.
 */
function rejected(result: LetsResult, file: string, ...named: string[]): void {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  const at = result.stderr.indexOf(file);
  assert.notEqual(at, -1, `${file} in ${result.stderr}`);
  // Only after the file, so a short text such as 42 cannot match the random temporary path.
  const message = result.stderr.slice(at + file.length);
  for (const text of named) assert.ok(message.includes(text), `${text} in ${result.stderr}`);
}

/** The guidance of one role: `[selection, source, instructions, source]`. */
const of = ({ selection, selectionSource, instructions, instructionsSource }: RoleGuidance) => [selection, selectionSource, instructions, instructionsSource];

describe('the texts that apply to a role', () => {
  test('the two files merge first: the repository\'s selection wins, and the user\'s instructions stay', async (t) => {
    const repo = delegateRepo(t, {
      user: 'version: 5\nteam:\n  roles:\n    build:\n      selection: Prefer claude.\n      instructions: Keep each function short.\n',
      repo: 'version: 5\nteam:\n  roles:\n    build:\n      selection: Prefer gpt.\n',
    });
    assert.deepEqual(of(printed(await repo.run(team)).roles.build), ['Prefer gpt.', 'role', 'Keep each function short.', 'role']);
  });

  test('keys from a later lets, at each level of the section, are ignored with no message', async (t) => {
    const repo = delegateRepo(t, { user: config({ budget: 3, default: { effort: 'low' }, roles: { build: { effort: 'high', selection: 'Prefer claude.' } } }) });
    assert.deepEqual(of(printed(await repo.run(team)).roles.build), ['Prefer claude.', 'role', null, 'none']);
  });

  test('a role with one text of its own takes the other from the default', async (t) => {
    const repo = delegateRepo(t, { user: config({
      default: { selection: 'Use claude/claude-opus-5-6.', instructions: 'Write in Simplified Technical English.' },
      roles: { test: { selection: 'Use a different family than the builder.' } },
    }) });
    const { roles } = printed(await repo.run(team));
    assert.equal(JSON.stringify(roles.test), '{"selection":"Use a different family than the builder.","selectionSource":"role","instructions":"Write in Simplified Technical English.","instructionsSource":"default"}');
    assert.equal(JSON.stringify(roles.build), '{"selection":"Use claude/claude-opus-5-6.","selectionSource":"default","instructions":"Write in Simplified Technical English.","instructionsSource":"default"}');
  });

  test('a role in the user\'s file applies before a default in the repository\'s file', async (t) => {
    const repo = delegateRepo(t, { user: config({ roles: { build: { selection: 'Prefer claude.' } } }), repo: config({ default: { selection: 'Prefer gpt.' } }) });
    const { roles } = printed(await repo.run(team));
    assert.deepEqual([roles.build.selection, roles.build.selectionSource], ['Prefer claude.', 'role']);
    assert.deepEqual([roles.plan.selection, roles.plan.selectionSource], ['Prefer gpt.', 'default']);
  });

  test('a blank text in the repository\'s file replaces the user\'s, and then counts as no text', async (t) => {
    const repo = delegateRepo(t, {
      user: config({ roles: { build: { selection: 'Prefer gemini.' } } }),
      repo: config({ default: { selection: 'Never use gemini.' }, roles: { build: { selection: '' } } }),
    });
    const { build } = printed(await repo.run(team)).roles;
    assert.deepEqual([build.selection, build.selectionSource], ['Never use gemini.', 'default']);
  });

  test('a text of the role that is blank or null counts as no text, so the default applies', async (t) => {
    for (const blank of ['  ', '\n\t ', '', null]) {
      const repo = delegateRepo(t, { user: config({ default: { instructions: 'Keep each function short.' }, roles: { build: { instructions: blank } } }) });
      const { build } = printed(await repo.run(team)).roles;
      assert.deepEqual(of(build), [null, 'none', 'Keep each function short.', 'default'], JSON.stringify(blank));
    }
  });

  test('a config with no text that holds more than white space gives no guidance to any role', async (t) => {
    const sections = [null, {}, { default: null }, { roles: null }, { roles: {} }, { roles: { build: null } }, { default: { selection: '  ' } }];
    for (const section of sections) {
      const read = printed(await delegateRepo(t, { user: config(section) }).run(team));
      for (const role of ROLES) assert.deepEqual(read.roles[role], NONE, `${role} for ${JSON.stringify(section)}`);
      assert.equal(read.line, null, JSON.stringify(section));
    }
  });

  test('a text is printed as the operator wrote it, with its spaces and line ends', async (t) => {
    const text = '  First.\n\n## Answers\r\nLast. \n';
    const repo = delegateRepo(t, { user: config({ default: { selection: text }, roles: { plan: { instructions: text } } }) });
    assert.deepEqual(of(printed(await repo.run(team)).roles.plan), [text, 'default', text, 'role']);
  });
});

describe('the printed line', () => {
  test('it holds the seven roles in order, then line, with null and none for each text nobody wrote', async (t) => {
    const repo = delegateRepo(t, { user: config({ roles: { 'review-build': { instructions: 'Look for races.' }, build: { selection: 'Prefer claude.' } } }) });
    const result = await repo.run(team);
    assert.deepEqual(Object.keys(printed(result)), ['roles', 'line']);
    const expected = Object.fromEntries(ROLES.map((role) => [role, {
      ...NONE,
      ...(role === 'build' ? { selection: 'Prefer claude.', selectionSource: 'role' } : {}),
      ...(role === 'review-build' ? { instructions: 'Look for races.', instructionsSource: 'role' } : {}),
    }]));
    assert.equal(JSON.stringify(printed(result).roles), JSON.stringify(expected));
  });

  test('with no config file, every role has no guidance, and line is null', async (t) => {
    const result = await delegateRepo(t).run(team);
    printed(result);
    assert.equal(result.stdout, `${JSON.stringify({ roles: Object.fromEntries(ROLES.map((role) => [role, NONE])), line: null })}\n`);
  });

  test('its roles are the --for values of lets delegate step', () => {
    assert.deepEqual([...INTENTS], [...ROLES]);
    const everyRole = Object.fromEntries(INTENTS.map((role) => [role, NONE])) as Team;
    assert.equal(lineOf(everyRole), null);
  });

  test('a delegate or go section that other commands reject does not stop it, and it asks no resolver', async (t) => {
    const section = { roles: { build: { selection: 'Prefer claude.' } } };
    for (const more of [{ delegate: { resolvers: ['codex'] } }, { delegate: 'small' }, { go: { questions: 'loud' } }, { go: 7 }, { delegate: { resolvers: ['cli'] } }]) {
      const repo = delegateRepo(t, { user: config(section, more) });
      const clis = { codex: codex(repo.standIns), claude: claude(repo.standIns), agy: agy(repo.standIns) };
      assert.equal(printed(await repo.run(team)).roles.build.selection, 'Prefer claude.', JSON.stringify(more));
      for (const [name, stand] of Object.entries(clis)) assert.deepEqual(stand.calls(), [], name);
    }
  });

  test('a file of an earlier version exits 2, naming the file and the version it must be', async (t) => {
    const user = delegateRepo(t, { user: 'version: 4\n' });
    rejected(await user.run(team), user.userConfig, 'version must be 5, got 4');
    const repo = delegateRepo(t, { user: 'version: 5\n', repo: 'version: 4\n' });
    rejected(await repo.run(team), repo.repoConfig, 'version must be 5, got 4');
  });
});

describe('a bad team section', () => {
  // Each case is in the user's file, then in the repository's over a good
  // user's file, so each message must name the file that holds the value.
  const cases: { what: string; section: unknown; named: string[] }[] = [
    { what: 'a team that is not a mapping', section: 'small', named: ['team', 'small'] },
    { what: 'a team that is a list', section: ['build'], named: ['team'] },
    { what: 'a default that is not a mapping', section: { default: 'Prefer claude.' }, named: ['team.default', 'Prefer claude.'] },
    { what: 'a list of roles', section: { roles: ['build'] }, named: ['team.roles'] },
    { what: 'a role that lets does not know', section: { roles: { biuld: { selection: 'Prefer claude.' } } }, named: ['team.roles.biuld', ...ROLES] },
    { what: 'a role that is not a mapping', section: { roles: { story: 42 } }, named: ['team.roles.story', '42'] },
    { what: 'a number for the instructions of a role', section: { roles: { build: { instructions: 42 } } }, named: ['team.roles.build.instructions', '42'] },
    { what: 'a boolean for the selection of a role', section: { roles: { shape: { selection: true } } }, named: ['team.roles.shape.selection', 'true'] },
    { what: 'a list for the selection of the default', section: { default: { selection: ['a', 'b'] } }, named: ['team.default.selection'] },
    { what: 'a number for the instructions of the default', section: { default: { instructions: 7 } }, named: ['team.default.instructions', '7'] },
    { what: 'a limit of zero', section: { limit: 0 }, named: ['team.limit', '0'] },
    { what: 'a negative limit', section: { limit: -1 }, named: ['team.limit', '-1'] },
    { what: 'a limit that is not whole', section: { limit: 1.5 }, named: ['team.limit', '1.5'] },
    { what: 'a limit in quotes', section: { limit: '2' }, named: ['team.limit', '"2"'] },
    { what: 'a word for the limit', section: { limit: 'all' }, named: ['team.limit', 'all'] },
    { what: 'a boolean for the limit', section: { limit: true }, named: ['team.limit', 'true'] },
    { what: 'a list for the limit', section: { limit: [2] }, named: ['team.limit', '2'] },
  ];
  for (const { what, section, named } of cases) {
    test(`${what} exits 2, naming the file that holds it, the key and the value`, async (t) => {
      const user = delegateRepo(t, { user: config(section) });
      rejected(await user.run(team), user.userConfig, ...named);
      const repo = delegateRepo(t, { user: config({ budget: 3 }), repo: config(section) });
      const result = await repo.run(team);
      rejected(result, repo.repoConfig, ...named);
      assert.ok(!result.stderr.includes(repo.userConfig), result.stderr);
    });
  }

  test('a key that is no role names the file that holds it, even when the key holds a dot', async (t) => {
    // Split at the dot, this key names nothing in either file.
    const repo = delegateRepo(t, { user: config({ roles: { plan: { selection: 'a' } } }), repo: config({ roles: { 'bu.ild': { selection: 'b' } } }) });
    const result = await repo.run(team);
    rejected(result, repo.repoConfig, 'bu.ild');
    assert.ok(!result.stderr.includes(repo.userConfig), result.stderr);
  });

  test('a limit in quotes over a good user\'s limit names only the repository\'s file', async (t) => {
    const repo = delegateRepo(t, { user: config({ limit: 3 }), repo: config({ limit: '2' }) });
    const result = await repo.run(team);
    rejected(result, repo.repoConfig, 'team.limit', '"2"');
    assert.ok(!result.stderr.includes(repo.userConfig), result.stderr);
  });

  test('a limit with no end is named as Infinity, not as null', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\nteam:\n  limit: .inf\n' });
    const result = await repo.run(team);
    rejected(result, repo.userConfig, 'team.limit', 'Infinity');
    assert.ok(!result.stderr.includes('null'), result.stderr);
  });

  test('a number with no end inside a list is named too', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\nteam:\n  limit: [.inf]\n' });
    const result = await repo.run(team);
    rejected(result, repo.userConfig, 'team.limit', 'Infinity');
    assert.ok(!result.stderr.includes('null'), result.stderr);
  });

  test('a bad user\'s text that the repository replaces does not stop it', async (t) => {
    const repo = delegateRepo(t, { user: config({ default: { selection: 42 } }), repo: config({ default: { selection: 'Never use gemini.' } }) });
    assert.equal(printed(await repo.run(team)).roles.test.selection, 'Never use gemini.');
  });
});

describe('the line that names the source for every role', () => {
  const text = 'x';
  const lineFor = async (t: Parameters<typeof delegateRepo>[0], section: unknown) => printed(await delegateRepo(t, { user: config(section) }).run(team)).line;

  test('a default, and one role with its own selection', async (t) => {
    assert.equal(
      await lineFor(t, { default: { selection: text, instructions: text }, roles: { test: { selection: text } } }),
      'Team guidance: selection: test (role), all other roles (default); instructions: all roles (default).',
    );
  });

  test('roles with no text, and the names in the order of the roles, whatever their order in the file', async (t) => {
    assert.equal(
      await lineFor(t, { roles: { test: { selection: text }, build: { selection: text, instructions: text }, 'review-build': { instructions: text }, plan: { selection: text } } }),
      'Team guidance: selection: plan, build and test (role), all other roles (none); instructions: build and review-build (role), all other roles (none).',
    );
  });

  test('one kind only', async (t) => {
    assert.equal(await lineFor(t, { default: { selection: text } }), 'Team guidance: selection: all roles (default); instructions: all roles (none).');
  });

  test('every role with its own text is one group', async (t) => {
    assert.equal(
      await lineFor(t, { roles: Object.fromEntries(ROLES.map((role) => [role, { selection: text }])) }),
      'Team guidance: selection: all roles (role); instructions: all roles (none).',
    );
  });

  test('a config with resolvers only has no line', async (t) => {
    assert.equal(printed(await delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [t3] }\n' }).run(team)).line, null);
  });

  // The names a group list gives, by source, read back from its text. The
  // roles it does not name are the other roles.
  function sourcesIn(groups: string): Record<string, string> {
    const all = /^all roles \((role|default|none)\)$/.exec(groups);
    if (all) return Object.fromEntries(ROLES.map((role) => [role, all[1]]));
    const two = /^(.+) \(role\), all other roles \((default|none)\)$/.exec(groups);
    assert.ok(two !== null, groups);
    const names = two[1].split(/, | and /);
    assert.ok(names.length === 1 || two[1].includes(` and ${names.at(-1)}`), groups);
    return Object.fromEntries(ROLES.map((role) => [role, names.includes(role) ? 'role' : two[2]]));
  }

  test('for every set of roles with a selection of their own, the line gives each role the source it has', () => {
    for (const rest of ['default', 'none'] as const) {
      for (let set = 0; set < 2 ** ROLES.length; set++) {
        const source = (index: number): TextSource => ((set >> index) & 1 ? 'role' : rest);
        const guidance = Object.fromEntries(ROLES.map((role, index) => [role, {
          selection: source(index) === 'none' ? null : text, selectionSource: source(index), instructions: null, instructionsSource: 'none',
        }])) as Team;
        const line = lineOf(guidance);
        if (set === 0 && rest === 'none') {
          assert.equal(line, null);
          continue;
        }
        const parts = /^Team guidance: selection: (.*); instructions: all roles \(none\)\.$/.exec(line ?? '');
        assert.ok(parts !== null, String(line));
        assert.deepEqual(sourcesIn(parts[1]), Object.fromEntries(ROLES.map((role, index) => [role, source(index)])), String(line));
      }
    }
  });
});

describe('the limit in the line', () => {
  const NO_TEXT = 'Team guidance: selection: all roles (none); instructions: all roles (none)';

  test('a default and a limit', async (t) => {
    const repo = delegateRepo(t, { user: config({ default: { selection: 'x' }, limit: 2 }) });
    assert.equal(printed(await repo.run(team)).line, 'Team guidance: selection: all roles (default); instructions: all roles (none); limit: 2.');
  });

  test('a limit and no text: the line names the limit, and no role has guidance', async (t) => {
    const read = printed(await delegateRepo(t, { user: config({ limit: 3 }) }).run(team));
    assert.equal(read.line, `${NO_TEXT}; limit: 3.`);
    assert.deepEqual(read.roles, Object.fromEntries(ROLES.map((role) => [role, NONE])));
  });

  test('the repository\'s limit wins, also when it is higher, and a null there keeps the user\'s', async (t) => {
    for (const [repository, limit] of [[4, 4], [1, 1], [null, 2]]) {
      const repo = delegateRepo(t, { user: config({ limit: 2 }), repo: config({ limit: repository }) });
      assert.equal(printed(await repo.run(team)).line, `${NO_TEXT}; limit: ${limit}.`, String(repository));
    }
  });

  test('the user\'s limit holds beside the repository\'s guidance and a key from a later lets', async (t) => {
    const repo = delegateRepo(t, { user: config({ limit: 2 }), repo: config({ budget: 3, roles: { build: { selection: 'Prefer gpt.' } } }) });
    const { roles, line } = printed(await repo.run(team));
    assert.deepEqual(of(roles.build), ['Prefer gpt.', 'role', null, 'none']);
    assert.equal(line, 'Team guidance: selection: build (role), all other roles (none); instructions: all roles (none); limit: 2.');
  });

  test('a null limit is no limit, so it alone gives no line, and a limit alone gives one', async (t) => {
    const lineOfLimit = async (limit: number | null) => printed(await delegateRepo(t, { user: config({ limit }) }).run(team)).line;
    assert.equal(await lineOfLimit(null), null);
    assert.equal(await lineOfLimit(1), `${NO_TEXT}; limit: 1.`);
  });
});

test('lets go questions and lets delegate step read do not check the section', async (t) => {
  const prompt = 'Prose.\n\n```step-report\noutcome: failed\nreason: no\n```\n';
  const repo = delegateRepo(t, { user: config('small', { go: { questions: 'auto' } }), prompt });
  const questions = await repo.run(['go', 'questions']);
  assert.equal(questions.code, 0, questions.output);
  assert.equal(questions.stdout, '{"questions":"auto"}\n');
  const read = await repo.run(['delegate', 'step', 'read', '--message-file', 'p.md']);
  assert.equal(read.code, 0, read.output);
  assert.deepEqual(JSON.parse(read.stdout), { outcome: 'failed', reason: 'no' });
});

test('lets go --help names team, and each key its own help names is one it reads', async (t) => {
  const bare = delegateRepo(t);
  assert.match((await bare.run(['go', '--help'])).stdout, /^ {2}team\b/m);
  const help = await bare.run(['go', 'team', '--help']);
  assert.equal(help.code, 0, help.output);
  const text = help.stdout.replace(/\s+/g, ' ');
  for (const named of ['$XDG_CONFIG_HOME/lets/config.yaml', '.lets/config.yaml', "repository's value wins", 'replaces', ...ROLES]) assert.ok(text.includes(named), named);
  for (const word of ['role', 'default', 'none', 'line']) assert.match(text, new RegExp(`\\b${word}\\b`), word);
  assert.match(help.stdout, /^ +0 /m);
  assert.match(help.stdout, /^ +2 /m);
  const keys = [...new Set(text.match(/team\.(?:(?:roles\.<role>|default)\.[a-z]+|limit)/g))].sort();
  assert.deepEqual(keys, ['team.default.instructions', 'team.default.selection', 'team.limit', 'team.roles.<role>.instructions', 'team.roles.<role>.selection']);
  assert.match(printed(await delegateRepo(t, { user: config({ limit: 2 }) }).run(team)).line ?? '', /; limit: 2\.$/, 'team.limit');
  for (const key of keys.filter((name) => name !== 'team.limit')) {
    const [, where, ...rest] = key.split('.');
    const kind = rest.at(-1)!;
    const section = where === 'default' ? { default: { [kind]: key } } : { roles: { build: { [kind]: key } } };
    const build: Record<string, string | null> = printed(await delegateRepo(t, { user: config(section) }).run(team)).roles.build;
    assert.deepEqual([build[kind], build[`${kind}Source`]], [key, where === 'default' ? 'default' : 'role'], key);
  }
});
