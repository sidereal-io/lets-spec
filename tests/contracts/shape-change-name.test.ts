// Shape one issue gives an issue a new change name when its pull request
// closed or merged. These checks read the commands and fields that the
// shape-backlog-writes spec names, and where the section names them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

const SHAPE = 'skills/lets-shape/SKILL.md';
const CHECK_ISSUE = 'lets go change-name --issue <i>';
const CHECK_NAME = 'lets go change-name --name <name>';

interface Section {
  /** The section's text, with each run of white space as one space. */
  prose: string;
  /** Each code span and fenced code line, in the order of the file. */
  code: { line: number; text: string }[];
}

/** The section under heading `title` of the lets-shape skill. */
function section(title: string): Section {
  const text = readText(repo, SHAPE);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${SHAPE} has a section called ${title}`);
  const from = text.headings[at].line;
  const to = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level)?.line ?? Infinity;
  return {
    prose: text.source.split('\n').slice(from, to - 1).join('\n').replace(/\s+/g, ' '),
    code: [...text.spans, ...text.code].filter(({ line }) => line > from && line < to).sort((a, b) => a.line - b.line),
  };
}

/** The place in `code` of the first piece that is `command`, or starts with it and a space. */
function place({ code }: Section, command: string): number {
  const at = code.findIndex(({ text }) => text.trim() === command || text.trim().startsWith(`${command} `));
  assert.notEqual(at, -1, `the section names \`${command}\``);
  return at;
}

test('Shape one issue checks the change name after it reads the issue, and a proposed name before it shows the packet', () => {
  const shape = section('Shape one issue');
  const order = [
    place(shape, 'lets backlog item <i>'),
    place(shape, CHECK_ISSUE),
    place(shape, CHECK_NAME),
    place(shape, "lets backlog edit <i> --title '<title>' --body-file <file>"),
  ];
  assert.deepEqual(order, order.toSorted((a, b) => a - b), 'read, check the issue, check the new name, then write');
  for (const key of ['rename', 'usable']) assert.ok(shape.code.some(({ text }) => new RegExp(`\\b${key}\\b`).test(text)), `the section names ${key}`);
});

test('Shape one issue takes an issue that lets go request stopped with reshaped', () => {
  const shape = section('Shape one issue');
  assert.ok(shape.code.some(({ text }) => /\breshaped\b/.test(text)), 'the section names `reshaped`');
  place(shape, 'lets go request');
});

test('Shape one issue writes only the title when the packet stands unchanged', () => {
  assert.ok(section('Shape one issue').code.some(({ text }) => text.trim() === "lets backlog edit <i> --title '<title>'"));
});

test('Shape one issue shows the message field or stderr when lets go change-name fails', () => {
  const { prose } = section('Shape one issue');
  assert.match(prose, /`message` field/);
  assert.match(prose, /\bstderr\b/);
});

test('only Shape one issue, and not Revision mode, runs lets go change-name', () => {
  place(section('Shape one issue'), CHECK_ISSUE);
  const revision = section('Revision mode');
  assert.ok(revision.prose.includes('lets backlog'), 'Revision mode is read');
  assert.ok(!revision.prose.includes('change-name'), 'Revision mode does not name change-name');
});
