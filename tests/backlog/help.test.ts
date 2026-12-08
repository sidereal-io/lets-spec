// The help text of lets backlog, run as a program. The stand-in gh answers
// nothing: help runs no gh command.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { backlog, type BacklogFiles } from './github.ts';

// The standard output of lets backlog <args>, after checking it exited 0.
async function help(t: TestContext, args: string[], files: BacklogFiles = {}) {
  const b = backlog(t, [], files);
  const result = await b.lets(...args);
  assert.equal(result.code, 0, result.output);
  return { stdout: result.stdout, b };
}

test('the help text names the backlog provider in use', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /backlog provider is github/i);
  assert.doesNotMatch(stdout, /gh-failed/);
  assert.match(stdout, /backend-failed/);
  assert.match(stdout, /unknown-backlog-provider/);
});

test('lets backlog ready --help names --met-blockers with an example', async (t) => {
  const { stdout } = await help(t, ['ready', '--help']);
  assert.match(stdout, /--met-blockers <keys>.*279,280/);
});

test('the command list names ready --met-blockers with an example', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /ready \[--met-blockers <keys>\][^]*?such as 279,280/);
});

test('lets backlog ready --help names --started with an example', async (t) => {
  const { stdout } = await help(t, ['ready', '--help']);
  assert.match(stdout, /--started <keys>[^]*?281,282/);
});

test('the command list names ready --started with an example', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /ready \[--started <keys>\][^]*?such as 281,282/);
});

test('lets backlog --help lists complete and its results, and says it reads, shapes, claims and completes work', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /Read, shape, claim and complete work/);
  assert.match(stdout, /^ {2}complete <i> +\{ result: completed \} \| \{ result: failed, message \}$/m);
});

test('lets backlog --help lists waves and its result', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}waves --only <keys>\n +\{ waves: \[\{ stories: \[\{ key, label, waitsFor, reason \}\] \}\] \}$/m);
});

test('lets backlog --help says waves reads Changed paths before Relevant code', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout.replace(/\s+/g, ' '), /an item whose Changed paths, or else Relevant code, names an overlapping path\./);
});

test('lets backlog --help names the repository\'s lets config when it sets the backlog provider', async (t) => {
  const { stdout, b } = await help(t, ['--help'], { repoConfig: 'version: 4\nbacklog:\n  provider: github\n' });
  assert.ok(stdout.includes(`The backlog provider is github, set in ${b.repoConfigFile}`), stdout);
});

test('lets backlog --help says both files set the backlog provider, and the repository\'s wins', async (t) => {
  const { stdout, b } = await help(t, ['--help']);
  assert.match(stdout, /\$XDG_CONFIG_HOME\/lets\/config\.yaml/);
  assert.match(stdout, /\.lets\/config\.yaml/);
  assert.match(stdout, /repository's value wins/);
  assert.doesNotMatch(stdout, /cannot set it/);
  assert.deepEqual(b.calls(), []);
});

test('lets backlog --help lists create and its results', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}create --title <title> --body-file <file> --kind <kind> \[options\]\n +\{ result: created\|found, key, label, url \}\n +\| \{ result: several, issues: \[\{ key, label, title, url \}\] \}\n +\| \{ result: failed, write: create\|discovery-parent\|add\|kind\|priority\|size\|parent\|blocked-by\|assign\|status,\n +message, key\?, label\?, url\? \}$/m);
});

test('lets backlog --help lists edit, add and where and their results', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}edit <i> \[options\] \{ result: edited, key, label, url \}\n +\| \{ result: failed, write: edit\|discovery-parent\|add\|kind\|priority\|size\|parent\|blocked-by\|assign\|status,\n +message, key, label, url \}$/m);
  assert.match(stdout, /^ {2}add <i> +\{ result: added \} \| \{ result: failed, write: add, message \}$/m);
  assert.match(stdout, /^ {2}where +\{ title, url, issuesUrl \}$/m);
});

test('lets backlog --help gives the order create and edit write in, with Status last', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout.replace(/\s+/g, ' '), /in this order: the issue, --discovery-parent, the backlog, --kind, --priority, --size, --parent, --blocked-by, --assign-self, then --status last\./);
});

