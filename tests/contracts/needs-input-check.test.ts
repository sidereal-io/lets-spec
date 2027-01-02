// lets-go checks a needs-input report against the records before it acts
// on the questions (specs/lets-go, "A needs-input report is checked against
// the records"). These read the skill text that orders that check before
// the walk's other reads and before the settled-question stop, the rounds
// count and the messages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';

const fold = (source: string) => source.replace(/\s+/g, ' ');

/** The text under heading `title` in `path`, up to the next heading of the same or higher level, with whitespace folded. */
function section(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return fold(text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n'));
}

const REASONS = [
  'the step reported needs-input, but lets go records <name> finds records that disagree',
  'the step reported needs-input, but lets go records <name> says it is done',
];

test('Read the report runs lets go records again after a needs-input report from any step but shape', () => {
  const body = section(GO, 'Read the report');
  assert.ok(body.includes('lets go records <name>` again'), body);
  assert.match(body, /`done` or `needs-input` report from any step but shape|`done` or `needs-input`[^.]*any step but shape/, body);
});

test('the latest records output in Give out the work is the one from before the first assignment, after the last done or needs-input report, or after the last recorded choice', () => {
  const body = section(GO, 'Give out the work');
  assert.match(body, /latest output of `lets go records <name>`(?::| is) the one from before the first assignment, (?:the one )?from after the last `done` or `needs-input` report, or (?:the one )?from after the last (?:recorded )?choice\b/, body);
});

test('Read the report checks a needs-input report before it relays the questions or passes them up', () => {
  const body = section(GO, 'Read the report');
  const relay = body.indexOf('(#relay-the-questions)');
  const passUp = body.indexOf('(references/story-run.md#pass-the-questions-up)');
  assert.notEqual(relay, -1, body);
  assert.notEqual(passUp, -1, body);
  for (const reason of REASONS) {
    const at = body.indexOf(reason);
    assert.notEqual(at, -1, `Read the report holds: ${reason}`);
    assert.ok(at < relay, `${reason} comes before the link to Relay the questions`);
    assert.ok(at < passUp, `${reason} comes before the link to Pass the questions up`);
  }
});

test('a needs-input report that fails the check writes no answers, counts no round and passes no message on', () => {
  const body = section(GO, 'Read the report');
  for (const want of ['write no answers pair', 'rounds']) {
    assert.ok(body.includes(want), `Read the report names ${want} for a needs-input report that fails the check:\n${body}`);
  }
  assert.match(body, /\bpass(?:es)? no message on\b/);
});

test('Read the report handles the messages of a report after the check and before it relays the questions', () => {
  const body = section(GO, 'Read the report');
  const messages = body.indexOf('(references/messages.md#handle-the-messages)');
  assert.notEqual(messages, -1, body);
  for (const reason of REASONS) assert.ok(body.indexOf(reason) < messages, `${reason} comes before the link to Handle the messages`);
  assert.ok(messages < body.indexOf('(#relay-the-questions)'), 'the link to Handle the messages comes before the one to Relay the questions');
});
