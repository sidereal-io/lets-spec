// The children that the epic run's Wait for the wave waits for. A child that
// ends while the epic run acts on another must stay one to wait for until an
// epic call settles its story, so its report is read.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

const PATH = 'skills/lets-go/references/epic-run.md';

test('Wait for the wave waits on each story child whose story no epic call has settled, also one that has ended', () => {
  const text = readText(repo, PATH);
  const at = text.headings.findIndex((heading) => heading.text === 'Wait for the wave');
  assert.notEqual(at, -1, `${PATH} has a section called Wait for the wave`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const body = text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n').replace(/\s+/g, ' ');
  for (const named of ['`assignments`', '`running`, `ended` or `lost`', 'a `line` of `null`', '`stories` of the last epic call', 'for each child to wait for']) {
    assert.ok(body.includes(named), `Wait for the wave names ${named}`);
  }
  assert.ok(!body.includes('for each child in `running`, in the'), 'the wait no longer names only the running children');
});
