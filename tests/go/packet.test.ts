// The packet check and the route as pure functions: the forms of a line, a
// placeholder, a comment and a parent's section that the go-request spec
// names, one table each. request.test.ts runs the same rules through
// lets go request.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Thread, ThreadComment } from '../../lets/src/backlog/adapter.ts';
import type { ItemView } from '../../lets/src/backlog/policy.ts';
import { type Packet, packetOf, type Reason, routeOf } from '../../lets/src/go/packet.ts';

const STORY = [
  'The run prints its route.',
  '',
  '- **Persona served**: Solo maintainer',
  '- **Journey segment**: Build a story',
  '- **MoSCoW**: Must',
  '- **Why this story / why now**: The epic needs it first.',
  '- **Depends on**: none',
  '- **Scope**: in: the command / out: the skill',
  '- **Relevant code**: `lets/src/go/request.ts`',
].join('\n');

/** `STORY` with its line called `name` replaced by `text`. */
const storyWith = (name: string, text: string) => STORY.split('\n').map((line) => (line.startsWith(`- **${name}**`) ? text : line)).join('\n');

const item = (partial: Partial<ItemView> = {}): ItemView => ({
  key: '149', label: '#149', title: 'story-149 — outcome', body: STORY, url: 'https://github.com/acme/app/issues/149', state: 'OPEN',
  kind: 'Story', priority: 'Must', size: 'S', status: 'Todo', assignees: [], blockedBy: [], parent: null, subIssues: [], closedSubIssues: [],
  reference: 'Closes #149',
  ...partial,
});

const chore = (body: string) => item({ kind: 'Chore', body });

const comment = (partial: Partial<ThreadComment> = {}): ThreadComment => ({
  url: 'https://github.com/acme/app/issues/149#issuecomment-1', author: 'octocat', bot: false, association: 'NONE',
  createdAt: '2026-12-04T10:00:00Z', lastEditedAt: null, body: 'A comment.',
  ...partial,
});

/** A thread whose issue body was last edited on 2026-12-02, unless `lastEditedAt` says otherwise. */
const threadOf = (comments: ThreadComment[] = [], lastEditedAt: string | null = '2026-12-02T10:00:00Z'): Thread => ({ createdAt: '2026-11-03T10:00:00Z', lastEditedAt, comments });

/** The reasons of a packet: none when it is complete. */
function reasons(packet: Packet): Reason[] {
  assert.notEqual(packet.result, 'epic');
  return packet.result === 'needs-shape' ? packet.reasons : [];
}
const missing = (line: string) => [{ reason: 'missing-line', line }];
const placeholder = (line: string) => [{ reason: 'placeholder', line }];