test('lets backlog create --help lists the values each field option takes', async (t) => {
  const { stdout } = await help(t, ['create', '--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(flat, /--kind <kind> the Kind \(choices: "Epic", "Story", "Bug", "Chore"\)/);
  assert.match(flat, /--priority <priority> the Priority \(choices: "Must", "Should", "Could", "Wont"\)/);
  assert.match(flat, /--size <size> the Size \(choices: "XS", "S", "M", "L", "XL"\)/);
  assert.match(flat, /--status <status> the Status, set last \(choices: "Todo", "In Progress"\)/);
});

test('lets backlog --help lists thread and the fields of its result', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(stdout, /^ {2}thread <i> +\{ createdAt, lastEditedAt, comments: \[/m);
  assert.match(flat, /thread <i> \{ createdAt, lastEditedAt, comments: \[\{ url, author, bot, association, createdAt, lastEditedAt, body \}\] \}/);
});

test('lets backlog --help names unsupported among the error values', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout.replace(/\s+/g, ' '), /where error is no-backlog, several-backlogs \(with projects: \[\{ title, url \}\]\), backend-failed, not-found, unknown-backlog-provider, unsupported or bad-backlog-settings \(with faults: \[\{ key, message \}\]\)\./);
});

test('lets backlog --help lists settings and settings --check and their output', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}settings +\{ provider, settings: \[\{ key, type, value, from, set\? \}\] \}$/m);
  assert.match(stdout, /^ {2}settings --check +\{ error: bad-backlog-settings, message, faults: \[\{ key, message \}\] \}$/m);
});

test('lets backlog --help says a backlog provider\'s settings live under backlog.<name>, and a secret holds a variable\'s name', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const text = stdout.replace(/\s+/g, ' ');
  assert.match(text, /settings live under backlog\.<name>/);
  assert.match(text, /A secret setting holds the name of an environment variable, never the secret\./);
});

test('lets backlog --help lists comment and its results', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}comment <i> --body-file <file>\n +\{ result: posted \} \| \{ result: failed, write: comment, message \}$/m);
});

test('lets backlog create --help and edit --help name --discovery-parent', async (t) => {
  for (const command of ['create', 'edit']) {
    const { stdout } = await help(t, [command, '--help']);
    assert.match(stdout.replace(/\s+/g, ' '), /--discovery-parent give the issue the discovery-parent mark/, command);
  }
});

test('lets backlog --help says --discovery-parent alone is enough for edit, and a found issue gets no mark', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(flat, /--discovery-parent gives the issue the discovery-parent mark, which makes it a discovery parent; it alone is enough for edit, and nothing removes it\./);
  assert.match(flat, /then it is found, and keeps its title and body, and gets no discovery-parent mark\./);
  assert.match(flat, /On GitHub the mark is the label lets-shape-discovery, which lets creates when the repository lacks it\./);
});

test('lets backlog --help lists parents and its result', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(stdout, /^ {2}parents +\{ parents: \[\{ key, label, title, url, body \}\] \}$/m);
  assert.match(flat, /the open discovery parents: each open issue that carries the discovery-parent mark/);
  assert.match(flat, /parents, unmarked and list read every issue, with no limit, or are backend-failed and list none\./);
});

test('lets backlog --help lists unmarked and its result, and says an unmarked issue is not a discovery parent', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(stdout, /^ {2}unmarked +\{ unmarked: \[\{ key, label, title, url, body \}\] \}$/m);
  assert.match(flat, /An unmarked issue is not a discovery parent until it is marked with edit <i> --discovery-parent\./);
});

test('lets backlog --help lists list --after and list --match and their results', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const flat = stdout.replace(/\s+/g, ' ');
  assert.match(stdout, /^ {2}list \[--after <key>\]$/m);
  assert.match(flat, /list \[--after <key>\] \{ issues: \[\{ key, label, title, url, state: OPEN\|CLOSED, closedAs: completed\|not-planned\|null, assignees, parent \}\], next, total \}/);
  assert.match(flat, /closedAs is null for an open issue, and not-planned for one closed as not planned or as a duplicate\./);
  assert.match(stdout, /^ {2}list --match <term> \[--match <term>\] \[--after <key>\]$/m);
  assert.match(flat, /\{ issues: \[\{ key, label, title, state, matches \}\], next, total \}/);
});

test('lets backlog --help lists supersede and its results', async (t) => {
  const { stdout } = await help(t, ['--help']);
  assert.match(stdout, /^ {2}supersede <i> --by <m> --reason <text>\n +\{ result: closed \} \| \{ result: failed, write: close, message \}$/m);
  assert.match(stdout.replace(/\s+/g, ' '), /Superseded by <label of m>: <text>\. The reason is one line\. A closed issue gets no write, however it was closed\./);
});

test('lets backlog --help names reference on the item <i> line', async (t) => {
  const { stdout } = await help(t, ['--help']);
  const line = /^ {2}item <i> +\{[^}]*\}/m.exec(stdout);
  assert.ok(line, stdout);
  assert.match(line[0], /\breference\b/);
});