describe('the required lines', () => {
  test('an empty body misses every line of its Kind, in the order of the table', () => {
    const lines = {
      Chore: ['one-line outcome'],
      Bug: ['one-line outcome', 'Expected', 'Actual', 'How to reproduce', 'Relevant code', 'Scope'],
      Story: ['one-line outcome', 'Persona served', 'Journey segment', 'MoSCoW', 'Why this story / why now', 'Depends on', 'Scope', 'Relevant code'],
    };
    for (const [kind, names] of [...Object.entries(lines), ['Spike', lines.Story] as const]) {
      assert.deepEqual(reasons(packetOf(item({ kind, body: '' }), threadOf())), names.flatMap(missing), kind);
    }
    assert.deepEqual(reasons(packetOf(item({ kind: null, body: '' }), threadOf())), [{ reason: 'no-kind' }, ...lines.Story.flatMap(missing)]);
  });

  test('an epic is an epic, whatever its body and thread hold', () => {
    assert.deepEqual(packetOf(item({ kind: 'Epic', body: '' }), null), { result: 'epic' });
    assert.deepEqual(packetOf(item({ kind: 'Epic' }), threadOf([comment()])), { result: 'epic' });
  });

  test('the one-line outcome is the first line with text that does not start with >', () => {
    for (const body of ['Bump Node.', '\n  \nBump Node.', '> Input: #190\n\nBump Node.\n\n# Notes', '**Bump** Node.']) {
      assert.equal(packetOf(chore(body), threadOf()).result, 'complete', JSON.stringify(body));
    }
    for (const body of ['', ' \n\t\n', '> Input: #190', '# Bump Node\n\nBump Node.', '- Bump Node.\n\nBump Node.', '* Bump Node.', '> Input: #190\n\n- **Scope**: in\n\nBump Node.']) {
      assert.deepEqual(reasons(packetOf(chore(body), threadOf())), missing('one-line outcome'), JSON.stringify(body));
    }
  });

  test('a line counts with either bullet, a note before the colon, and a value on the next indented lines', () => {
    for (const line of [
      '* **Scope**: in: the command',
      '- **Scope** (draft): in: the command',
      '- **Scope**:\n  - in: the command',
      '- **Scope**:\n\n\n\t- in: the command',
    ]) assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', line) }), threadOf())), [], line);
  });

  test('a line is missing when it has no value, no colon, another form, or only text that is not indented', () => {
    for (const line of [
      '- **Scope**:',
      '- **Scope**:   \n  \n',
      '- **Scope**:\n- in: the command',
      '- **Scope**:\n\nThe command.\n  - in: the command',
      '- **Scope** in the command',
      '- **Scope** (one) (two): in: the command',
      '**Scope**: in: the command',
      '- Scope: in: the command',
      '- **Scope of it**: in: the command',
    ]) assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', line) }), threadOf())), missing('Scope'), line);
  });

  test('the first of two lines with one name counts', () => {
    assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', '- **Scope**:\n- **Scope**: in: the command') }), threadOf())), missing('Scope'));
    assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', '- **Scope**: in: the command\n- **Scope**: <scope>') }), threadOf())), []);
  });
});

describe('a placeholder', () => {
  test('text in angle brackets outside a code span, on any line of the value', () => {
    for (const value of [' <scope>', ' in: `a` <b> `c`', ' `<open>', ' in:\n  - <in>', ' `` ` <x> `` <y>', ' it`s <x>\n  - the ` key', ' it`s <x>\n\n  the ` key']) {
      assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', `- **Scope**:${value}`) }), threadOf())), placeholder('Scope'), value);
    }
    assert.deepEqual(reasons(packetOf(chore('<one-line outcome>'), threadOf())), placeholder('one-line outcome'));
  });

  test('angle brackets in a code span, empty, unpaired or split by a line break hold none', () => {
    for (const value of [' `lets backlog item <i>`', ' ``a ` <x>``', ' a <> b', ' a < b', ' a > b', ' a <b\n  c> d', ' run:\n  ```sh\n  lets go <x>\n\n  - <y>\n  ```']) {
      assert.deepEqual(reasons(packetOf(item({ body: storyWith('Scope', `- **Scope**:${value}`) }), threadOf())), [], value);
    }
  });

  test('a placeholder outside the required lines does not count', () => {
    assert.equal(packetOf(item({ body: `${STORY}\n- **Changed paths**: <paths>\n\nMore <text>.` }), threadOf()).result, 'complete');
  });
});

describe('an unread comment', () => {
  const MARKER = 'lets-shape read this thread.\n\n- Dismissed: octocat, 2026-12-01. Out of scope.';
  const CLAIM = 'lets-go claimed this issue.\n\nToken: 0b9b8a52-6c1f-4f0e-9d3a-2f1c5f0a7e11';
  const unread = (thread: Thread) => {
    const found = reasons(packetOf(item(), thread));
    assert.ok(found.length <= 1, JSON.stringify(found));
    return found.flatMap((reason) => (reason.reason === 'unread-comments' ? reason.comments : assert.fail(JSON.stringify(reason))));
  };
  const octocat = [{ author: 'octocat', date: '2026-12-04' }];

  test('a read marker counts only from a person who is an OWNER, MEMBER or COLLABORATOR, with the exact first line', () => {
    const later = '2026-12-05T10:00:00Z';
    for (const association of ['OWNER', 'MEMBER', 'COLLABORATOR']) {
      assert.deepEqual(unread(threadOf([comment(), comment({ association, createdAt: later, body: MARKER })])), [], association);
    }
    const others: Partial<ThreadComment>[] = [
      { association: 'CONTRIBUTOR', body: MARKER },
      { association: 'MEMBER', bot: true, body: MARKER },
      { association: 'MEMBER', body: `${MARKER.split('\n')[0]} Twice.` },
      { association: 'MEMBER', body: `Note:\n${MARKER}` },
    ];
    for (const other of others) {
      assert.deepEqual(unread(threadOf([comment(), comment({ author: 'x', createdAt: later, ...other })])), [...octocat, { author: 'x', date: '2026-12-05' }], JSON.stringify(other));
    }
  });

  test('a claim comment is never unread and moves no watermark, and a near copy of one is a comment', () => {
    const claim = { author: 'x', association: 'OWNER', createdAt: '2026-12-05T10:00:00Z' };
    for (const body of [CLAIM, `${CLAIM}\n`]) assert.deepEqual(unread(threadOf([comment(), comment({ ...claim, body })])), octocat, JSON.stringify(body));
    const others: Partial<ThreadComment>[] = [
      { body: CLAIM, association: 'NONE' },
      { body: CLAIM, bot: true },
      { body: CLAIM.replace('0b9b8a52', '0B9B8A52') },
      { body: CLAIM.replace('-4f0e-', '-1f0e-') },
      { body: `${CLAIM}\n\nAlso, change the scope.` },
    ];
    for (const other of others) {
      assert.deepEqual(unread(threadOf([comment({ ...claim, ...other })])), [{ author: 'x', date: '2026-12-05' }], JSON.stringify(other));
    }
  });

  test('a read marker that was edited after the watermark is not unread', () => {
    assert.deepEqual(unread(threadOf([comment({ association: 'MEMBER', createdAt: '2026-12-03T10:00:00Z', lastEditedAt: '2026-12-06T10:00:00Z', body: MARKER })])), []);
  });

  test('times compare as points in time, and a comment at the watermark is read', () => {
    // 2026-12-03T00:30:00+01:00 is 2026-12-02T23:30:00Z.
    assert.deepEqual(unread(threadOf([comment({ createdAt: '2026-12-02T23:00:00Z' })], '2026-12-03T00:30:00+01:00')), []);
    assert.deepEqual(unread(threadOf([comment({ createdAt: '2026-12-02T23:30:00Z' })], '2026-12-03T00:30:00+01:00')), []);
    assert.deepEqual(unread(threadOf([comment({ createdAt: '2026-12-02T23:45:00Z' })], '2026-12-03T00:30:00+01:00')), [{ author: 'octocat', date: '2026-12-02' }]);
  });

  test('with no body edit, a read marker is the watermark; with neither, every comment is unread', () => {
    const before = comment({ author: 'hubot', createdAt: '2026-11-03T10:00:00Z' });
    const marker = comment({ association: 'MEMBER', createdAt: '2026-12-01T10:00:00Z', body: MARKER });
    assert.deepEqual(unread(threadOf([before, marker, comment()], null)), octocat);
    assert.deepEqual(unread(threadOf([before, comment()], null)), [{ author: 'hubot', date: '2026-11-03' }, ...octocat]);
  });

  test('dates are days in UTC, in the reasons and in the Skipped shape line', () => {
    assert.deepEqual(unread(threadOf([comment({ createdAt: '2026-12-05T00:30:00+02:00' })])), octocat);
    assert.deepEqual(packetOf(item(), threadOf([], '2026-11-04T23:30:00-05:00')), { result: 'complete', line: "Skipped shape: #149's packet is complete, last edited 2026-11-05." });
  });

  test('the message joins three comments with a comma and an and', () => {
    const packet = packetOf(item(), threadOf([comment(), comment({ author: null, createdAt: '2026-12-05T10:00:00Z' }), comment({ author: 'hubot', createdAt: '2026-12-06T10:00:00Z' })]));
    assert.ok(packet.result === 'needs-shape');
    assert.equal(packet.message, "#149's packet needs shaping: 3 comments that shaping has not read, by octocat on 2026-12-04, ghost on 2026-12-05 and hubot on 2026-12-06.");
  });

  test('a backlog with no thread has no unread comment', () => {
    assert.deepEqual(packetOf(item({ label: 'ACME-12' }), null), { result: 'complete', line: "Skipped shape: ACME-12's packet is complete; the backlog gives no edit date." });
  });
});

describe('the route', () => {
  /** The route of an item, and how many times it read the flow's schema. */
  function route(partial: Partial<ItemView>) {
    let reads = 0;
    const found = routeOf(item(partial), () => { reads++; return 'lets-standard'; });
    return { ...found, reads };
  }
  const parent = (body: string) => ({ key: '432', label: '#432', title: 'an-epic — an epic', url: 'https://github.com/acme/app/issues/432', body });
  const relevant = (value: string) => storyWith('Relevant code', `- **Relevant code**:${value}`);
  const small = { schema: 'lets-minimal', line: 'Route: lets-minimal, because #149 is a Story of Size S.', reads: 0 };
  const isNew = { schema: 'lets-standard', line: 'Route: lets-standard, because #149 is a Story of Size S, and its Relevant code is new.', reads: 1 };
  const shared = { schema: 'lets-standard', line: 'Route: lets-standard, because #149 is a Story of Size S, and its parent #432 has Shared decisions.', reads: 1 };

  test('Relevant code is new only when new is its whole value', () => {
    for (const value of [' new', '   new  ', ' `new`', ' "new"', " 'new'", '\n  new']) assert.deepEqual(route({ body: relevant(value) }), isNew, value);
    for (const value of [' new file', ' `new` file', ' "new\'', ' `lets/src/new.ts`', ' `lets/src/new-command.ts` (new)']) assert.deepEqual(route({ body: relevant(value) }), small, value);
  });

  test('a parent has Shared decisions when a list item with text is in that section', () => {
    for (const body of [
      '## Shared decisions\n- One.',
      'Epic.\n\n## Shared decisions\n\nIntro.\n\n* One.\n\n## Open questions\n',
      '## Shared decisions\n\n### Layout\n\n- One.\n',
    ]) assert.deepEqual(route({ parent: parent(body) }), shared, body);
    for (const body of [
      '',
      '- One.',
      '- One.\n\n## Shared decisions\n',
      '## Shared decisions\n\nNone yet.\n',
      '## Shared decisions\n\n- \n',
      '## Shared decisions\n\n## Open questions\n\n- One.\n',
      '## Shared decisions\n\n# Notes\n\n- One.\n',
    ]) assert.deepEqual(route({ parent: parent(body) }), small, body);
  });

  test('the first row that matches wins, and the flow\'s schema is read only for a row that uses it', () => {
    const decided = parent('## Shared decisions\n\n- One.\n');
    assert.deepEqual(route({ kind: 'Chore', size: 'L', body: 'Bump Node.', parent: decided }), { schema: 'lets-minimal', line: 'Route: lets-minimal, because #149 is a Chore.', reads: 0 });
    assert.deepEqual(route({ body: relevant(' new'), parent: decided }), isNew);
    assert.deepEqual(route({ kind: 'Spike', size: 'XS', parent: decided }), { schema: 'lets-minimal', line: 'Route: lets-minimal, because #149 is a Spike of Size XS.', reads: 0 });
    assert.deepEqual(route({ kind: 'Bug', size: 'XS', body: relevant(' new') }), { schema: 'lets-standard', line: 'Route: lets-standard, because #149 is a Bug of Size XS, and its Relevant code is new.', reads: 1 });
    assert.deepEqual(route({ size: 'XL', body: relevant(' new'), parent: decided }), { schema: 'lets-standard', line: 'Route: lets-standard, because #149 is a Story of Size XL.', reads: 1 });
    assert.deepEqual(route({ size: null, body: relevant(' new'), parent: decided }), { schema: 'lets-standard', line: 'Route: lets-standard, because #149 has no Size.', reads: 1 });
  });
});
